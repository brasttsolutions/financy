import type { Centavos, DataISO, Meta } from '../db/tipos';
import type { Periodo } from './ciclo';
import { criarData, formatarDataBR, partesData, somarDias, somarMeses, ultimoDiaDoMes } from './datas';
import { formatarBRL } from './dinheiro';

// Metas (caixinhas): quanto guardar por ciclo e o efeito das protegidas no "pode gastar". Funções puras.

/** Quanto havia guardado no começo do dia `data` (o total menos o que entrou e saiu a partir dele). */
export function guardadoEm(meta: Pick<Meta, 'valorGuardadoCentavos' | 'movimentos'>, data: DataISO): Centavos {
  const depois = meta.movimentos.reduce((soma, m) => (m.data >= data ? soma + m.valorCentavos : soma), 0);
  return Math.max(0, meta.valorGuardadoCentavos - depois);
}

/** Mesma data `meses` depois, com o dia cortado no fim do mês (31/01 + 1 mês = 28 ou 29/02). */
function mesmoDiaDepois(data: DataISO, meses: number): DataISO {
  const { ano, mes, dia } = partesData(data);
  const alvo = somarMeses(ano, mes, meses);
  return criarData(alvo.ano, alvo.mes, Math.min(dia, ultimoDiaDoMes(alvo.ano, alvo.mes)));
}

/**
 * Quantos ciclos ainda começam até o prazo, contando o atual. Os próximos inícios são estimados
 * como o dia seguinte ao fim deste ciclo, mês a mês (o 5º dia útil varia poucos dias).
 */
export function ciclosAtePrazo(ciclo: Periodo, prazo: DataISO): number {
  if (prazo < ciclo.inicio) return 0;
  const proximoInicio = somarDias(ciclo.fim, 1);
  let ciclos = 1;
  while (mesmoDiaDepois(proximoInicio, ciclos - 1) <= prazo) ciclos++;
  return ciclos;
}

/** Quanto a meta pede neste ciclo. Usa o guardado no início do ciclo, então guardar durante o ciclo não muda o plano dele. */
export function planoDoCiclo(meta: Meta, ciclo: Periodo): Centavos {
  if (meta.arquivada || ciclo.fim < meta.criadaEm) return 0;
  const falta = meta.valorAlvoCentavos - guardadoEm(meta, ciclo.inicio);
  if (falta <= 0) return 0;
  if (meta.prazo !== undefined) {
    const ciclos = ciclosAtePrazo(ciclo, meta.prazo);
    return ciclos === 0 ? 0 : Math.ceil(falta / ciclos);
  }
  return Math.min(meta.aporteMensalCentavos ?? 0, falta);
}

export function movimentosNoPeriodo(meta: Pick<Meta, 'movimentos'>, periodo: Periodo): { aportesCentavos: Centavos; retiradasCentavos: Centavos } {
  let aportesCentavos = 0;
  let retiradasCentavos = 0;
  for (const m of meta.movimentos) {
    if (m.data < periodo.inicio || m.data > periodo.fim) continue;
    if (m.valorCentavos > 0) aportesCentavos += m.valorCentavos;
    else retiradasCentavos -= m.valorCentavos;
  }
  return { aportesCentavos, retiradasCentavos };
}

/**
 * Efeito das metas protegidas no ciclo: reserva o maior entre o plano e o que foi guardado
 * (guardar a mais também sai do "pode gastar"); o que foi retirado volta a ser dinheiro livre.
 */
export function efeitoDasMetas(metas: Meta[], ciclo: Periodo): { reservaCentavos: Centavos; retiradasCentavos: Centavos } {
  let reservaCentavos = 0;
  let retiradasCentavos = 0;
  for (const meta of metas) {
    if (!meta.protegida || meta.arquivada) continue;
    const movimentos = movimentosNoPeriodo(meta, ciclo);
    reservaCentavos += Math.max(planoDoCiclo(meta, ciclo), movimentos.aportesCentavos);
    retiradasCentavos += movimentos.retiradasCentavos;
  }
  return { reservaCentavos, retiradasCentavos };
}

export type SituacaoMeta = 'alcancada' | 'prazoPassou' | 'comPrazo' | 'mensal' | 'livre';

export interface ResumoMeta {
  /** Guardado ÷ alvo, de 0 a 1. */
  fracao: number;
  faltaCentavos: Centavos;
  planoCentavos: Centavos;
  /** Guardado menos retirado dentro do ciclo. */
  guardadoNoCicloCentavos: Centavos;
  situacao: SituacaoMeta;
  texto: string;
}

export function resumoMeta(meta: Meta, ciclo: Periodo): ResumoMeta {
  const alvo = meta.valorAlvoCentavos;
  const guardado = meta.valorGuardadoCentavos;
  const faltaCentavos = Math.max(0, alvo - guardado);
  const planoCentavos = planoDoCiclo(meta, ciclo);
  const movimentos = movimentosNoPeriodo(meta, ciclo);
  const base = {
    fracao: alvo > 0 ? Math.min(1, Math.max(0, guardado) / alvo) : 0,
    faltaCentavos,
    planoCentavos,
    guardadoNoCicloCentavos: movimentos.aportesCentavos - movimentos.retiradasCentavos,
  };

  if (faltaCentavos === 0) return { ...base, situacao: 'alcancada', texto: 'Meta alcançada' };
  if (meta.prazo !== undefined && meta.prazo < ciclo.inicio) {
    return { ...base, situacao: 'prazoPassou', texto: `O prazo passou · faltam ${formatarBRL(faltaCentavos)}` };
  }
  if (meta.prazo !== undefined) {
    return {
      ...base,
      situacao: 'comPrazo',
      texto: `Guarde ${formatarBRL(planoCentavos)} por mês até ${formatarDataBR(meta.prazo)}`,
    };
  }
  if ((meta.aporteMensalCentavos ?? 0) > 0) {
    return { ...base, situacao: 'mensal', texto: `Guarde ${formatarBRL(planoCentavos)} por mês` };
  }
  return { ...base, situacao: 'livre', texto: 'Sem prazo nem valor por mês' };
}
