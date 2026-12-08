import { Link } from 'react-router';
import { formatarBRL } from '../../lib/dinheiro';
import { textoSituacaoLimite, type LinhaOrcamento } from '../../lib/orcamentoCategorias';
import { IconeCategoria } from '../IconeCategoria';

/** Categorias que chegaram a 80% do limite ou passaram dele. Some quando não há nenhuma. */
export function LimitesCategorias({ linhas }: { linhas: LinhaOrcamento[] }) {
  if (linhas.length === 0) return null;
  return (
    <section aria-labelledby="titulo-limites" className="flex flex-col gap-2">
      <div className="ml-1 flex items-baseline justify-between gap-3">
        <h2 id="titulo-limites" className="text-titulo font-semibold">
          Limites por categoria
        </h2>
        <Link to="/mais/orcamento" className="-my-2 flex min-h-11 items-center px-1 text-subtitulo text-marca active:opacity-60">
          Ver todos
        </Link>
      </div>
      <div className="grupo [--grupo-recuo:60px]">
        {linhas.map((l) => {
          const situacao = textoSituacaoLimite(l);
          const valores = `${formatarBRL(l.gastoCentavos)} de ${formatarBRL(l.limiteCentavos ?? 0)}`;
          return (
            <Link
              key={l.categoria.id}
              to="/mais/orcamento"
              aria-label={`${l.categoria.nome}, ${valores}, ${situacao}`}
              className="flex min-h-[60px] items-center gap-3 px-4 py-2 active:bg-preenchimento"
            >
              <span aria-hidden="true" className="flex size-8 shrink-0 items-center justify-center rounded-[9px] bg-preenchimento">
                <IconeCategoria icone={l.categoria.icone} tamanho={18} />
              </span>
              <span className="min-w-0 flex-1">
                <span className="block truncate text-corpo">{l.categoria.nome}</span>
                <span className="block truncate text-nota text-texto-suave tabular-nums">{valores}</span>
              </span>
              <span
                className={`shrink-0 text-subtitulo whitespace-nowrap tabular-nums ${
                  l.estado === 'estourado' ? 'text-perigo-texto' : 'text-atencao-texto'
                }`}
              >
                {situacao}
              </span>
            </Link>
          );
        })}
      </div>
    </section>
  );
}
