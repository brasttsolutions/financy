import type { Centavos, Config, DataISO, MetaEconomia, Transacao, VigenciaCentavos } from '../db/tipos';
import type { Periodo } from './ciclo';
import { diferencaEmDias, inicioDaSemana, maiorData, menorData, somarDias } from './datas';

// Motor do "Posso gastar". Funções puras: recebem tudo por argumento (inclusive "hoje")
// e trabalham só com centavos inteiros. Toda divisão arredonda para baixo.

export type LancamentoOrcamento = Pick<
  Transacao,
  'tipo' | 'valorCentavos' | 'data' | 'vencimento' | 'fixa' | 'recorrenciaId' | 'parcelaAtual'
>;

export type Semaforo = 'verde' | 'amarelo' | 'laranja' | 'vermelho';

export interface EntradaOrcamento {
  hoje: DataISO;
  ciclo: Periodo;
  /** 0 = domingo … 6 = sábado. */
  inicioSemana: number;
  /** Pode incluir lançamentos de fora do ciclo; eles são ignorados. */
  lancamentos: LancamentoOrcamento[];
  /** Renda prevista que ainda não virou lançamento no ciclo (ex.: salário ainda não gerado). */
  receitaPrevistaExtraCentavos: Centavos;
  metaEconomia: MetaEconomia;
  /** Reserva das metas protegidas no ciclo (o maior entre o plano e o que foi guardado). */
  aportesMetasProtegidasCentavos: Centavos;
  /** Tirado de metas protegidas no ciclo: volta a ser dinheiro livre (não é receita). */
  retiradasMetasProtegidasCentavos: Centavos;
  reservaSegurancaCentavos: Centavos;
  /** Estouro do ciclo anterior, descontado deste (≥ 0). */
  estouroCicloAnteriorCentavos: Centavos;
}

export interface ResultadoOrcamento {
  ciclo: Periodo & { dias: number; diasRestantes: number };
  receitasCentavos: Centavos;
  despesasFixasCentavos: Centavos;
  economiaCentavos: Centavos;
  disponivelCentavos: Centavos;
  hoje: {
    limiteCentavos: Centavos;
    gastoCentavos: Centavos;
    podeGastarCentavos: Centavos;
    limiteIdealCentavos: Centavos;
    /** Limite de amanhã se nada mais for gasto hoje. `null` no último dia do ciclo. */
    limiteAmanhaCentavos: Centavos | null;
    semaforo: Semaforo;
  };
  semana: {
    inicio: DataISO;
    fim: DataISO;
    diasRestantes: number;
    gastoCentavos: Centavos;
    limiteCentavos: Centavos;
    podeGastarCentavos: Centavos;
  };
  mes: {
    gastoCentavos: Centavos;
    limiteCentavos: Centavos;
    podeGastarCentavos: Centavos;
    estouroCentavos: Centavos;
  };
}

/** Fixas já foram reservadas no mensal e não consomem o limite do dia. */
export function ehDespesaFixa(l: LancamentoOrcamento): boolean {
  return l.fixa || l.recorrenciaId !== undefined || (l.parcelaAtual ?? 1) > 1;
}

/** Contas com vencimento contam no ciclo do vencimento, mesmo se pagas em outra data. */
export function dataDeCompetencia(l: LancamentoOrcamento): DataISO {
  return l.vencimento ?? l.data;
}

export function resolverMetaEconomia(meta: MetaEconomia, receitasCentavos: Centavos): Centavos {
  return meta.tipo === 'valor' ? meta.centavos : Math.floor((receitasCentavos * meta.percentual) / 100);
}

const SEM_META_ECONOMIA: MetaEconomia = { tipo: 'valor', centavos: 0 };

/**
 * Meta de economia que vale no ciclo: a última definida até o fim dele. Assim, definir ou mudar a
 * meta hoje vale para o ciclo atual em diante e não cria estouro em ciclos que já passaram.
 */
export function metaEconomiaDoCiclo(config: Pick<Config, 'metaEconomia' | 'metaEconomiaHistorico'>, ciclo: Periodo): MetaEconomia {
  const historico = config.metaEconomiaHistorico;
  if (historico === undefined || historico.length === 0) return config.metaEconomia;
  let vale = SEM_META_ECONOMIA;
  for (const v of historico) if (v.desde <= ciclo.fim) vale = v.meta;
  return vale;
}

/**
 * Valor em centavos que vale no ciclo, pela mesma regra da meta de economia: a última vigência
 * definida até o fim do ciclo; antes da primeira, zero; sem histórico, o valor atual.
 */
export function centavosDoCiclo(historico: readonly VigenciaCentavos[] | undefined, atual: Centavos, ciclo: Periodo): Centavos {
  if (historico === undefined || historico.length === 0) return atual;
  let vale = 0;
  for (const v of historico) if (v.desde <= ciclo.fim) vale = v.centavos;
  return vale;
}

/**
 * Verde: sobra mais de 50% do limite do dia. Amarelo: de 20% a 50%.
 * Laranja: abaixo de 20%. Vermelho: estourado ou sem limite.
 */
export function classificarSemaforo(podeGastar: Centavos, limite: Centavos): Semaforo {
  if (limite <= 0 || podeGastar < 0) return 'vermelho';
  if (podeGastar * 2 > limite) return 'verde';
  if (podeGastar * 5 >= limite) return 'amarelo';
  return 'laranja';
}

function somar(lancamentos: LancamentoOrcamento[]): Centavos {
  return lancamentos.reduce((total, l) => total + l.valorCentavos, 0);
}

export function calcularOrcamento(e: EntradaOrcamento): ResultadoOrcamento {
  const { hoje, ciclo } = e;
  if (hoje < ciclo.inicio || hoje > ciclo.fim) {
    throw new Error(`Hoje (${hoje}) está fora do ciclo ${ciclo.inicio} a ${ciclo.fim}`);
  }

  const doCiclo = e.lancamentos.filter((l) => {
    const competencia = dataDeCompetencia(l);
    return competencia >= ciclo.inicio && competencia <= ciclo.fim;
  });
  const despesas = doCiclo.filter((l) => l.tipo === 'despesa');
  const variaveis = despesas.filter((l) => !ehDespesaFixa(l));

  // Mensal
  const receitasCentavos = somar(doCiclo.filter((l) => l.tipo === 'receita')) + e.receitaPrevistaExtraCentavos;
  const despesasFixasCentavos = somar(despesas.filter(ehDespesaFixa));
  const economiaCentavos = Math.max(resolverMetaEconomia(e.metaEconomia, receitasCentavos), e.aportesMetasProtegidasCentavos);
  const disponivelCentavos =
    receitasCentavos +
    e.retiradasMetasProtegidasCentavos -
    despesasFixasCentavos -
    economiaCentavos -
    e.reservaSegurancaCentavos -
    e.estouroCicloAnteriorCentavos;
  const gastoVariavelCentavos = somar(variaveis);
  const restanteCentavos = disponivelCentavos - gastoVariavelCentavos;

  // Diário (com sobra acumulada)
  const dias = diferencaEmDias(ciclo.inicio, ciclo.fim) + 1;
  const diasRestantes = diferencaEmDias(hoje, ciclo.fim) + 1;
  const gastoHoje = somar(variaveis.filter((l) => dataDeCompetencia(l) === hoje));
  const limiteHoje = Math.floor((restanteCentavos + gastoHoje) / diasRestantes);
  const podeGastarHoje = limiteHoje - gastoHoje;
  const limiteAmanha = diasRestantes > 1 ? Math.max(0, Math.floor(restanteCentavos / (diasRestantes - 1))) : null;

  // Semanal (cortada no início e no fim do ciclo)
  const inicioSemanaCalendario = inicioDaSemana(hoje, e.inicioSemana);
  const inicioSemana = maiorData(inicioSemanaCalendario, ciclo.inicio);
  const fimSemana = menorData(somarDias(inicioSemanaCalendario, 6), ciclo.fim);
  const diasRestantesSemana = diferencaEmDias(hoje, fimSemana) + 1;
  const podeGastarSemana = limiteHoje * diasRestantesSemana - gastoHoje;
  const gastoSemana = somar(
    variaveis.filter((l) => {
      const competencia = dataDeCompetencia(l);
      return competencia >= inicioSemana && competencia <= hoje;
    }),
  );

  return {
    ciclo: { inicio: ciclo.inicio, fim: ciclo.fim, dias, diasRestantes },
    receitasCentavos,
    despesasFixasCentavos,
    economiaCentavos,
    disponivelCentavos,
    hoje: {
      limiteCentavos: limiteHoje,
      gastoCentavos: gastoHoje,
      podeGastarCentavos: podeGastarHoje,
      limiteIdealCentavos: Math.floor(disponivelCentavos / dias),
      limiteAmanhaCentavos: limiteAmanha,
      semaforo: classificarSemaforo(podeGastarHoje, limiteHoje),
    },
    semana: {
      inicio: inicioSemana,
      fim: fimSemana,
      diasRestantes: diasRestantesSemana,
      gastoCentavos: gastoSemana,
      limiteCentavos: gastoSemana + podeGastarSemana,
      podeGastarCentavos: podeGastarSemana,
    },
    mes: {
      gastoCentavos: gastoVariavelCentavos,
      limiteCentavos: disponivelCentavos,
      podeGastarCentavos: restanteCentavos,
      estouroCentavos: Math.max(0, -restanteCentavos),
    },
  };
}

/** Quanto do estouro deste ciclo será descontado do próximo (sobra não passa adiante). */
export function estouroParaProximoCiclo(resultado: ResultadoOrcamento): Centavos {
  return resultado.mes.estouroCentavos;
}
