import { useId } from 'react';

interface Opcao<T extends string> {
  valor: T;
  rotulo: string;
}

interface Props<T extends string> {
  rotulo: string;
  /** `name` dos radios; precisa ser único na tela. */
  nome: string;
  opcoes: Opcao<T>[];
  valor: T;
  onChange: (valor: T) => void;
  ocultarRotulo?: boolean;
}

/** Controle segmentado no estilo iOS, feito com radios (funciona com VoiceOver e teclado). */
export function Segmentado<T extends string>({ rotulo, nome, opcoes, valor, onChange, ocultarRotulo }: Props<T>) {
  const idRotulo = useId();
  return (
    <div>
      <p id={idRotulo} className={ocultarRotulo ? 'sr-only' : 'mb-2 px-4 text-nota text-texto-suave'}>
        {rotulo}
      </p>
      <div
        role="radiogroup"
        aria-labelledby={idRotulo}
        className="grid gap-0.5 rounded-[10px] bg-preenchimento p-0.5"
        style={{ gridTemplateColumns: `repeat(${opcoes.length}, minmax(0, 1fr))` }}
      >
        {opcoes.map((opcao) => (
          <label
            key={opcao.valor}
            className="flex min-h-11 cursor-pointer items-center justify-center rounded-lg px-2 text-center text-subtitulo font-medium text-texto-suave transition-colors has-checked:bg-segmento has-checked:font-semibold has-checked:text-texto has-checked:shadow-[0_1px_3px_rgb(0_0_0/0.12)] has-focus-visible:outline-2 has-focus-visible:outline-marca"
          >
            <input
              type="radio"
              name={nome}
              value={opcao.valor}
              className="sr-only"
              checked={valor === opcao.valor}
              onChange={() => onChange(opcao.valor)}
            />
            {opcao.rotulo}
          </label>
        ))}
      </div>
    </div>
  );
}
