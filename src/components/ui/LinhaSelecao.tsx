import { ChevronsUpDown } from 'lucide-react';
import type { ComponentProps } from 'react';

/** Linha de lista agrupada: rótulo à esquerda e controle à direita, com 48 px de altura. */
export const classeLinha = 'flex min-h-12 items-center gap-3 px-4';
/** Valor alinhado à direita dentro de uma linha (data, seleção, texto). */
export const classeValorLinha = 'min-w-0 flex-1 bg-transparent text-right text-corpo text-texto-suave';

interface Props extends ComponentProps<'select'> {
  rotulo: string;
}

/**
 * Linha "rótulo à esquerda, valor à direita" no estilo Ajustes, com um `<select>` nativo
 * (no iPhone abre a roda de opções). O `<label>` envolve tudo: a linha inteira é o alvo do toque.
 */
export function LinhaSelecao({ rotulo, children, className = '', ...select }: Props) {
  return (
    <label className={`${classeLinha} ${className}`}>
      <span className="shrink-0 text-corpo">{rotulo}</span>
      <span className="relative flex min-w-0 flex-1 items-center justify-end">
        <select {...select} className={`${classeValorLinha} appearance-none truncate pr-6`}>
          {children}
        </select>
        <ChevronsUpDown
          size={16}
          strokeWidth={1.75}
          aria-hidden="true"
          className="pointer-events-none absolute right-0 text-texto-suave"
        />
      </span>
    </label>
  );
}
