import type { DataISO, RegraCiclo } from '../db/tipos';
import { criarData, diferencaEmDias, partesData, somarDias, somarMeses, ultimoDiaDoMes } from './datas';
import { criarCalendario, enesimoDiaUtil, type FeriadoLocal } from './diasUteis';

export interface Periodo {
  inicio: DataISO;
  fim: DataISO;
}

export interface OpcoesCiclo {
  feriadosLocais?: FeriadoLocal[];
  /** Datas em que o salário foi de fato recebido (pode ser antes do previsto). */
  recebimentosSalario?: DataISO[];
}

/** Início do ciclo do mês pela regra, sem considerar recebimentos antecipados. `mes` de 1 a 12. */
export function inicioCicloPrevisto(ano: number, mes: number, regra: RegraCiclo, feriadosLocais: FeriadoLocal[] = []): DataISO {
  switch (regra.tipo) {
    case 'calendario':
      return criarData(ano, mes, 1);
    case 'diaFixo':
      return criarData(ano, mes, Math.min(regra.dia, ultimoDiaDoMes(ano, mes)));
    case 'diaUtil': {
      const calendario = criarCalendario('salario', { sabadoUtil: regra.sabadoConta, feriadosLocais });
      return enesimoDiaUtil(ano, mes, regra.n, calendario);
    }
  }
}

/**
 * Início efetivo do ciclo do mês. Na regra de dia útil, um salário recebido até
 * `antecipacaoMaxDias` antes do previsto antecipa o início para o dia do recebimento.
 */
export function inicioCiclo(ano: number, mes: number, regra: RegraCiclo, opcoes: OpcoesCiclo = {}): DataISO {
  const previsto = inicioCicloPrevisto(ano, mes, regra, opcoes.feriadosLocais);
  if (regra.tipo !== 'diaUtil') return previsto;

  const janelaInicio = somarDias(previsto, -regra.antecipacaoMaxDias);
  const antecipados = (opcoes.recebimentosSalario ?? []).filter((d) => d >= janelaInicio && d < previsto).sort();
  return antecipados[0] ?? previsto;
}

/** Ciclo financeiro que contém `data`: do início do ciclo até a véspera do próximo. */
export function cicloDe(data: DataISO, regra: RegraCiclo, opcoes: OpcoesCiclo = {}): Periodo & { dias: number } {
  const { ano, mes } = partesData(data);
  const inicioDoMes = inicioCiclo(ano, mes, regra, opcoes);

  // `referencia` = mês (ano/mes) cujo ciclo contém `data`.
  let referencia = data >= inicioDoMes ? { ano, mes } : somarMeses(ano, mes, -1);
  let inicio = data >= inicioDoMes ? inicioDoMes : inicioCiclo(referencia.ano, referencia.mes, regra, opcoes);
  let seguinte = somarMeses(referencia.ano, referencia.mes, 1);
  let proximoInicio = inicioCiclo(seguinte.ano, seguinte.mes, regra, opcoes);

  // Salário do mês seguinte recebido antes da virada (ex.: em 31/12): `data` já está no ciclo novo.
  if (data >= proximoInicio) {
    referencia = seguinte;
    inicio = proximoInicio;
    seguinte = somarMeses(referencia.ano, referencia.mes, 1);
    proximoInicio = inicioCiclo(seguinte.ano, seguinte.mes, regra, opcoes);
  }

  const fim = somarDias(proximoInicio, -1);
  return { inicio, fim, dias: diferencaEmDias(inicio, fim) + 1 };
}
