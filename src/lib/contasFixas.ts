import type { Centavos, DataISO, TipoTransacao, Transacao } from '../db/tipos';
import type { Periodo } from './ciclo';
import { diferencaEmDias, somarDias } from './datas';
import type { Calendario } from './diasUteis';
import { compararContas, contaAVencer, diaMes, textoVencimento, type ContaAVencer } from './inicio';
import { dataDeCompetencia, ehDespesaFixa } from './orcamento';
import { ANTECEDENCIA_DIAS } from './recorrencias';

// Listas "A pagar" e "A receber" do ciclo. Funções puras.

export interface ItemConta extends ContaAVencer {
  /** Fora do ciclo = atrasada de antes ou pendente dos próximos dias; não entra nos totais. */
  noCiclo: boolean;
}

export interface ListaContas {
  itens: ItemConta[];
  totalCentavos: Centavos;
  pagoCentavos: Centavos;
  faltaCentavos: Centavos;
}

function dentro(data: DataISO, p: Periodo): boolean {
  return data >= p.inicio && data <= p.fim;
}

/**
 * A pagar: despesas fixas do ciclo (contas, recorrências, parcelas), pagas ou não, e qualquer despesa pendente.
 * A receber: todas as receitas do ciclo. Pendentes de fora do ciclo (atrasadas, ou até 7 dias à frente) também
 * aparecem, mas os totais são só do ciclo. Pendentes primeiro (atrasadas no topo); depois as pagas.
 */
export function contasDoCiclo(
  ts: Transacao[],
  tipo: Exclude<TipoTransacao, 'transferencia'>,
  ciclo: Periodo,
  hoje: DataISO,
  cal: Calendario,
): ListaContas {
  const limite = somarDias(hoje, ANTECEDENCIA_DIAS);
  const itens: ItemConta[] = [];
  for (const t of ts) {
    if (t.tipo !== tipo) continue;
    const competencia = dataDeCompetencia(t);
    const noCiclo = dentro(competencia, ciclo);
    const entra = noCiclo
      ? tipo === 'receita' || ehDespesaFixa(t) || !t.pago
      : !t.pago && (competencia < ciclo.inicio || competencia <= limite);
    if (entra) itens.push({ ...contaAVencer(t, hoje, cal), noCiclo });
  }
  itens.sort((a, b) => Number(a.transacao.pago) - Number(b.transacao.pago) || compararContas(a, b));

  const doCiclo = itens.filter((i) => i.noCiclo);
  const totalCentavos = doCiclo.reduce((soma, i) => soma + i.transacao.valorCentavos, 0);
  const pagoCentavos = doCiclo.filter((i) => i.transacao.pago).reduce((soma, i) => soma + i.transacao.valorCentavos, 0);
  return { itens, totalCentavos, pagoCentavos, faltaCentavos: totalCentavos - pagoCentavos };
}

/** "Pago em 05/12" / "Recebido em 04/12" para as pagas; texto do vencimento para as pendentes. */
export function textoConta(item: ContaAVencer, hoje: DataISO): string {
  const t = item.transacao;
  if (t.pago) return `${t.tipo === 'receita' ? 'Recebido' : 'Pago'} em ${diaMes(t.data)}`;
  return textoVencimento(item, hoje);
}

/** Janela em que um lançamento novo pode ser o pagamento de um previsto: até 31 dias depois ou 10 antes. */
const DIAS_ATRAS = 31;
const DIAS_FRENTE = 10;
const MAX_SUGESTOES = 3;

/**
 * Previstos (pendentes gerados por recorrência) que o lançamento novo talvez esteja pagando:
 * mesmo tipo e categoria, vencimento até 31 dias antes ou 10 depois da data. Mais próximos primeiro.
 */
export function contasPrevistasParecidas(
  ts: Transacao[],
  alvo: { tipo: TipoTransacao; categoriaId?: number; data: DataISO },
): Transacao[] {
  if (alvo.categoriaId === undefined) return [];
  const de = somarDias(alvo.data, -DIAS_ATRAS);
  const ate = somarDias(alvo.data, DIAS_FRENTE);
  const distancia = (t: Transacao) => Math.abs(diferencaEmDias(alvo.data, dataDeCompetencia(t)));
  return ts
    .filter((t) => {
      const competencia = dataDeCompetencia(t);
      return (
        !t.pago &&
        t.recorrenciaId !== undefined &&
        t.tipo === alvo.tipo &&
        t.categoriaId === alvo.categoriaId &&
        competencia >= de &&
        competencia <= ate
      );
    })
    .sort((a, b) => distancia(a) - distancia(b) || a.criadoEm - b.criadoEm)
    .slice(0, MAX_SUGESTOES);
}
