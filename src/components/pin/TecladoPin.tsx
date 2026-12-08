import { Delete } from 'lucide-react';
import { useCallback, useEffect, useRef, useState } from 'react';

interface Props {
  titulo: string;
  /** Quantos dígitos tem o PIN: ao completar, envia sozinho. Sem isso, aceita de 4 a 6 e mostra "OK". */
  digitos?: number;
  /** Erro ou espera, mostrado abaixo dos pontos. */
  mensagem?: string;
  /** Contagem da espera ("Tente de novo em 30 s"): muda todo segundo, por isso fora da região que o VoiceOver lê sozinho. */
  contagem?: string;
  /** Teclado travado (espera depois de muitos erros). */
  desativado?: boolean;
  /** Devolve `false` para recusar: os pontos tremem e o campo limpa. */
  onEnviar: (pin: string) => Promise<boolean> | boolean;
}

const MINIMO = 4;
const MAXIMO = 6;
const TECLAS = ['1', '2', '3', '4', '5', '6', '7', '8', '9'];
const CLASSE_TECLA =
  'flex size-[76px] items-center justify-center rounded-full bg-superficie text-[30px] leading-none font-normal transition-colors active:bg-preenchimento disabled:opacity-40';

/** Teclado numérico do PIN, no jeito do iPhone: pontos em cima, teclas redondas, aceita teclado físico. */
export function TecladoPin({ titulo, digitos, mensagem, contagem, desativado = false, onEnviar }: Props) {
  const [pin, setPin] = useState('');
  const [tremendo, setTremendo] = useState(false);
  const enviando = useRef(false);
  const maximo = digitos ?? MAXIMO;

  // PIN recusado: os pontos tremem cheios e só então limpam (o tempo-limite cobre o caso de a animação não rodar).
  const limparDepoisDeTremer = useCallback(() => {
    setTremendo(false);
    setPin('');
  }, []);
  useEffect(() => {
    if (!tremendo) return;
    const t = setTimeout(limparDepoisDeTremer, 600);
    return () => clearTimeout(t);
  }, [tremendo, limparDepoisDeTremer]);

  const enviar = useCallback(
    async (valor: string) => {
      if (enviando.current) return;
      enviando.current = true;
      try {
        if (await onEnviar(valor)) setPin('');
        else setTremendo(true);
      } finally {
        enviando.current = false;
      }
    },
    [onEnviar],
  );

  const digitar = useCallback(
    (d: string) => {
      if (desativado || tremendo || enviando.current || pin.length >= maximo) return;
      const novo = pin + d;
      setPin(novo);
      if (digitos !== undefined && novo.length === digitos) void enviar(novo);
    },
    [desativado, digitos, enviar, maximo, pin, tremendo],
  );

  const apagar = useCallback(() => {
    if (!enviando.current && !tremendo) setPin((atual) => atual.slice(0, -1));
  }, [tremendo]);

  const podeConfirmar = digitos === undefined && pin.length >= MINIMO && !desativado && !tremendo;

  useEffect(() => {
    function tecla(e: KeyboardEvent) {
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      if (/^[0-9]$/.test(e.key)) digitar(e.key);
      else if (e.key === 'Backspace') apagar();
      else if (e.key === 'Enter' && podeConfirmar) void enviar(pin);
      else return;
      e.preventDefault();
    }
    window.addEventListener('keydown', tecla);
    return () => window.removeEventListener('keydown', tecla);
  }, [apagar, digitar, enviar, pin, podeConfirmar]);

  const pontos = digitos ?? Math.max(MINIMO, pin.length);

  return (
    <div className="flex flex-col items-center">
      <p className="text-titulo font-semibold">{titulo}</p>
      <div
        role="img"
        aria-label={`${pin.length} de ${pontos} números`}
        className={`mt-5 flex h-4 gap-4 ${tremendo ? 'tremer' : ''}`}
        onAnimationEnd={limparDepoisDeTremer}
      >
        {Array.from({ length: pontos }, (_, i) => (
          <span key={i} className={`size-3.5 rounded-full border-2 border-texto ${i < pin.length ? 'bg-texto' : ''}`} />
        ))}
      </div>
      <div className="mt-4 min-h-10 text-center text-subtitulo">
        <p role="status" className="text-perigo-texto">
          {mensagem}
        </p>
        {contagem && <p className="text-texto-suave">{contagem}</p>}
      </div>
      <div className="mt-6 grid grid-cols-3 gap-x-6 gap-y-4">
        {TECLAS.map((d) => (
          <button key={d} type="button" disabled={desativado} onClick={() => digitar(d)} className={CLASSE_TECLA}>
            {d}
          </button>
        ))}
        {digitos === undefined ? (
          <button
            type="button"
            disabled={!podeConfirmar}
            onClick={() => void enviar(pin)}
            className="flex size-[76px] items-center justify-center rounded-full text-corpo font-semibold text-marca disabled:opacity-40"
          >
            OK
          </button>
        ) : (
          <span aria-hidden="true" />
        )}
        <button type="button" disabled={desativado} onClick={() => digitar('0')} className={CLASSE_TECLA}>
          0
        </button>
        <button
          type="button"
          aria-label="Apagar"
          disabled={pin.length === 0}
          onClick={apagar}
          className="flex size-[76px] items-center justify-center rounded-full text-texto active:opacity-60 disabled:opacity-0"
        >
          <Delete size={28} strokeWidth={1.75} aria-hidden="true" />
        </button>
      </div>
    </div>
  );
}
