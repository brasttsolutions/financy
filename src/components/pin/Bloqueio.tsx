import { Lock } from 'lucide-react';
import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from 'react';
import { useNavigate } from 'react-router';
import { db } from '../../db/db';
import type { Config } from '../../db/tipos';
import { useConfig } from '../../hooks/useConfig';
import { conferirPin, lerTentativas, precisaBloquear, registrarErro, textoEspera, zerarTentativas } from '../../lib/pin';
import { Confirmacao } from '../ui/Confirmacao';
import { TecladoPin } from './TecladoPin';

type Estado = 'carregando' | 'bloqueado' | 'livre';

/**
 * Com o PIN ligado, cobre o app até acertar: ao abrir e ao voltar depois de 1 minuto em segundo plano.
 * O app continua montado por baixo (escondido), para não perder o que estava sendo digitado.
 */
export function Bloqueio({ children }: { children: ReactNode }) {
  const config = useConfig();
  const [estado, setEstado] = useState<Estado>('carregando');
  const pinAtivo = useRef(false);
  const escondidoDesde = useRef<number | undefined>(undefined);
  pinAtivo.current = config?.pinAtivo ?? false;

  // Na primeira leitura da configuração decide se começa bloqueado. Ligar o PIN com o app aberto não bloqueia na hora.
  if (estado === 'carregando' && config !== undefined) setEstado(config.pinAtivo ? 'bloqueado' : 'livre');

  useEffect(() => {
    function mudouVisibilidade() {
      if (document.visibilityState === 'hidden') {
        escondidoDesde.current = Date.now();
        return;
      }
      if (pinAtivo.current && precisaBloquear(escondidoDesde.current, Date.now())) setEstado('bloqueado');
      escondidoDesde.current = undefined;
    }
    document.addEventListener('visibilitychange', mudouVisibilidade);
    return () => document.removeEventListener('visibilitychange', mudouVisibilidade);
  }, []);

  // Enquanto não sabe se há PIN, não mostra nada (nem um quadro com os dados).
  if (config === undefined || estado === 'carregando') return null;
  const bloqueado = config.pinAtivo && estado === 'bloqueado';
  return (
    <>
      <div hidden={bloqueado}>{children}</div>
      {bloqueado && <TelaBloqueio config={config} onLiberar={() => setEstado('livre')} />}
    </>
  );
}

function TelaBloqueio({ config, onLiberar }: { config: Config; onLiberar: () => void }) {
  const ref = useRef<HTMLDialogElement>(null);
  const navegar = useNavigate();
  const [mensagem, setMensagem] = useState<string>();
  const [bloqueadoAte, setBloqueadoAte] = useState(() => lerTentativas().bloqueadoAte);
  const [agora, setAgora] = useState(() => Date.now());
  const [esqueci, setEsqueci] = useState<0 | 1 | 2>(0);

  // Modal de verdade (camada do topo): fica acima de qualquer painel aberto e deixa o resto inerte.
  useLayoutEffect(() => {
    const dialogo = ref.current;
    if (dialogo && !dialogo.open) dialogo.showModal();
  }, []);

  const esperando = bloqueadoAte > agora;
  useEffect(() => {
    if (!esperando) return;
    const t = setTimeout(() => setAgora(Date.now()), 1000);
    return () => clearTimeout(t);
  }, [esperando, agora]);

  async function enviar(pin: string): Promise<boolean> {
    if (await conferirPin(pin, config)) {
      zerarTentativas();
      onLiberar();
      return true;
    }
    const agoraMs = Date.now();
    const tentativas = registrarErro(agoraMs);
    setAgora(agoraMs);
    setBloqueadoAte(tentativas.bloqueadoAte);
    setMensagem(tentativas.bloqueadoAte > agoraMs ? 'Muitas tentativas erradas.' : 'PIN errado. Tente de novo.');
    return false;
  }

  async function apagar() {
    // Raro: o código de backup só carrega aqui, fora do pacote inicial.
    const { apagarTudo } = await import('../../db/backup');
    await apagarTudo(db);
    zerarTentativas();
    setEsqueci(0);
    onLiberar();
    navegar('/', { replace: true });
  }

  return (
    <dialog
      ref={ref}
      aria-label="Financy bloqueado"
      // Esc não fecha; se o navegador fechar mesmo assim, abre de novo. (No React, o close/cancel das
      // confirmações de dentro também chega aqui: só vale o deste diálogo.)
      onCancel={(e) => {
        if (e.target === e.currentTarget) e.preventDefault();
      }}
      onClose={(e) => {
        if (e.target === e.currentTarget && !e.currentTarget.open) e.currentTarget.showModal();
      }}
      className="m-0 h-dvh max-h-none w-full max-w-none overflow-y-auto border-0 bg-fundo p-0 text-texto backdrop:bg-fundo"
    >
      <div className="flex min-h-full flex-col items-center px-6 pt-[calc(env(safe-area-inset-top)+2rem)] pb-[calc(env(safe-area-inset-bottom)+1rem)]">
        <div className="my-auto flex flex-col items-center">
          <Lock size={26} strokeWidth={1.75} aria-hidden="true" className="mb-4 text-texto-suave" />
          <TecladoPin
            titulo="Digite o PIN"
            digitos={config.pinDigitos}
            mensagem={esperando ? 'Muitas tentativas erradas.' : mensagem}
            contagem={esperando ? `Tente de novo em ${textoEspera(bloqueadoAte - agora)}.` : undefined}
            desativado={esperando}
            onEnviar={enviar}
          />
        </div>
        <button type="button" onClick={() => setEsqueci(1)} className="mt-6 min-h-11 px-4 text-corpo text-marca active:opacity-60">
          Esqueci o PIN
        </button>
      </div>
      <Confirmacao
        aberto={esqueci === 1}
        titulo="Esqueceu o PIN?"
        mensagem="O PIN não fica guardado em lugar nenhum, então não dá para recuperar. Para voltar a usar o app neste aparelho, é preciso apagar todos os dados. Se você tem um backup, pode importar depois."
        rotuloConfirmar="Apagar os dados"
        destrutivo
        onConfirmar={() => setEsqueci(2)}
        onCancelar={() => setEsqueci(0)}
      />
      <Confirmacao
        aberto={esqueci === 2}
        titulo="Apagar tudo mesmo?"
        mensagem="Lançamentos, contas, metas e ajustes deste aparelho serão apagados para sempre."
        rotuloConfirmar="Apagar tudo"
        destrutivo
        onConfirmar={() => void apagar()}
        onCancelar={() => setEsqueci(0)}
      />
    </dialog>
  );
}
