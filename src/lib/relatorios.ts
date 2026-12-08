import type { Categoria, Centavos, Conta, DataISO, Transacao } from '../db/tipos';
import type { Periodo } from './ciclo';
import { criarData, diferencaEmDias, menorData, partesData, somarDias, somarMeses, ultimoDiaDoMes } from './datas';
import { formatarBRL } from './dinheiro';
import { dataDeCompetencia } from './orcamento';

// Relatórios: contas sobre um ciclo (ou um trecho dele). Funções puras.
// Receitas e despesas contam pagas + pendentes pela competência (vencimento ou data); transferências ficam fora.

const MESES = [
  'janeiro',
  'fevereiro',
  'março',
  'abril',
  'maio',
  'junho',
  'julho',
  'agosto',
  'setembro',
  'outubro',
  'novembro',
  'dezembro',
];

/** Mês com mais dias dentro do ciclo (empate: o primeiro). É o "mês" do ciclo nos relatórios. */
export function mesDoCiclo(p: Periodo): { ano: number; mes: number } {
  let { ano, mes } = partesData(p.inicio);
  let melhor = { ano, mes, dias: 0 };
  while (criarData(ano, mes, 1) <= p.fim) {
    const inicioMes = criarData(ano, mes, 1);
    const fimMes = criarData(ano, mes, ultimoDiaDoMes(ano, mes));
    const de = p.inicio > inicioMes ? p.inicio : inicioMes;
    const ate = p.fim < fimMes ? p.fim : fimMes;
    const dias = diferencaEmDias(de, ate) + 1;
    if (dias > melhor.dias) melhor = { ano, mes, dias };
    ({ ano, mes } = somarMeses(ano, mes, 1));
  }
  return { ano: melhor.ano, mes: melhor.mes };
}

/** "Dezembro de 2026". */
export function rotuloCiclo(p: Periodo): string {
  const { ano, mes } = mesDoCiclo(p);
  const nome = MESES[mes - 1] ?? '';
  return `${nome.charAt(0).toUpperCase()}${nome.slice(1)} de ${ano}`;
}

/** "dez". */
export function rotuloCicloCurto(p: Periodo): string {
  return (MESES[mesDoCiclo(p).mes - 1] ?? '').slice(0, 3);
}

function dataValida(texto: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(texto)) return false;
  const { ano, mes, dia } = partesData(texto);
  return mes >= 1 && mes <= 12 && dia >= 1 && dia <= ultimoDiaDoMes(ano, mes);
}

/**
 * Ciclo pedido na URL (`?ciclo=` com qualquer data dentro dele). Sem parâmetro, inválido ou depois do
 * ciclo atual: o atual. Antes do primeiro lançamento: o ciclo do primeiro lançamento.
 */
export function cicloEscolhido<P extends Periodo>(
  parametro: string | null,
  atual: P,
  primeiraData: DataISO | undefined,
  cicloDe: (data: DataISO) => P,
): P {
  if (!parametro || !dataValida(parametro) || parametro >= atual.inicio) return atual;
  if (primeiraData === undefined) return atual;
  return cicloDe(parametro < primeiraData ? primeiraData : parametro);
}

function noPeriodo(t: Transacao, periodo: Periodo, ate?: DataISO): boolean {
  const competencia = dataDeCompetencia(t);
  return competencia >= periodo.inicio && competencia <= periodo.fim && (ate === undefined || competencia <= ate);
}

export interface TotaisPeriodo {
  receitasCentavos: Centavos;
  despesasCentavos: Centavos;
}

/** Receitas e despesas com competência no período (e até `ate`, se informado). */
export function totaisDoPeriodo(ts: Transacao[], periodo: Periodo, ate?: DataISO): TotaisPeriodo {
  let receitasCentavos = 0;
  let despesasCentavos = 0;
  for (const t of ts) {
    if (t.tipo === 'transferencia' || !noPeriodo(t, periodo, ate)) continue;
    if (t.tipo === 'receita') receitasCentavos += t.valorCentavos;
    else despesasCentavos += t.valorCentavos;
  }
  return { receitasCentavos, despesasCentavos };
}

/** (receitas − despesas) ÷ receitas, em % inteiro (truncado). Sem receitas: `undefined`. */
export function taxaDeEconomia(t: TotaisPeriodo): number | undefined {
  if (t.receitasCentavos <= 0) return undefined;
  // `|| 0` evita o "-0" quando a diferença negativa é menor que 1%.
  return Math.trunc(((t.receitasCentavos - t.despesasCentavos) * 100) / t.receitasCentavos) || 0;
}

export interface FatiaCategoria {
  /** `undefined` = lançamentos sem categoria. */
  categoria?: Categoria;
  nome: string;
  totalCentavos: Centavos;
  /** % do total de despesas do período, para baixo. */
  percentual: number;
  /** Total ÷ maior total (0 a 1): comprimento da barra. */
  fracaoDoMaior: number;
}

/** Despesas do período por categoria, maior primeiro. Categorias arquivadas continuam aparecendo. */
export function gastosPorCategoriaNoPeriodo(categorias: Categoria[], ts: Transacao[], periodo: Periodo): FatiaCategoria[] {
  const porId = new Map(categorias.map((c) => [c.id, c]));
  const somas = new Map<number | undefined, Centavos>();
  let total = 0;
  for (const t of ts) {
    if (t.tipo !== 'despesa' || !noPeriodo(t, periodo)) continue;
    const chave = t.categoriaId !== undefined && porId.has(t.categoriaId) ? t.categoriaId : undefined;
    somas.set(chave, (somas.get(chave) ?? 0) + t.valorCentavos);
    total += t.valorCentavos;
  }
  const fatias = [...somas].map(([id, totalCentavos]) => {
    const categoria = id === undefined ? undefined : porId.get(id);
    return { categoria, nome: categoria?.nome ?? 'Sem categoria', totalCentavos };
  });
  fatias.sort((a, b) => b.totalCentavos - a.totalCentavos || (a.categoria?.ordem ?? Infinity) - (b.categoria?.ordem ?? Infinity));
  const maior = fatias[0]?.totalCentavos ?? 0;
  return fatias.map((f) => ({
    ...f,
    percentual: total > 0 ? Math.floor((f.totalCentavos * 100) / total) : 0,
    fracaoDoMaior: maior > 0 ? f.totalCentavos / maior : 0,
  }));
}

/** As `n` maiores despesas do período (valor, depois a mais recente). */
export function maioresDespesas(ts: Transacao[], periodo: Periodo, n = 5): Transacao[] {
  return ts
    .filter((t) => t.tipo === 'despesa' && noPeriodo(t, periodo))
    .sort((a, b) => b.valorCentavos - a.valorCentavos || dataDeCompetencia(b).localeCompare(dataDeCompetencia(a)) || b.id - a.id)
    .slice(0, n);
}

// ---------------------------------------------------------------------------------------------
// Comparação com o ciclo anterior

/** Destaque só quando a mudança é visível: pelo menos R$ 20 e 10% (ou categoria sem gasto antes). */
const MUDANCA_MINIMA_CENTAVOS = 2000;
const MAX_DESTAQUES = 3;

export interface DestaqueCategoria {
  nome: string;
  atualCentavos: Centavos;
  anteriorCentavos: Centavos;
  texto: string;
}

export interface Comparacao {
  /** Ciclo em andamento: compara só os primeiros `dias` de cada ciclo. */
  parcial: boolean;
  dias: number;
  totalAtualCentavos: Centavos;
  totalAnteriorCentavos: Centavos;
  /** Variação do total em % (arredondada); `undefined` se o anterior foi zero. */
  variacaoTotal?: number;
  destaques: DestaqueCategoria[];
}

function despesasPorCategoria(ts: Transacao[], periodo: Periodo, ate: DataISO): Map<number | undefined, Centavos> {
  const somas = new Map<number | undefined, Centavos>();
  for (const t of ts) {
    if (t.tipo !== 'despesa' || !noPeriodo(t, periodo, ate)) continue;
    somas.set(t.categoriaId, (somas.get(t.categoriaId) ?? 0) + t.valorCentavos);
  }
  return somas;
}

function textoDestaque(nome: string, atual: Centavos, anterior: Centavos, parcial: boolean): string {
  if (anterior === 0) return `Você gastou ${formatarBRL(atual)} em ${nome}`;
  if (atual === 0) return parcial ? `Ainda não gastou nada em ${nome}` : `Você não gastou nada em ${nome}`;
  const percentual = Math.round((Math.abs(atual - anterior) * 100) / anterior);
  return `Você gastou ${percentual}% ${atual > anterior ? 'a mais' : 'a menos'} em ${nome}`;
}

/**
 * Despesas do ciclo contra as do ciclo anterior, no total e por categoria. Com o ciclo em andamento,
 * compara os mesmos primeiros dias dos dois. `undefined` se o ciclo anterior foi o do começo do uso
 * (incompleto) ou se não houve despesas em nenhum dos dois.
 */
export function compararComAnterior(
  categorias: Categoria[],
  ts: Transacao[],
  ciclo: Periodo,
  anterior: Periodo,
  hoje: DataISO,
  primeiraData: DataISO | undefined,
): Comparacao | undefined {
  if (primeiraData === undefined || anterior.inicio < primeiraData) return undefined;
  const parcial = hoje >= ciclo.inicio && hoje <= ciclo.fim;
  const dias = diferencaEmDias(ciclo.inicio, parcial ? hoje : ciclo.fim) + 1;
  const corteAtual = parcial ? hoje : ciclo.fim;
  const corteAnterior = parcial ? menorData(somarDias(anterior.inicio, dias - 1), anterior.fim) : anterior.fim;

  const atuais = despesasPorCategoria(ts, ciclo, corteAtual);
  const anteriores = despesasPorCategoria(ts, anterior, corteAnterior);
  const soma = (m: Map<number | undefined, Centavos>) => [...m.values()].reduce((a, b) => a + b, 0);
  const totalAtualCentavos = soma(atuais);
  const totalAnteriorCentavos = soma(anteriores);
  if (totalAtualCentavos === 0 && totalAnteriorCentavos === 0) return undefined;

  const nomes = new Map(categorias.map((c) => [c.id, c.nome]));
  const destaques: (DestaqueCategoria & { diferenca: number })[] = [];
  for (const id of new Set([...atuais.keys(), ...anteriores.keys()])) {
    const atual = atuais.get(id) ?? 0;
    const antes = anteriores.get(id) ?? 0;
    const diferenca = Math.abs(atual - antes);
    const visivel =
      Math.max(atual, antes) >= MUDANCA_MINIMA_CENTAVOS &&
      diferenca >= MUDANCA_MINIMA_CENTAVOS &&
      (antes === 0 || diferenca * 10 >= antes);
    if (!visivel) continue;
    const nome = (id !== undefined ? nomes.get(id) : undefined) ?? 'Sem categoria';
    destaques.push({ nome, atualCentavos: atual, anteriorCentavos: antes, texto: textoDestaque(nome, atual, antes, parcial), diferenca });
  }
  destaques.sort((a, b) => b.diferenca - a.diferenca || a.nome.localeCompare(b.nome, 'pt-BR'));

  return {
    parcial,
    dias,
    totalAtualCentavos,
    totalAnteriorCentavos,
    variacaoTotal:
      totalAnteriorCentavos > 0 ? Math.round(((totalAtualCentavos - totalAnteriorCentavos) * 100) / totalAnteriorCentavos) : undefined,
    destaques: destaques.slice(0, MAX_DESTAQUES).map(({ diferenca: _diferenca, ...d }) => d),
  };
}

// ---------------------------------------------------------------------------------------------
// Histórico (entradas × saídas) e saldo ao longo do ciclo

export interface ResumoCiclo extends TotaisPeriodo {
  periodo: Periodo;
  /** "dez". */
  rotulo: string;
}

/**
 * Entradas e saídas dos últimos `max` ciclos, do mais antigo ao escolhido. Começa no ciclo que
 * contém o primeiro lançamento (antes dele não há dados).
 */
export function historicoDeCiclos(
  ts: Transacao[],
  ciclo: Periodo,
  primeiraData: DataISO | undefined,
  cicloDe: (data: DataISO) => Periodo,
  max = 12,
): ResumoCiclo[] {
  const ciclos: Periodo[] = [ciclo];
  if (primeiraData !== undefined) {
    let atual = ciclo;
    while (ciclos.length < max && atual.inicio > primeiraData) {
      atual = cicloDe(somarDias(atual.inicio, -1));
      ciclos.unshift(atual);
    }
  }
  return ciclos.map((periodo) => ({ periodo, rotulo: rotuloCicloCurto(periodo), ...totaisDoPeriodo(ts, periodo) }));
}

export interface PontoSaldo {
  data: DataISO;
  saldoCentavos: Centavos;
}

/** Quanto um lançamento pago muda o total das contas listadas (transferência entre elas: zero). */
function efeitoNoTotal(t: Transacao, contas: Set<number>): Centavos {
  if (!t.pago) return 0;
  const na = (id: number | undefined) => id !== undefined && contas.has(id);
  if (t.tipo === 'receita') return na(t.contaId) ? t.valorCentavos : 0;
  if (t.tipo === 'despesa') return na(t.contaId) ? -t.valorCentavos : 0;
  return (na(t.contaDestinoId) ? t.valorCentavos : 0) - (na(t.contaId) ? t.valorCentavos : 0);
}

/**
 * Dinheiro nas contas no fim de cada dia, do início do período até `ate` (ou o fim do período).
 * Mesma regra do saldo do Início: saldo inicial + o que já foi pago ou recebido, pela data.
 */
export function saldoPorDia(contas: Conta[], ts: Transacao[], periodo: Periodo, ate: DataISO): PontoSaldo[] {
  const ultimo = menorData(periodo.fim, ate);
  if (ultimo < periodo.inicio) return [];
  const ids = new Set(contas.map((c) => c.id));
  let saldo = contas.reduce((soma, c) => soma + c.saldoInicialCentavos, 0);
  const porDia = new Map<DataISO, Centavos>();
  for (const t of ts) {
    const efeito = efeitoNoTotal(t, ids);
    if (efeito === 0 || t.data > ultimo) continue;
    if (t.data < periodo.inicio) saldo += efeito;
    else porDia.set(t.data, (porDia.get(t.data) ?? 0) + efeito);
  }
  const pontos: PontoSaldo[] = [];
  for (let data = periodo.inicio; data <= ultimo; data = somarDias(data, 1)) {
    saldo += porDia.get(data) ?? 0;
    pontos.push({ data, saldoCentavos: saldo });
  }
  return pontos;
}
