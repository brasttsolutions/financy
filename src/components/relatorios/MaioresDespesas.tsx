import { Link } from 'react-router';
import type { Categoria, Transacao } from '../../db/tipos';
import { formatarDataBR } from '../../lib/datas';
import { formatarBRL } from '../../lib/dinheiro';
import { dataDeCompetencia } from '../../lib/orcamento';
import { tituloTransacao } from '../extrato/ItemTransacao';
import { IconeCategoria } from '../IconeCategoria';

interface Props {
  transacoes: Transacao[];
  categorias: Map<number, Categoria>;
}

/** As maiores despesas do ciclo; o toque abre a edição. */
export function MaioresDespesas({ transacoes, categorias }: Props) {
  if (transacoes.length === 0) return null;
  return (
    <section aria-labelledby="titulo-maiores" className="flex flex-col gap-2">
      <h2 id="titulo-maiores" className="ml-1 text-titulo font-semibold">
        Maiores despesas
      </h2>
      <div className="grupo [--grupo-recuo:60px]">
        {transacoes.map((t) => {
          const categoria = t.categoriaId !== undefined ? categorias.get(t.categoriaId) : undefined;
          const titulo = tituloTransacao(t, categoria);
          const data = formatarDataBR(dataDeCompetencia(t)).slice(0, 5);
          const detalhe = [data, t.descricao.trim() ? categoria?.nome : undefined].filter(Boolean).join(' · ');
          const valor = formatarBRL(t.valorCentavos);
          return (
            <Link
              key={t.id}
              to={`/editar/${t.id}`}
              aria-label={[titulo, valor, detalhe, t.pago ? undefined : 'pendente'].filter(Boolean).join(', ')}
              className="flex min-h-[60px] items-center gap-3 px-4 py-2.5 active:bg-preenchimento"
            >
              <span aria-hidden="true" className="flex size-8 shrink-0 items-center justify-center rounded-[9px] bg-preenchimento">
                <IconeCategoria icone={categoria?.icone ?? ''} tamanho={18} />
              </span>
              <span className="min-w-0 flex-1">
                <span className="block truncate text-corpo">{titulo}</span>
                <span className="block truncate text-nota text-texto-suave tabular-nums">
                  {detalhe}
                  {!t.pago && <span className="text-aviso-texto"> · Pendente</span>}
                </span>
              </span>
              <span className="shrink-0 text-corpo whitespace-nowrap tabular-nums">{valor}</span>
            </Link>
          );
        })}
      </div>
    </section>
  );
}
