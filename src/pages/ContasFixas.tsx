import { useLiveQuery } from 'dexie-react-hooks';
import { ChevronRight, Plus } from 'lucide-react';
import { useMemo } from 'react';
import { Link, useSearchParams } from 'react-router';
import { LinhaConta } from '../components/contasFixas/LinhaConta';
import { useAcoesLancamento } from '../components/extrato/useAcoesLancamento';
import { IconeCategoria } from '../components/IconeCategoria';
import { Pagina } from '../components/layout/Pagina';
import { Progresso } from '../components/ui/Progresso';
import { Segmentado } from '../components/ui/Segmentado';
import { db } from '../db/db';
import type { Categoria, Recorrencia } from '../db/tipos';
import { useCategorias, useContexto, useDiaAtual, useRecorrencias } from '../hooks/useDados';
import { contasDoCiclo, textoConta, type ListaContas } from '../lib/contasFixas';
import { criarCalendario } from '../lib/diasUteis';
import { formatarBRL } from '../lib/dinheiro';
import { rotuloFimCiclo } from '../lib/inicio';
import { descreverRegra } from '../lib/recorrencias';
import { ROTULO_FORMA } from '../lib/rotulos';

type Aba = 'despesa' | 'receita';

const ABAS: { valor: Aba; rotulo: string }[] = [
  { valor: 'despesa', rotulo: 'A pagar' },
  { valor: 'receita', rotulo: 'A receber' },
];

function Resumo({ lista, receita, fimCiclo }: { lista: ListaContas; receita: boolean; fimCiclo: string }) {
  const feito = receita ? 'Recebido' : 'Pago';
  const resumo = `${feito} ${formatarBRL(lista.pagoCentavos)} de ${formatarBRL(lista.totalCentavos)}`;
  return (
    <section aria-label="Resumo do ciclo" className="rounded-2xl bg-superficie px-4 pt-3.5 pb-4">
      <p className="text-nota text-texto-suave">
        {receita ? 'Falta receber' : 'Falta pagar'} · ciclo {fimCiclo}
      </p>
      <p className="mt-0.5 text-titulo font-semibold tabular-nums">{formatarBRL(lista.faltaCentavos)}</p>
      <Progresso className="mt-2.5" gastoCentavos={lista.pagoCentavos} limiteCentavos={lista.totalCentavos} rotulo={resumo} />
      <p className="mt-2 text-nota text-texto-suave">{resumo}</p>
    </section>
  );
}

function LinhaRecorrencia({ r, categoria }: { r: Recorrencia; categoria?: Categoria }) {
  const titulo = r.descricao.trim() || categoria?.nome || 'Conta fixa';
  const detalhes = [r.ativa ? undefined : 'Pausada', descreverRegra(r), r.valorVariavel ? 'valor previsto' : ROTULO_FORMA[r.formaPagamento]]
    .filter(Boolean)
    .join(' · ');
  return (
    <Link
      to={`/mais/contas-fixas/${r.id}`}
      aria-label={`${titulo}, ${formatarBRL(r.valorCentavos)}, ${detalhes}`}
      className="flex min-h-[60px] items-center gap-3 px-4 py-2 active:bg-preenchimento"
    >
      <span
        aria-hidden="true"
        className={`flex size-8 shrink-0 items-center justify-center rounded-[9px] bg-preenchimento ${r.ativa ? '' : 'opacity-50'}`}
      >
        <IconeCategoria icone={categoria?.icone} tamanho={18} />
      </span>
      <span className="min-w-0 flex-1">
        <span className={`block truncate text-corpo ${r.ativa ? '' : 'text-texto-suave'}`}>{titulo}</span>
        <span className="block truncate text-nota text-texto-suave">{detalhes}</span>
      </span>
      <span className="shrink-0 text-corpo whitespace-nowrap text-texto-suave tabular-nums">{formatarBRL(r.valorCentavos)}</span>
      <ChevronRight size={18} strokeWidth={1.75} aria-hidden="true" className="shrink-0 text-texto-suave" />
    </Link>
  );
}

/** Contas fixas e receitas do ciclo: o que falta pagar/receber, o que já foi, e o cadastro do que se repete. */
export default function ContasFixas() {
  const hoje = useDiaAtual();
  const contexto = useContexto();
  const transacoes = useLiveQuery(() => db.transacoes.toArray());
  const recorrencias = useRecorrencias();
  const categorias = useCategorias();
  const [parametros, setParametros] = useSearchParams();
  const aba: Aba = parametros.get('tipo') === 'receita' ? 'receita' : 'despesa';

  const mapaCategorias = useMemo(() => new Map((categorias ?? []).map((c) => [c.id, c])), [categorias]);
  const acoes = useAcoesLancamento(mapaCategorias);
  const calendario = useMemo(
    () => (contexto ? criarCalendario('bancario', { feriadosLocais: contexto.feriadosLocais }) : undefined),
    [contexto],
  );
  const lista = useMemo(
    () => (transacoes && contexto && calendario ? contasDoCiclo(transacoes, aba, contexto.ciclo, hoje, calendario) : undefined),
    [transacoes, contexto, calendario, aba, hoje],
  );

  if (!lista || !contexto || !recorrencias || !categorias) return <Pagina titulo="Contas fixas" voltar />;

  const receita = aba === 'receita';
  const cadastradas = recorrencias
    .filter((r) => r.tipo === aba)
    .sort((a, b) => Number(b.ativa) - Number(a.ativa) || b.valorCentavos - a.valorCentavos);
  const categoriaDe = (id: number | undefined) => (id !== undefined ? mapaCategorias.get(id) : undefined);

  return (
    <Pagina titulo="Contas fixas" voltar>
      <div className="flex flex-col gap-7">
        <Segmentado
          rotulo="Mostrar"
          ocultarRotulo
          nome="lista-contas-fixas"
          opcoes={ABAS}
          valor={aba}
          onChange={(tipo) => setParametros(tipo === 'receita' ? { tipo } : {}, { replace: true })}
        />

        <Resumo lista={lista} receita={receita} fimCiclo={rotuloFimCiclo(contexto.ciclo.fim, hoje)} />

        <section aria-labelledby="titulo-do-ciclo" className="flex flex-col gap-2">
          <h2 id="titulo-do-ciclo" className="ml-1 text-titulo font-semibold">
            {receita ? 'A receber' : 'A pagar'}
          </h2>
          {lista.itens.length === 0 ? (
            <p className="rounded-2xl bg-superficie px-4 py-3.5 text-subtitulo text-texto-suave">
              {receita ? 'Nada a receber neste ciclo.' : 'Nenhuma conta neste ciclo.'}
            </p>
          ) : (
            <div className="grupo [--grupo-recuo:60px]">
              {lista.itens.map((item) => (
                <LinhaConta
                  key={item.transacao.id}
                  item={item}
                  categoria={categoriaDe(item.transacao.categoriaId)}
                  texto={textoConta(item, hoje)}
                  onAbrir={acoes.abrir}
                />
              ))}
            </div>
          )}
        </section>

        <section aria-labelledby="titulo-cadastradas" className="flex flex-col gap-2">
          <h2 id="titulo-cadastradas" className="ml-1 text-titulo font-semibold">
            Cadastradas
          </h2>
          {cadastradas.length === 0 && (
            <p className="px-1 text-subtitulo text-texto-suave">
              {receita
                ? 'Cadastre o salário: todo mês o app cria o recebimento previsto, e o ciclo começa no dia dele.'
                : 'Cadastre aluguel, luz, internet… Todo ciclo o app cria cada conta como pendente, e ela já sai do que você pode gastar.'}
            </p>
          )}
          <div className="grupo [--grupo-recuo:60px]">
            {cadastradas.map((r) => (
              <LinhaRecorrencia key={r.id} r={r} categoria={categoriaDe(r.categoriaId)} />
            ))}
            <Link
              to={`/mais/contas-fixas/nova?tipo=${aba}`}
              className="flex min-h-12 items-center gap-3 px-4 text-corpo text-marca active:bg-preenchimento"
            >
              <span aria-hidden="true" className="flex size-8 shrink-0 items-center justify-center">
                <Plus size={22} strokeWidth={2} />
              </span>
              {receita ? 'Nova receita fixa' : 'Nova conta fixa'}
            </Link>
          </div>
        </section>
      </div>
      {acoes.paineis}
    </Pagina>
  );
}
