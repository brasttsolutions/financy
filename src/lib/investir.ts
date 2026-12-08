import type { Categoria, Centavos, DataISO, Meta, Recorrencia, Transacao } from '../db/tipos';
import type { Periodo } from './ciclo';
import { diferencaEmDias, formatarDataBR, hojeISO, partesData } from './datas';
import { gastosPorCategoria } from './orcamentoCategorias';
import { totaisDoPeriodo } from './relatorios';

// Tela Investir: contas feitas com os dados do próprio usuário. Funções puras.

/** A reserva de emergência ideal cobre 6 meses de gastos essenciais. */
export const MESES_DE_RESERVA = 6;

export interface GastoEssencial {
  mediaCentavos: Centavos;
  /** `ciclos`: média dos ciclos completos; `contasFixas`: contas fixas essenciais ativas (usuário novo). */
  origem: 'ciclos' | 'contasFixas';
  ciclos: number;
}

function mensal(r: Recorrencia): Centavos {
  if (r.frequencia === 'semanal') return Math.ceil((r.valorCentavos * 52) / 12);
  if (r.frequencia === 'anual') return Math.ceil(r.valorCentavos / 12);
  return r.valorCentavos;
}

/**
 * Gasto médio por ciclo nas categorias essenciais (pago + pendente por competência), nos ciclos
 * completos recebidos; ciclo sem gasto conta zero. Sem ciclos (ou sem gasto essencial neles), as
 * contas fixas essenciais ativas, por mês. Sem nada disso, `undefined`.
 */
export function gastoEssencialMedio(
  categorias: Categoria[],
  ts: Transacao[],
  ciclos: Periodo[],
  recorrencias: Recorrencia[],
  hoje: DataISO,
): GastoEssencial | undefined {
  const essencial = new Set(categorias.filter((c) => c.essencial).map((c) => c.id));
  if (ciclos.length > 0) {
    let soma = 0;
    for (const ciclo of ciclos) {
      for (const [id, gasto] of gastosPorCategoria(ts, ciclo)) if (essencial.has(id)) soma += gasto.totalCentavos;
    }
    const mediaCentavos = Math.floor(soma / ciclos.length);
    if (mediaCentavos > 0) return { mediaCentavos, origem: 'ciclos', ciclos: ciclos.length };
  }
  const fixas = recorrencias.filter(
    (r) => r.ativa && r.tipo === 'despesa' && essencial.has(r.categoriaId) && (r.fim === undefined || r.fim >= hoje),
  );
  const mediaCentavos = fixas.reduce((soma, r) => soma + mensal(r), 0);
  return mediaCentavos > 0 ? { mediaCentavos, origem: 'contasFixas', ciclos: 0 } : undefined;
}

/** 6 × o gasto essencial, arredondado para os R$ 100 de cima. */
export function reservaIdeal(mediaCentavos: Centavos): Centavos {
  return Math.ceil((MESES_DE_RESERVA * mediaCentavos) / 10000) * 10000;
}

/** Média de receitas − despesas nos ciclos completos, para baixo. Sem ciclos: `undefined`. */
export function sobraMedia(ts: Transacao[], ciclos: Periodo[]): Centavos | undefined {
  if (ciclos.length === 0) return undefined;
  let soma = 0;
  for (const ciclo of ciclos) {
    const { receitasCentavos, despesasCentavos } = totaisDoPeriodo(ts, ciclo);
    soma += receitasCentavos - despesasCentavos;
  }
  return Math.floor(soma / ciclos.length);
}

export interface GuardaPorMes {
  centavos: Centavos;
  /** `meta`: plano da meta de reserva; `metaEconomia`: meta de economia do ciclo; `sobra`: o que sobrou em média. */
  origem: 'meta' | 'metaEconomia' | 'sobra';
}

/** Quanto o usuário guarda por mês: o plano da meta de reserva, a meta de economia ou a sobra média (o primeiro > 0). */
export function guardaPorMes(o: {
  planoMetaCentavos?: Centavos;
  metaEconomiaCentavos: Centavos;
  sobraMediaCentavos?: Centavos;
}): GuardaPorMes | undefined {
  if ((o.planoMetaCentavos ?? 0) > 0) return { centavos: o.planoMetaCentavos ?? 0, origem: 'meta' };
  if (o.metaEconomiaCentavos > 0) return { centavos: o.metaEconomiaCentavos, origem: 'metaEconomia' };
  if ((o.sobraMediaCentavos ?? 0) > 0) return { centavos: o.sobraMediaCentavos ?? 0, origem: 'sobra' };
  return undefined;
}

export type ProximoPasso =
  | { estado: 'semDados' }
  | {
      estado: 'criarReserva' | 'guardando';
      idealCentavos: Centavos;
      guardadoCentavos: Centavos;
      faltaCentavos: Centavos;
      essencial?: GastoEssencial;
      guarda?: GuardaPorMes;
      /** Sem rendimento (conta conservadora); só com `guarda`. */
      meses?: number;
    }
  | { estado: 'completa'; idealCentavos: Centavos; guardadoCentavos: Centavos; essencial?: GastoEssencial };

/**
 * Reserva ideal = 6 × gasto essencial (sem dados de gasto, o alvo da meta de reserva).
 * O que a meta de reserva já guardou abate; o prazo é falta ÷ quanto guarda por mês, para cima.
 */
export function proximoPasso(
  essencial: GastoEssencial | undefined,
  metaReserva: Pick<Meta, 'valorAlvoCentavos' | 'valorGuardadoCentavos'> | undefined,
  guarda: GuardaPorMes | undefined,
): ProximoPasso {
  const idealCentavos = essencial ? reservaIdeal(essencial.mediaCentavos) : (metaReserva?.valorAlvoCentavos ?? 0);
  if (idealCentavos <= 0) return { estado: 'semDados' };
  const guardadoCentavos = metaReserva?.valorGuardadoCentavos ?? 0;
  const comEssencial = essencial ? { essencial } : {};
  if (guardadoCentavos >= idealCentavos) return { estado: 'completa', idealCentavos, guardadoCentavos, ...comEssencial };
  const faltaCentavos = idealCentavos - guardadoCentavos;
  return {
    estado: metaReserva ? 'guardando' : 'criarReserva',
    idealCentavos,
    guardadoCentavos,
    faltaCentavos,
    ...comEssencial,
    ...(guarda && guarda.centavos > 0 && { guarda, meses: Math.ceil(faltaCentavos / guarda.centavos) }),
  };
}

/** "1 mês", "11 meses", "1 ano", "1 ano e 2 meses", "3 anos e 4 meses". */
export function textoMeses(meses: number): string {
  const anos = Math.floor(meses / 12);
  const resto = meses % 12;
  const textoResto = resto === 1 ? '1 mês' : `${resto} meses`;
  if (anos === 0) return textoResto;
  const textoAnos = anos === 1 ? '1 ano' : `${anos} anos`;
  return resto === 0 ? textoAnos : `${textoAnos} e ${textoResto}`;
}

const formatadorPercentual = new Intl.NumberFormat('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 });

/** Centésimos de ponto percentual → "13,75%" (negativo com "−"). */
export function textoTaxa(centesimos: number): string {
  return `${centesimos < 0 ? '−' : ''}${formatadorPercentual.format(Math.abs(centesimos) / 100)}%`;
}

/** Variação com sinal: "+0,77%", "−3,66%", "0,00%". */
export function textoVariacao(centesimos: number): string {
  return centesimos > 0 ? `+${textoTaxa(centesimos)}` : textoTaxa(centesimos);
}

const formatadorHora = new Intl.DateTimeFormat('pt-BR', { hour: '2-digit', minute: '2-digit', hourCycle: 'h23', timeZone: 'America/Sao_Paulo' });
const formatadorMes = new Intl.DateTimeFormat('pt-BR', { month: 'long', timeZone: 'UTC' });

/** Quando um valor foi buscado: "hoje às 14:32", "ontem às 23:59", "04/12 às 19:07" (com o ano, se for outro). */
export function textoQuando(ms: number, agoraMs: number): string {
  const dia = hojeISO(new Date(ms));
  const hoje = hojeISO(new Date(agoraMs));
  const hora = formatadorHora.format(new Date(ms));
  const diferenca = diferencaEmDias(dia, hoje);
  if (diferenca === 0) return `hoje às ${hora}`;
  if (diferenca === 1) return `ontem às ${hora}`;
  const data = formatarDataBR(dia);
  return `${partesData(dia).ano === partesData(hoje).ano ? data.slice(0, 5) : data} às ${hora}`;
}

/** Mês de referência do IPCA: "outubro" (ou "dezembro de 2026", se for de outro ano). */
export function textoMesReferencia(referencia: DataISO, hoje: DataISO): string {
  const { ano, mes } = partesData(referencia);
  const nome = formatadorMes.format(new Date(Date.UTC(ano, mes - 1, 1)));
  return ano === partesData(hoje).ano ? nome : `${nome} de ${ano}`;
}

/** IR regressivo da renda fixa pelo tempo aplicado. */
export function aliquotaIR(dias: number): number {
  if (dias <= 180) return 0.225;
  if (dias <= 360) return 0.2;
  if (dias <= 720) return 0.175;
  return 0.15;
}

export interface Simulacao {
  aportadoCentavos: Centavos;
  brutoCentavos: Centavos;
  rendimentoCentavos: Centavos;
  impostoCentavos: Centavos;
  liquidoCentavos: Centavos;
}

/**
 * Aporte no começo de cada mês, rendendo 100% do CDI (taxa mensal = (1 + CDI)^(1/12) − 1).
 * O IR de cada aporte segue o tempo em que ele ficou aplicado (30 dias por mês).
 */
export function simularAportes(aporteCentavos: Centavos, meses: number, cdiCentesimos: number): Simulacao {
  const taxaMensal = (1 + cdiCentesimos / 10000) ** (1 / 12) - 1;
  let bruto = 0;
  let imposto = 0;
  for (let aplicado = 1; aplicado <= meses; aplicado++) {
    const valor = aporteCentavos * (1 + taxaMensal) ** aplicado;
    bruto += valor;
    imposto += (valor - aporteCentavos) * aliquotaIR(aplicado * 30);
  }
  const aportadoCentavos = aporteCentavos * meses;
  const brutoCentavos = Math.round(bruto);
  const impostoCentavos = Math.round(imposto);
  return {
    aportadoCentavos,
    brutoCentavos,
    rendimentoCentavos: brutoCentavos - aportadoCentavos,
    impostoCentavos,
    liquidoCentavos: brutoCentavos - impostoCentavos,
  };
}
