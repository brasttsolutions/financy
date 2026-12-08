import type { Categoria, Centavos, DataISO, Transacao } from '../db/tipos';
import type { Periodo } from './ciclo';
import { somarDias } from './datas';
import { formatarBRL } from './dinheiro';
import { dataDeCompetencia } from './orcamento';

// Orçamento por categoria: limite do ciclo, alertas em 80% e 100%, médias para sugerir limites
// e a divisão 50/30/20. Funções puras.

export interface GastoCategoria {
  /** Pagas + pendentes com competência no período. */
  totalCentavos: Centavos;
  /** Parte que ainda está a pagar. */
  pendenteCentavos: Centavos;
}

function noPeriodo(t: Transacao, periodo: Periodo): boolean {
  const competencia = dataDeCompetencia(t);
  return t.tipo === 'despesa' && competencia >= periodo.inicio && competencia <= periodo.fim;
}

export function gastosPorCategoria(ts: Transacao[], periodo: Periodo): Map<number, GastoCategoria> {
  const gastos = new Map<number, GastoCategoria>();
  for (const t of ts) {
    if (t.categoriaId === undefined || !noPeriodo(t, periodo)) continue;
    const atual = gastos.get(t.categoriaId) ?? { totalCentavos: 0, pendenteCentavos: 0 };
    atual.totalCentavos += t.valorCentavos;
    if (!t.pago) atual.pendenteCentavos += t.valorCentavos;
    gastos.set(t.categoriaId, atual);
  }
  return gastos;
}

export type EstadoLimite = 'semLimite' | 'ok' | 'atencao' | 'estourado';

/** Atenção a partir de 80% do limite; estourado só quando passa de 100%. Limite 0 = sem limite. */
export function estadoDoLimite(gasto: Centavos, limite: Centavos | undefined): EstadoLimite {
  if (limite === undefined || limite <= 0) return 'semLimite';
  if (gasto > limite) return 'estourado';
  return gasto * 5 >= limite * 4 ? 'atencao' : 'ok';
}

export interface LinhaOrcamento {
  categoria: Categoria;
  gastoCentavos: Centavos;
  pendenteCentavos: Centavos;
  limiteCentavos?: Centavos;
  /** Gasto ÷ limite em %, arredondado para baixo. Sem limite: `undefined`. */
  percentual?: number;
  estado: EstadoLimite;
  /** Média dos ciclos anteriores (para sugerir um limite). */
  mediaCentavos?: Centavos;
}

export interface OrcamentoCategorias {
  comLimite: LinhaOrcamento[];
  semLimite: LinhaOrcamento[];
  gastoComLimiteCentavos: Centavos;
  totalLimitesCentavos: Centavos;
}

export function linhaDoOrcamento(categoria: Categoria, gasto: GastoCategoria | undefined, mediaCentavos?: Centavos): LinhaOrcamento {
  const gastoCentavos = gasto?.totalCentavos ?? 0;
  const limite = categoria.orcamentoMensalCentavos;
  const estado = estadoDoLimite(gastoCentavos, limite);
  return {
    categoria,
    gastoCentavos,
    pendenteCentavos: gasto?.pendenteCentavos ?? 0,
    limiteCentavos: estado === 'semLimite' ? undefined : limite,
    percentual: estado === 'semLimite' || !limite ? undefined : Math.floor((gastoCentavos * 100) / limite),
    estado,
    mediaCentavos,
  };
}

/** Linhas da tela de orçamento: só categorias de despesa ativas. */
export function montarOrcamento(
  categorias: Categoria[],
  ts: Transacao[],
  ciclo: Periodo,
  medias: Map<number, Centavos> = new Map(),
): OrcamentoCategorias {
  const gastos = gastosPorCategoria(ts, ciclo);
  const linhas = categorias
    .filter((c) => c.tipo === 'despesa' && !c.arquivada)
    .map((c) => linhaDoOrcamento(c, gastos.get(c.id), medias.get(c.id)));
  const comLimite = linhas
    .filter((l) => l.estado !== 'semLimite')
    .sort((a, b) => (b.percentual ?? 0) - (a.percentual ?? 0) || a.categoria.ordem - b.categoria.ordem);
  const semLimite = linhas
    .filter((l) => l.estado === 'semLimite')
    .sort((a, b) => b.gastoCentavos - a.gastoCentavos || a.categoria.ordem - b.categoria.ordem);
  return {
    comLimite,
    semLimite,
    gastoComLimiteCentavos: comLimite.reduce((s, l) => s + l.gastoCentavos, 0),
    totalLimitesCentavos: comLimite.reduce((s, l) => s + (l.limiteCentavos ?? 0), 0),
  };
}

/** Frase do alerta da categoria; `undefined` abaixo de 80% ou sem limite. */
export function textoAlerta(linha: LinhaOrcamento): string | undefined {
  const { categoria, gastoCentavos, limiteCentavos = 0 } = linha;
  if (linha.estado === 'estourado') return `${categoria.nome} passou do limite em ${formatarBRL(gastoCentavos - limiteCentavos)}`;
  if (linha.estado !== 'atencao') return undefined;
  if (gastoCentavos >= limiteCentavos) return `${categoria.nome} chegou ao limite do ciclo`;
  return `${categoria.nome} já usou ${linha.percentual ?? 0}% do limite`;
}

/** Situação curta de uma categoria com limite: "restam R$ 20,00" · "85% do limite" · "passou R$ 5,00". */
export function textoSituacaoLimite(l: LinhaOrcamento): string {
  const limite = l.limiteCentavos ?? 0;
  if (l.estado === 'estourado') return `passou ${formatarBRL(l.gastoCentavos - limite)}`;
  if (l.estado === 'atencao') return `${l.percentual ?? 0}% do limite`;
  return `restam ${formatarBRL(limite - l.gastoCentavos)}`;
}

/**
 * Ciclos completos antes do atual (até `max`), só os que começaram em ou depois do primeiro lançamento:
 * o ciclo em que o uso do app começou fica de fora, porque está incompleto.
 */
export function ciclosParaMedia(
  ciclo: Periodo,
  primeiraData: DataISO | undefined,
  cicloDe: (data: DataISO) => Periodo,
  max = 3,
): Periodo[] {
  const ciclos: Periodo[] = [];
  if (primeiraData === undefined) return ciclos;
  let anterior = cicloDe(somarDias(ciclo.inicio, -1));
  while (ciclos.length < max && anterior.inicio >= primeiraData) {
    ciclos.push(anterior);
    anterior = cicloDe(somarDias(anterior.inicio, -1));
  }
  return ciclos;
}

/** Gasto médio por ciclo em cada categoria (ciclo sem gasto conta como zero), arredondado para baixo. */
export function mediasPorCategoria(ts: Transacao[], ciclos: Periodo[]): Map<number, Centavos> {
  const medias = new Map<number, Centavos>();
  if (ciclos.length === 0) return medias;
  const somas = new Map<number, Centavos>();
  for (const ciclo of ciclos) {
    for (const [id, gasto] of gastosPorCategoria(ts, ciclo)) somas.set(id, (somas.get(id) ?? 0) + gasto.totalCentavos);
  }
  for (const [id, soma] of somas) medias.set(id, Math.floor(soma / ciclos.length));
  return medias;
}

/** Limite sugerido: a média arredondada para o múltiplo de R$ 10 acima. */
export function sugestaoDeLimite(mediaCentavos: Centavos): Centavos {
  return Math.ceil(mediaCentavos / 1000) * 1000;
}

export interface Divisao503020 {
  rendaCentavos: Centavos;
  essenciaisCentavos: Centavos;
  desejosCentavos: Centavos;
  guardarCentavos: Centavos;
  livreCentavos: Centavos;
  /** Em % da renda, arredondados para baixo; 0 sem renda. */
  percentuais: { essenciais: number; desejos: number; guardar: number; livre: number };
}

/**
 * Regra 50/30/20: até 50% da renda no essencial, até 30% em desejos, pelo menos 20% guardado.
 * Essenciais = categorias marcadas como essenciais; desejos = o resto (sem categoria incluído);
 * guardar = o que o app reserva no ciclo (meta de economia ou metas protegidas).
 */
export function divisao503020(
  categorias: Categoria[],
  ts: Transacao[],
  ciclo: Periodo,
  rendaCentavos: Centavos,
  guardarCentavos: Centavos,
): Divisao503020 {
  const essencial = new Set(categorias.filter((c) => c.essencial).map((c) => c.id));
  let essenciaisCentavos = 0;
  let desejosCentavos = 0;
  for (const t of ts) {
    if (!noPeriodo(t, ciclo)) continue;
    if (t.categoriaId !== undefined && essencial.has(t.categoriaId)) essenciaisCentavos += t.valorCentavos;
    else desejosCentavos += t.valorCentavos;
  }
  const livreCentavos = rendaCentavos - essenciaisCentavos - desejosCentavos - guardarCentavos;
  const pct = (v: Centavos) => (rendaCentavos > 0 ? Math.floor((v * 100) / rendaCentavos) : 0);
  return {
    rendaCentavos,
    essenciaisCentavos,
    desejosCentavos,
    guardarCentavos,
    livreCentavos,
    percentuais: { essenciais: pct(essenciaisCentavos), desejos: pct(desejosCentavos), guardar: pct(guardarCentavos), livre: pct(livreCentavos) },
  };
}
