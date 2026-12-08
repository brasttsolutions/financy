import { Link } from 'react-router';
import type { Categoria, DataISO, Transacao } from '../../db/tipos';
import { textoVencimento, type ContaAVencer } from '../../lib/inicio';
import { LinhaConta } from '../contasFixas/LinhaConta';

interface Props {
  contas: ContaAVencer[];
  categorias: Map<number, Categoria>;
  hoje: DataISO;
  onAbrir: (t: Transacao) => void;
}

/** Contas e receitas pendentes dos próximos 7 dias; atrasadas no topo, em vermelho. O toque abre as ações (inclui pagar). */
export function ProximasContas({ contas, categorias, hoje, onAbrir }: Props) {
  return (
    <section aria-labelledby="titulo-contas" className="flex flex-col gap-2">
      <div className="ml-1 flex items-baseline justify-between gap-3">
        <h2 id="titulo-contas" className="text-titulo font-semibold">
          Próximas contas
        </h2>
        <Link to="/mais/contas-fixas" className="-my-2 flex min-h-11 items-center px-1 text-subtitulo text-marca active:opacity-60">
          Ver todas
        </Link>
      </div>
      {contas.length === 0 ? (
        <p className="rounded-2xl bg-superficie px-4 py-3.5 text-subtitulo text-texto-suave">Nada vence nos próximos 7 dias.</p>
      ) : (
        // Divisória depois do ícone: 16 + 32 + 12 px.
        <div className="grupo [--grupo-recuo:60px]">
          {contas.map((c) => (
            <LinhaConta
              key={c.transacao.id}
              item={c}
              categoria={c.transacao.categoriaId !== undefined ? categorias.get(c.transacao.categoriaId) : undefined}
              texto={textoVencimento(c, hoje)}
              onAbrir={onAbrir}
            />
          ))}
        </div>
      )}
    </section>
  );
}
