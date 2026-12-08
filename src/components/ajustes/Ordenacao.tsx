import { ChevronDown, ChevronUp } from 'lucide-react';
import type { ReactNode } from 'react';
import { classeLinha } from '../ui/LinhaSelecao';

/** "Ordenar" / "Pronto", acima da lista. */
export function BotaoOrdenar({ ordenando, onChange }: { ordenando: boolean; onChange: (ordenando: boolean) => void }) {
  return (
    <div className="-mt-2 mb-1 flex justify-end">
      <button
        type="button"
        onClick={() => onChange(!ordenando)}
        className={`min-h-11 rounded-full px-3 text-corpo text-marca active:opacity-60 ${ordenando ? 'font-semibold' : ''}`}
      >
        {ordenando ? 'Pronto' : 'Ordenar'}
      </button>
    </div>
  );
}

interface Props {
  nome: string;
  children?: ReactNode;
  primeira: boolean;
  ultima: boolean;
  onMover: (direcao: -1 | 1) => void;
}

const classeSeta = 'flex size-11 items-center justify-center rounded-full text-marca active:bg-preenchimento disabled:text-texto-suave/40';

/** Linha no modo de ordenar: nome e as setas de subir e descer. */
export function LinhaOrdenar({ nome, children, primeira, ultima, onMover }: Props) {
  return (
    <div className={`${classeLinha} pr-2`}>
      {children}
      <span className="min-w-0 flex-1 truncate text-corpo">{nome}</span>
      <button type="button" aria-label={`Subir ${nome}`} disabled={primeira} onClick={() => onMover(-1)} className={classeSeta}>
        <ChevronUp size={22} strokeWidth={1.75} aria-hidden="true" />
      </button>
      <button type="button" aria-label={`Descer ${nome}`} disabled={ultima} onClick={() => onMover(1)} className={classeSeta}>
        <ChevronDown size={22} strokeWidth={1.75} aria-hidden="true" />
      </button>
    </div>
  );
}

/** Itens arquivados, cada um com "Reativar". */
export function ListaArquivadas({ itens, onReativar }: { itens: { id: number; nome: string }[]; onReativar: (id: number) => void }) {
  if (itens.length === 0) return null;
  return (
    <section className="mt-7">
      <h2 className="mb-2 px-4 text-nota text-texto-suave">Arquivadas</h2>
      <div className="grupo">
        {itens.map((item) => (
          <div key={item.id} className={`${classeLinha} pr-2`}>
            <span className="min-w-0 flex-1 truncate text-corpo text-texto-suave">{item.nome}</span>
            <button
              type="button"
              onClick={() => onReativar(item.id)}
              className="min-h-11 rounded-full px-3 text-corpo text-marca active:opacity-60"
            >
              Reativar
            </button>
          </div>
        ))}
      </div>
    </section>
  );
}
