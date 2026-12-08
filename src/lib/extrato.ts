import type { Categoria, Centavos, DataISO, FormaPagamento, TipoTransacao, Transacao } from '../db/tipos';
import type { Periodo } from './ciclo';
import { criarData, partesData, somarDias, somarMeses, ultimoDiaDoMes } from './datas';

export type PeriodoExtrato =
  | { tipo: 'cicloAtual' | 'cicloAnterior' | 'mesAtual' | 'mesAnterior' | 'ultimos90' | 'tudo' }
  | { tipo: 'personalizado'; inicio: DataISO; fim: DataISO };

export interface FiltrosExtrato {
  periodo: PeriodoExtrato;
  tipo?: TipoTransacao;
  categoriaId?: number;
  contaId?: number;
  formaPagamento?: FormaPagamento;
  tag?: string;
  situacao?: 'pago' | 'pendente';
  busca: string;
}

export const FILTROS_PADRAO: FiltrosExtrato = { periodo: { tipo: 'cicloAtual' }, busca: '' };

function mesInteiro(ano: number, mes: number): Periodo {
  return { inicio: criarData(ano, mes, 1), fim: criarData(ano, mes, ultimoDiaDoMes(ano, mes)) };
}

/** Intervalo de datas do período; `null` = sem limite (tudo). */
export function resolverPeriodo(
  p: PeriodoExtrato,
  hoje: DataISO,
  cicloAtual: Periodo,
  cicloAnterior: Periodo,
): Periodo | null {
  const { ano, mes } = partesData(hoje);
  switch (p.tipo) {
    case 'cicloAtual':
      return { inicio: cicloAtual.inicio, fim: cicloAtual.fim };
    case 'cicloAnterior':
      return { inicio: cicloAnterior.inicio, fim: cicloAnterior.fim };
    case 'mesAtual':
      return mesInteiro(ano, mes);
    case 'mesAnterior': {
      const anterior = somarMeses(ano, mes, -1);
      return mesInteiro(anterior.ano, anterior.mes);
    }
    case 'ultimos90':
      return { inicio: somarDias(hoje, -89), fim: hoje };
    case 'tudo':
      return null;
    case 'personalizado':
      return { inicio: p.inicio, fim: p.fim };
  }
}

/** Minúsculas e sem acentos, para busca. */
export function normalizarTexto(s: string): string {
  return s
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase();
}

export function filtrarTransacoes(
  ts: Transacao[],
  f: FiltrosExtrato,
  periodo: Periodo | null,
  categorias: Map<number, Categoria>,
): Transacao[] {
  const termo = normalizarTexto(f.busca.trim());
  return ts.filter((t) => {
    if (periodo && (t.data < periodo.inicio || t.data > periodo.fim)) return false;
    if (f.tipo && t.tipo !== f.tipo) return false;
    if (f.categoriaId !== undefined && t.categoriaId !== f.categoriaId) return false;
    if (f.contaId !== undefined && t.contaId !== f.contaId && t.contaDestinoId !== f.contaId) return false;
    if (f.formaPagamento && t.formaPagamento !== f.formaPagamento) return false;
    if (f.tag && !t.tags.includes(f.tag)) return false;
    if (f.situacao === 'pago' && !t.pago) return false;
    if (f.situacao === 'pendente' && t.pago) return false;
    if (termo) {
      const categoria = t.categoriaId !== undefined ? categorias.get(t.categoriaId)?.nome : undefined;
      const texto = normalizarTexto([t.descricao, t.observacao, categoria, ...t.tags].filter(Boolean).join(' '));
      if (!texto.includes(termo)) return false;
    }
    return true;
  });
}

/** Efeito no saldo: receita soma, despesa subtrai, transferência não muda o total. */
function efeito(t: Transacao): Centavos {
  if (t.tipo === 'receita') return t.valorCentavos;
  if (t.tipo === 'despesa') return -t.valorCentavos;
  return 0;
}

export interface GrupoDia {
  data: DataISO;
  totalCentavos: Centavos;
  itens: Transacao[];
}

export function agruparPorDia(ts: Transacao[]): GrupoDia[] {
  const porDia = new Map<DataISO, Transacao[]>();
  for (const t of ts) {
    const lista = porDia.get(t.data);
    if (lista) lista.push(t);
    else porDia.set(t.data, [t]);
  }
  return [...porDia.entries()]
    .sort(([a], [b]) => b.localeCompare(a))
    .map(([data, itens]) => ({
      data,
      totalCentavos: itens.reduce((soma, t) => soma + efeito(t), 0),
      itens: [...itens].sort((a, b) => b.criadoEm - a.criadoEm),
    }));
}

/** Linha da lista virtualizada do extrato: cabeçalho do dia ou lançamento (com a posição dentro do dia). */
export type LinhaExtrato =
  | { tipo: 'dia'; grupo: GrupoDia }
  | { tipo: 'item'; transacao: Transacao; primeira: boolean; ultima: boolean };

/** Achata os dias em linhas; `primeira`/`ultima` arredondam os cantos do grupo de cada dia. */
export function linhasDoExtrato(grupos: GrupoDia[]): LinhaExtrato[] {
  return grupos.flatMap((grupo): LinhaExtrato[] => [
    { tipo: 'dia', grupo },
    ...grupo.itens.map(
      (transacao, i): LinhaExtrato => ({ tipo: 'item', transacao, primeira: i === 0, ultima: i === grupo.itens.length - 1 }),
    ),
  ]);
}

export function resumirPeriodo(ts: Transacao[]): { entradasCentavos: Centavos; saidasCentavos: Centavos; saldoCentavos: Centavos } {
  let entradasCentavos = 0;
  let saidasCentavos = 0;
  for (const t of ts) {
    if (t.tipo === 'receita') entradasCentavos += t.valorCentavos;
    if (t.tipo === 'despesa') saidasCentavos += t.valorCentavos;
  }
  return { entradasCentavos, saidasCentavos, saldoCentavos: entradasCentavos - saidasCentavos };
}

/** Quantos filtros do sheet estão ativos (a busca fica fora: ela já aparece na tela). */
export function contarFiltrosAtivos(f: FiltrosExtrato): number {
  return [
    f.periodo.tipo !== FILTROS_PADRAO.periodo.tipo,
    f.tipo !== undefined,
    f.categoriaId !== undefined,
    f.contaId !== undefined,
    f.formaPagamento !== undefined,
    f.tag !== undefined,
    f.situacao !== undefined,
  ].filter(Boolean).length;
}

/** Categorias mais usadas nos últimos `dias` primeiro; empate pela ordem; sem arquivadas. */
export function ordenarCategoriasPorUso(categorias: Categoria[], ts: Transacao[], hoje: DataISO, dias = 90): Categoria[] {
  const desde = somarDias(hoje, -(dias - 1));
  const usos = new Map<number, number>();
  for (const t of ts) {
    if (t.categoriaId === undefined || t.data < desde || t.data > hoje) continue;
    usos.set(t.categoriaId, (usos.get(t.categoriaId) ?? 0) + 1);
  }
  return categorias
    .filter((c) => !c.arquivada)
    .sort((a, b) => (usos.get(b.id) ?? 0) - (usos.get(a.id) ?? 0) || a.ordem - b.ordem);
}
