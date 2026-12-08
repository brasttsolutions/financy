import { KeyRound } from 'lucide-react';
import { useState } from 'react';
import { Pagina } from '../../components/layout/Pagina';
import { TecladoPin } from '../../components/pin/TecladoPin';
import { useAvisos } from '../../components/ui/Avisos';
import { Interruptor } from '../../components/ui/Interruptor';
import { LinhaAcao } from '../../components/ui/LinhaAcao';
import { db } from '../../db/db';
import { definirPin, removerPin } from '../../db/pin';
import type { Config } from '../../db/tipos';
import { useConfig } from '../../hooks/useConfig';
import { conferirPin } from '../../lib/pin';

type Passo =
  | { tipo: 'inicio' }
  /** Confere o PIN de agora antes de trocar ou desligar. */
  | { tipo: 'atual'; depois: 'trocar' | 'desligar' }
  | { tipo: 'novo'; mensagem?: string }
  | { tipo: 'confirmar'; primeiro: string };

export default function Pin() {
  const config = useConfig();
  return <Pagina titulo="Bloqueio com PIN" voltar>{config && <Conteudo config={config} />}</Pagina>;
}

function Conteudo({ config }: { config: Config }) {
  const { mostrar } = useAvisos();
  const [passo, setPasso] = useState<Passo>({ tipo: 'inicio' });
  const [mensagem, setMensagem] = useState<string>();

  const ir = (novo: Passo) => {
    setMensagem(undefined);
    setPasso(novo);
  };

  if (passo.tipo === 'inicio') {
    return (
      <>
        <div className="grupo [--grupo-recuo:50px]">
          <Interruptor
            rotulo="Pedir PIN ao abrir"
            marcado={config.pinAtivo}
            onChange={(ligar) => ir(ligar ? { tipo: 'novo' } : { tipo: 'atual', depois: 'desligar' })}
            className="px-4"
          />
          {config.pinAtivo && (
            <LinhaAcao Icone={KeyRound} onClick={() => ir({ tipo: 'atual', depois: 'trocar' })}>
              Trocar PIN
            </LinhaAcao>
          )}
        </div>
        <div className="mt-2 flex flex-col gap-2 px-4 text-nota text-texto-suave">
          <p>O app pede o PIN ao abrir e quando você volta depois de 1 minuto fora dele.</p>
          <p>
            É uma proteção simples, contra quem pega seu celular desbloqueado: os dados não ficam criptografados. Se esquecer o PIN, só dá
            para entrar apagando os dados deste aparelho, então mantenha um backup.
          </p>
        </div>
      </>
    );
  }

  async function enviar(pin: string): Promise<boolean> {
    switch (passo.tipo) {
      case 'atual':
        if (!(await conferirPin(pin, config))) {
          setMensagem('PIN errado. Tente de novo.');
          return false;
        }
        if (passo.depois === 'trocar') {
          ir({ tipo: 'novo' });
          return true;
        }
        await removerPin(db);
        ir({ tipo: 'inicio' });
        mostrar({ mensagem: 'Bloqueio desligado' });
        return true;
      case 'novo':
        ir({ tipo: 'confirmar', primeiro: pin });
        return true;
      case 'confirmar':
        if (pin !== passo.primeiro) {
          ir({ tipo: 'novo', mensagem: 'Os PINs não conferem. Crie de novo.' });
          return true;
        }
        await definirPin(db, pin);
        ir({ tipo: 'inicio' });
        mostrar({ mensagem: config.pinAtivo ? 'PIN trocado' : 'Bloqueio ligado' });
        return true;
      default:
        return true;
    }
  }

  const titulo =
    passo.tipo === 'atual' ? 'Digite o PIN atual' : passo.tipo === 'novo' ? 'Crie um PIN de 4 a 6 números' : 'Digite o PIN de novo';
  const digitos = passo.tipo === 'atual' ? config.pinDigitos : passo.tipo === 'confirmar' ? passo.primeiro.length : undefined;

  return (
    <div className="flex flex-col items-center pt-2">
      <TecladoPin
        // Um teclado novo a cada passo: começa vazio.
        key={passo.tipo}
        titulo={titulo}
        digitos={digitos}
        mensagem={mensagem ?? (passo.tipo === 'novo' ? passo.mensagem : undefined)}
        onEnviar={enviar}
      />
      <button type="button" onClick={() => ir({ tipo: 'inicio' })} className="mt-4 min-h-11 px-4 text-corpo text-marca active:opacity-60">
        Cancelar
      </button>
    </div>
  );
}
