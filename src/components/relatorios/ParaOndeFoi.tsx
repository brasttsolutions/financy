import { ChevronRight } from 'lucide-react';
import { formatarBRL } from '../../lib/dinheiro';
import type { FatiaCategoria } from '../../lib/relatorios';
import { IconeCategoria } from '../IconeCategoria';

interface Props {
  fatias: FatiaCategoria[];
  /** Abre os lançamentos da categoria (linhas "Sem categoria" não abrem). */
  onAbrir: (f: FatiaCategoria) => void;
}

function textoPercentual(f: FatiaCategoria): string {
  return f.percentual === 0 && f.totalCentavos > 0 ? '<1%' : `${f.percentual}%`;
}

function ConteudoLinha({ f }: { f: FatiaCategoria }) {
  return (
    <>
      <span aria-hidden="true" className="flex size-8 shrink-0 items-center justify-center rounded-[9px] bg-preenchimento">
        <IconeCategoria icone={f.categoria?.icone ?? ''} tamanho={18} />
      </span>
      <span className="min-w-0 flex-1">
        <span className="flex items-baseline justify-between gap-3">
          <span className="truncate text-corpo">{f.nome}</span>
          <span className="shrink-0 text-corpo whitespace-nowrap tabular-nums">{formatarBRL(f.totalCentavos)}</span>
        </span>
        <span aria-hidden="true" className="mt-1.5 flex items-center gap-3">
          {/* Barra numa cor só, proporcional à maior categoria: ponta arredondada, base reta. */}
          <span className="h-1.5 flex-1">
            <span className="block h-full rounded-r-[3px] bg-marca" style={{ width: `max(2px, ${f.fracaoDoMaior * 100}%)` }} />
          </span>
          <span className="w-9 shrink-0 text-right text-nota text-texto-suave tabular-nums">{textoPercentual(f)}</span>
        </span>
      </span>
    </>
  );
}

/** Despesas do ciclo por categoria, da maior para a menor (barras na mesma base comparam melhor que uma rosca). */
export function ParaOndeFoi({ fatias, onAbrir }: Props) {
  return (
    <section aria-labelledby="titulo-para-onde" className="flex flex-col gap-2">
      <h2 id="titulo-para-onde" className="ml-1 text-titulo font-semibold">
        Para onde foi
      </h2>
      {fatias.length === 0 ? (
        <p className="rounded-2xl bg-superficie px-4 py-3.5 text-subtitulo text-texto-suave">Nenhuma despesa neste ciclo.</p>
      ) : (
        <div className="grupo [--grupo-recuo:60px]">
          {fatias.map((f) => {
            const rotulo = `${f.nome}, ${formatarBRL(f.totalCentavos)}, ${textoPercentual(f)} das saídas`;
            return f.categoria ? (
              <button
                key={f.categoria.id}
                type="button"
                onClick={() => onAbrir(f)}
                aria-label={`${rotulo}. Ver lançamentos`}
                className="flex min-h-[60px] w-full items-center gap-3 px-4 py-2.5 text-left active:bg-preenchimento"
              >
                <ConteudoLinha f={f} />
                <ChevronRight size={18} strokeWidth={1.75} aria-hidden="true" className="shrink-0 text-texto-suave" />
              </button>
            ) : (
              <div key="sem-categoria" role="group" aria-label={rotulo} className="flex min-h-[60px] items-center gap-3 px-4 py-2.5 pr-[46px]">
                <ConteudoLinha f={f} />
              </div>
            );
          })}
        </div>
      )}
    </section>
  );
}
