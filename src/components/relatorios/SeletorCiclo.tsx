import { ChevronLeft, ChevronRight } from 'lucide-react';

interface Props {
  rotulo: string;
  detalhe: string;
  /** `undefined` = não há ciclo antes (começo do uso). */
  onAnterior?: () => void;
  /** `undefined` = já está no ciclo atual. */
  onProximo?: () => void;
}

const classeSeta =
  'flex size-11 shrink-0 items-center justify-center rounded-full bg-preenchimento text-texto active:opacity-60 disabled:opacity-40';

/** Filtro de período dos relatórios: um ciclo por vez, com setas para os vizinhos. Fica acima de tudo o que ele muda. */
export function SeletorCiclo({ rotulo, detalhe, onAnterior, onProximo }: Props) {
  return (
    <div role="group" aria-label="Ciclo do relatório" className="flex items-center justify-between gap-3">
      <button type="button" aria-label="Ciclo anterior" disabled={!onAnterior} onClick={onAnterior} className={classeSeta}>
        <ChevronLeft size={22} strokeWidth={1.75} aria-hidden="true" />
      </button>
      <div aria-live="polite" className="min-w-0 text-center">
        <p className="truncate text-corpo font-semibold">{rotulo}</p>
        <p className="text-nota text-texto-suave tabular-nums">{detalhe}</p>
      </div>
      <button type="button" aria-label="Próximo ciclo" disabled={!onProximo} onClick={onProximo} className={classeSeta}>
        <ChevronRight size={22} strokeWidth={1.75} aria-hidden="true" />
      </button>
    </div>
  );
}
