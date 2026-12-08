import type { DataISO, Recorrencia, Transacao } from '../db/tipos';
import type { Periodo } from './ciclo';
import { criarData, diaDaSemana, maiorData, menorData, partesData, somarDias, somarMeses, ultimoDiaDoMes } from './datas';
import { enesimoDiaUtil, type Calendario } from './diasUteis';

// Regras de recorrência (salário, aluguel, assinaturas). Funções puras.

export type RegraRecorrencia = Pick<Recorrencia, 'frequencia' | 'diaDoMes' | 'diaUtil' | 'diaDaSemana' | 'mes' | 'inicio' | 'fim'>;

/** Gera também o que vence logo depois do fim do ciclo (o Início mostra 7 dias à frente). */
export const ANTECEDENCIA_DIAS = 7;

const NOMES_SEMANA = ['domingo', 'segunda', 'terça', 'quarta', 'quinta', 'sexta', 'sábado'];
const NOMES_MES = [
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

/** Dia `dia` do mês, ou o último dia se o mês for mais curto (31 → 30, 28 ou 29). */
function diaNoMes(ano: number, mes: number, dia: number): DataISO {
  return criarData(ano, mes, Math.min(dia, ultimoDiaDoMes(ano, mes)));
}

/** Datas das ocorrências entre `de` e `ate` (inclusive), dentro do início e do fim da recorrência. */
export function datasDaRecorrencia(r: RegraRecorrencia, de: DataISO, ate: DataISO, cal: Calendario): DataISO[] {
  const inicio = maiorData(de, r.inicio);
  const fim = r.fim !== undefined ? menorData(ate, r.fim) : ate;
  if (inicio > fim) return [];
  const datas: DataISO[] = [];

  switch (r.frequencia) {
    case 'semanal': {
      if (r.diaDaSemana === undefined) return [];
      for (let d = somarDias(inicio, (r.diaDaSemana - diaDaSemana(inicio) + 7) % 7); d <= fim; d = somarDias(d, 7)) datas.push(d);
      break;
    }
    case 'mensal': {
      const primeiro = partesData(inicio);
      const ultimo = partesData(fim);
      for (let m = { ano: primeiro.ano, mes: primeiro.mes }; m.ano * 12 + m.mes <= ultimo.ano * 12 + ultimo.mes; m = somarMeses(m.ano, m.mes, 1)) {
        const d =
          r.diaUtil !== undefined
            ? enesimoDiaUtil(m.ano, m.mes, r.diaUtil, cal)
            : r.diaDoMes !== undefined
              ? diaNoMes(m.ano, m.mes, r.diaDoMes)
              : undefined;
        if (d !== undefined && d >= inicio && d <= fim) datas.push(d);
      }
      break;
    }
    case 'anual': {
      if (r.mes === undefined || r.diaDoMes === undefined) return [];
      for (let ano = partesData(inicio).ano; ano <= partesData(fim).ano; ano++) {
        const d = diaNoMes(ano, r.mes, r.diaDoMes);
        if (d >= inicio && d <= fim) datas.push(d);
      }
      break;
    }
  }
  return datas;
}

/** "Todo dia 10", "5º dia útil do mês", "Toda segunda", "Todo ano em 15 de março". */
export function descreverRegra(r: RegraRecorrencia): string {
  switch (r.frequencia) {
    case 'mensal':
      return r.diaUtil !== undefined ? `${r.diaUtil}º dia útil do mês` : `Todo dia ${r.diaDoMes ?? 1}`;
    case 'semanal': {
      const dia = r.diaDaSemana ?? 0;
      return `${dia === 0 || dia === 6 ? 'Todo' : 'Toda'} ${NOMES_SEMANA[dia]}`;
    }
    case 'anual':
      return `Todo ano em ${r.diaDoMes ?? 1} de ${NOMES_MES[(r.mes ?? 1) - 1]}`;
  }
}

/**
 * Período a gerar agora: do que ainda não foi gerado (nunca antes do ciclo atual) até o fim do ciclo
 * ou hoje + 7 dias, o que vier depois. `null` se não houver nada a gerar.
 */
export function janelaDeGeracao(
  r: Pick<Recorrencia, 'inicio' | 'fim' | 'geradoAte'>,
  ciclo: Periodo,
  hoje: DataISO,
): Periodo | null {
  let inicio = maiorData(r.inicio, ciclo.inicio);
  if (r.geradoAte !== undefined) inicio = maiorData(inicio, somarDias(r.geradoAte, 1));
  let fim = maiorData(ciclo.fim, somarDias(hoje, ANTECEDENCIA_DIAS));
  if (r.fim !== undefined) fim = menorData(fim, r.fim);
  return inicio <= fim ? { inicio, fim } : null;
}

/** Lançamento pendente de uma ocorrência. Despesa gerada é conta fixa (já reservada no ciclo). */
export function lancamentoDaRecorrencia(r: Recorrencia, data: DataISO, agora: number): Omit<Transacao, 'id'> {
  return {
    tipo: r.tipo,
    valorCentavos: r.valorCentavos,
    data,
    vencimento: data,
    descricao: r.descricao,
    categoriaId: r.categoriaId,
    contaId: r.contaId,
    formaPagamento: r.formaPagamento,
    pago: false,
    fixa: r.tipo === 'despesa',
    recorrenciaId: r.id,
    tags: [],
    criadoEm: agora,
    atualizadoEm: agora,
  };
}
