import { useLiveQuery } from 'dexie-react-hooks';
import { ChevronDown, Search, SlidersHorizontal } from 'lucide-react';
import { useMemo, useState } from 'react';
import { useLocation } from 'react-router';
import { FiltrosExtratoSheet } from '../components/extrato/FiltrosExtratoSheet';
import { ListaExtrato } from '../components/extrato/ListaExtrato';
import { useAcoesLancamento } from '../components/extrato/useAcoesLancamento';
import { Pagina } from '../components/layout/Pagina';
import { db } from '../db/db';
import type { Transacao } from '../db/tipos';
import { useCategorias, useContas, useContexto, useDiaAtual } from '../hooks/useDados';
import { formatarDataBR } from '../lib/datas';
import { formatarBRL } from '../lib/dinheiro';
import {
  FILTROS_PADRAO,
  agruparPorDia,
  contarFiltrosAtivos,
  filtrarTransacoes,
  resolverPeriodo,
  resumirPeriodo,
  type FiltrosExtrato,
} from '../lib/extrato';
import { ROTULO_PERIODO } from '../lib/rotulos';

// Filtros sobrevivem à ida para a edição e à volta (vale enquanto o app estiver aberto).
let filtrosDaSessao: FiltrosExtrato = FILTROS_PADRAO;
// Entradas do histórico cujos filtros (vindos de outra tela, ex.: Relatórios) já foram aplicados: voltar para elas não os reaplica.
const navegacoesAplicadas = new Set<string>();

export default function Extrato() {
  const hoje = useDiaAtual();
  const contexto = useContexto();
  const categorias = useCategorias();
  const contas = useContas();

  const location = useLocation();
  const [filtros, setFiltrosEstado] = useState<FiltrosExtrato>(() => {
    const vindos = (location.state as { filtros?: FiltrosExtrato } | null)?.filtros;
    if (vindos && !navegacoesAplicadas.has(location.key)) {
      navegacoesAplicadas.add(location.key);
      filtrosDaSessao = vindos;
    }
    return filtrosDaSessao;
  });
  const setFiltros = (f: FiltrosExtrato) => {
    filtrosDaSessao = f;
    setFiltrosEstado(f);
  };
  const [filtrosAbertos, setFiltrosAbertos] = useState(false);

  const periodo = useMemo(
    () => (contexto ? resolverPeriodo(filtros.periodo, hoje, contexto.ciclo, contexto.cicloAnterior) : undefined),
    [contexto, filtros.periodo, hoje],
  );
  const transacoes = useLiveQuery<Transacao[] | undefined>(
    () => {
      if (periodo === undefined) return undefined;
      return periodo ? db.transacoes.where('data').between(periodo.inicio, periodo.fim, true, true).toArray() : db.transacoes.toArray();
    },
    [periodo?.inicio, periodo?.fim, periodo === null],
  );
  const tags = useLiveQuery(() => db.transacoes.orderBy('tags').uniqueKeys(), []);

  const mapaCategorias = useMemo(() => new Map((categorias ?? []).map((c) => [c.id, c])), [categorias]);
  const mapaContas = useMemo(() => new Map((contas ?? []).map((c) => [c.id, c])), [contas]);
  const acoes = useAcoesLancamento(mapaCategorias);
  const filtradas = useMemo(
    () => (transacoes ? filtrarTransacoes(transacoes, filtros, periodo ?? null, mapaCategorias) : undefined),
    [transacoes, filtros, periodo, mapaCategorias],
  );
  const grupos = useMemo(() => (filtradas ? agruparPorDia(filtradas) : []), [filtradas]);
  const resumo = useMemo(() => resumirPeriodo(filtradas ?? []), [filtradas]);
  const ativos = contarFiltrosAtivos(filtros);
  // O período tem o próprio chip; o chip "Filtros" conta só os outros.
  const periodoMudou = filtros.periodo.tipo !== FILTROS_PADRAO.periodo.tipo;
  const outrosAtivos = ativos - (periodoMudou ? 1 : 0);

  const datasPeriodo = periodo ? `${formatarDataBR(periodo.inicio)} a ${formatarDataBR(periodo.fim)}` : '';
  const classeChip = (ativo: boolean) =>
    `flex h-[34px] shrink-0 items-center gap-1.5 rounded-full px-3.5 text-subtitulo font-medium transition-opacity active:opacity-60 ${
      ativo ? 'bg-marca text-sobre-marca' : 'bg-preenchimento text-texto'
    }`;

  return (
    <Pagina titulo="Extrato">
      <label className="relative block">
        <span className="sr-only">Buscar lançamentos</span>
        <Search
          size={18}
          strokeWidth={1.75}
          aria-hidden="true"
          className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-texto-suave"
        />
        <input
          type="search"
          value={filtros.busca}
          onChange={(e) => setFiltros({ ...filtros, busca: e.target.value })}
          placeholder="Buscar"
          autoComplete="off"
          enterKeyHint="search"
          className="h-10 w-full rounded-xl bg-preenchimento pr-3 pl-9 text-corpo placeholder:text-texto-suave focus-visible:outline-none"
        />
      </label>

      <div className="mt-3 flex gap-2">
        <button
          type="button"
          onClick={() => setFiltrosAbertos(true)}
          aria-label={`Período: ${ROTULO_PERIODO[filtros.periodo.tipo]}`}
          className={classeChip(periodoMudou)}
        >
          {ROTULO_PERIODO[filtros.periodo.tipo]}
          <ChevronDown size={14} strokeWidth={2} aria-hidden="true" />
        </button>
        <button
          type="button"
          onClick={() => setFiltrosAbertos(true)}
          aria-label={outrosAtivos > 0 ? `Filtros, ${outrosAtivos} ${outrosAtivos === 1 ? 'ativo' : 'ativos'}` : 'Filtros'}
          className={classeChip(outrosAtivos > 0)}
        >
          <SlidersHorizontal size={14} strokeWidth={2} aria-hidden="true" />
          Filtros
          {outrosAtivos > 0 && <span className="tabular-nums">· {outrosAtivos}</span>}
        </button>
      </div>

      {datasPeriodo && <p className="mt-3 px-4 text-nota text-texto-suave">{datasPeriodo}</p>}

      <dl className="mt-2 grid grid-cols-2 rounded-2xl bg-superficie">
        <div className="min-w-0 px-4 pt-3 pb-2.5">
          <dt className="text-nota text-texto-suave">Entradas</dt>
          <dd className="text-corpo font-medium whitespace-nowrap text-sucesso-texto tabular-nums">
            {formatarBRL(resumo.entradasCentavos)}
          </dd>
        </div>
        <div className="min-w-0 px-4 pt-3 pb-2.5">
          <dt className="text-nota text-texto-suave">Saídas</dt>
          <dd className="text-corpo font-medium whitespace-nowrap tabular-nums">{formatarBRL(resumo.saidasCentavos)}</dd>
        </div>
        {/* Divisória com o mesmo recuo das listas agrupadas. */}
        <div className="relative col-span-2 flex min-h-12 items-center justify-between gap-3 px-4 before:absolute before:top-0 before:right-0 before:left-4 before:h-px before:bg-separador">
          <dt className="text-corpo">Saldo do período</dt>
          <dd
            className={`text-corpo font-semibold whitespace-nowrap tabular-nums ${resumo.saldoCentavos < 0 ? 'text-perigo-texto' : ''}`}
          >
            {formatarBRL(resumo.saldoCentavos)}
          </dd>
        </div>
      </dl>

      <div>
        {filtradas === undefined ? null : grupos.length === 0 ? (
          <p className="py-12 text-center text-subtitulo text-texto-suave">
            {filtros.busca.trim() || ativos > 0 ? 'Nenhum lançamento encontrado' : 'Nenhum lançamento neste período'}
          </p>
        ) : (
          <ListaExtrato
            grupos={grupos}
            hoje={hoje}
            categorias={mapaCategorias}
            contas={mapaContas}
            onAbrirAcoes={acoes.abrir}
            onEditar={acoes.editar}
            onExcluir={acoes.pedirExclusao}
          />
        )}
      </div>

      <FiltrosExtratoSheet
        aberto={filtrosAbertos}
        onFechar={() => setFiltrosAbertos(false)}
        filtros={filtros}
        onChange={setFiltros}
        categorias={categorias ?? []}
        contas={contas ?? []}
        tags={(tags ?? []).map(String)}
        hoje={hoje}
      />

      {acoes.paineis}
    </Pagina>
  );
}
