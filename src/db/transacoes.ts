import type { FinancyDB } from './db';
import type { Centavos, DataISO, FormaPagamento, TipoTransacao, Transacao } from './tipos';
import { partesData, ultimoDiaDoMes } from '../lib/datas';
import { datasDasParcelas, dividirEmParcelas, MAX_PARCELAS } from '../lib/parcelamento';

/** O que o formulário de lançamento produz. */
export interface DadosLancamento {
  tipo: TipoTransacao;
  valorCentavos: Centavos;
  data: DataISO;
  categoriaId?: number;
  contaId?: number;
  contaDestinoId?: number;
  formaPagamento: FormaPagamento;
  descricao: string;
  tags: string[];
  observacao?: string;
  pago: boolean;
  fixa: boolean;
  /** Só no lançamento novo: compra em N vezes (1 ou ausente = à vista). */
  parcelas?: number;
  /** Só no lançamento novo: o lançamento é o pagamento deste previsto (não cria outro). */
  contaPrevistaId?: number;
}

function dataValida(data: DataISO): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(data)) return false;
  const { ano, mes, dia } = partesData(data);
  return mes >= 1 && mes <= 12 && dia >= 1 && dia <= ultimoDiaDoMes(ano, mes);
}

/** Lista de problemas, em pt-BR. Vazia = válido. */
export function validarLancamento(d: DadosLancamento): string[] {
  const erros: string[] = [];
  if (!Number.isInteger(d.valorCentavos) || d.valorCentavos <= 0) erros.push('Informe um valor maior que zero.');
  if (d.tipo === 'transferencia') {
    if (d.contaId === undefined || d.contaDestinoId === undefined) erros.push('Escolha as contas de origem e destino.');
    else if (d.contaId === d.contaDestinoId) erros.push('A conta de destino deve ser diferente da origem.');
  } else if (d.categoriaId === undefined) {
    erros.push('Escolha uma categoria.');
  }
  if (d.parcelas !== undefined && d.parcelas > 1) {
    if (d.tipo !== 'despesa') erros.push('Só despesas podem ser parceladas.');
    else if (!Number.isInteger(d.parcelas) || d.parcelas > MAX_PARCELAS) erros.push('Número de parcelas inválido.');
    else if (d.valorCentavos > 0 && d.valorCentavos < d.parcelas) erros.push('Cada parcela precisa de pelo menos R$ 0,01.');
  }
  if (!dataValida(d.data)) erros.push('Data inválida.');
  return erros;
}

/** Campos do formulário a partir de um lançamento salvo (para editar). */
export function dadosDaTransacao(t: Transacao): DadosLancamento {
  return {
    tipo: t.tipo,
    valorCentavos: t.valorCentavos,
    data: t.data,
    categoriaId: t.categoriaId,
    contaId: t.contaId,
    contaDestinoId: t.contaDestinoId,
    formaPagamento: t.formaPagamento,
    descricao: t.descricao,
    tags: [...t.tags],
    observacao: t.observacao ?? '',
    pago: t.pago,
    fixa: t.fixa,
  };
}

export function normalizarTags(texto: string): string[] {
  const tags = texto
    .split(',')
    .map((t) => t.trim())
    .filter((t) => t !== '');
  return [...new Set(tags)];
}

/** Campos gravados a partir do formulário, já com as regras de cada tipo. */
function camposDoFormulario(d: DadosLancamento): Omit<Transacao, 'id' | 'criadoEm' | 'atualizadoEm'> {
  const erros = validarLancamento(d);
  if (erros.length > 0) throw new Error(erros.join(' '));

  const observacao = d.observacao?.trim();
  return {
    tipo: d.tipo,
    valorCentavos: d.valorCentavos,
    data: d.data,
    descricao: d.descricao.trim(),
    categoriaId: d.tipo === 'transferencia' ? undefined : d.categoriaId,
    contaId: d.contaId,
    contaDestinoId: d.tipo === 'transferencia' ? d.contaDestinoId : undefined,
    formaPagamento: d.formaPagamento,
    tags: [...new Set(d.tags)],
    observacao: observacao === '' ? undefined : observacao,
    pago: d.pago,
    fixa: d.tipo === 'despesa' && d.fixa,
  };
}

export async function salvarLancamento(db: FinancyDB, d: DadosLancamento, agora: number = Date.now()): Promise<number> {
  const id = await db.transacoes.add({ ...camposDoFormulario(d), criadoEm: agora, atualizadoEm: agora });
  return id;
}

export async function atualizarLancamento(
  db: FinancyDB,
  id: number,
  d: DadosLancamento,
  agora: number = Date.now(),
): Promise<void> {
  const atual = await db.transacoes.get(id);
  if (!atual) throw new Error('Lançamento não encontrado.');
  const campos = camposDoFormulario(d);
  // Conta ainda pendente: a data do formulário é o vencimento. Paga: a data é a do pagamento e o vencimento fica.
  const vencimento = atual.vencimento !== undefined && !campos.pago ? campos.data : atual.vencimento;
  // `put` para que campos opcionais apagados no formulário saiam do registro.
  await db.transacoes.put({ ...atual, ...campos, vencimento, id, criadoEm: atual.criadoEm, atualizadoEm: agora });
}

/** Exclui e devolve o registro, para permitir "Desfazer". */
export async function excluirLancamento(db: FinancyDB, id: number): Promise<Transacao | undefined> {
  return db.transaction('rw', db.transacoes, async () => {
    const atual = await db.transacoes.get(id);
    if (atual) await db.transacoes.delete(id);
    return atual;
  });
}

/** Grava de volta um lançamento excluído, com o mesmo id. */
export async function restaurarLancamento(db: FinancyDB, t: Transacao): Promise<void> {
  await db.transacoes.put(t);
}

export interface Pagamento {
  valorCentavos: Centavos;
  /** Dia em que foi pago (ou recebido). */
  data: DataISO;
  contaId?: number;
}

/**
 * Marca como pago (ou recebido), podendo ajustar valor, data e conta. O vencimento não muda: a conta continua
 * no ciclo em que vence. Sem vencimento, a data original passa a ser o vencimento. Devolve o registro anterior.
 */
export async function registrarPagamento(
  db: FinancyDB,
  id: number,
  p: Pagamento,
  agora: number = Date.now(),
): Promise<Transacao> {
  if (!Number.isInteger(p.valorCentavos) || p.valorCentavos <= 0) throw new Error('Informe um valor maior que zero.');
  if (!dataValida(p.data)) throw new Error('Data inválida.');
  return db.transaction('rw', db.transacoes, async () => {
    const atual = await db.transacoes.get(id);
    if (!atual) throw new Error('Lançamento não encontrado.');
    const vencimento = atual.vencimento ?? (p.data !== atual.data ? atual.data : undefined);
    await db.transacoes.put({
      ...atual,
      pago: true,
      valorCentavos: p.valorCentavos,
      data: p.data,
      contaId: p.contaId ?? atual.contaId,
      ...(vencimento !== undefined ? { vencimento } : {}),
      atualizadoEm: agora,
    });
    return atual;
  });
}

/** Volta a pendente; com vencimento, a data volta a ser a do vencimento. Devolve o registro anterior. */
export async function marcarComoPendente(db: FinancyDB, id: number, agora: number = Date.now()): Promise<Transacao> {
  return db.transaction('rw', db.transacoes, async () => {
    const atual = await db.transacoes.get(id);
    if (!atual) throw new Error('Lançamento não encontrado.');
    await db.transacoes.put({ ...atual, pago: false, data: atual.vencimento ?? atual.data, atualizadoEm: agora });
    return atual;
  });
}

/** Identificador do grupo de parcelas. `crypto.getRandomValues` funciona também fora de HTTPS (teste na rede local). */
function novoGrupoParcelamento(): string {
  const bytes = crypto.getRandomValues(new Uint8Array(12));
  return Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
}

/**
 * Compra em N vezes: N lançamentos, um por mês, ligados pelo mesmo grupo. A 1ª segue o formulário (gasto
 * variável do dia da compra); da 2ª em diante ficam pendentes, com vencimento, e o motor as reserva como fixas.
 */
export async function salvarParcelado(db: FinancyDB, d: DadosLancamento, agora: number = Date.now()): Promise<number[]> {
  const n = d.parcelas ?? 1;
  if (n < 2) throw new Error('Escolha 2 parcelas ou mais.');
  const base = camposDoFormulario(d);
  const valores = dividirEmParcelas(d.valorCentavos, n);
  const datas = datasDasParcelas(d.data, n);
  const grupoParcelamentoId = novoGrupoParcelamento();
  const registros = valores.map((valorCentavos, i): Omit<Transacao, 'id'> => {
    const data = datas[i] ?? d.data;
    return {
      ...base,
      valorCentavos,
      data,
      ...(i > 0 ? { vencimento: data } : {}),
      pago: i === 0 ? base.pago : false,
      fixa: false,
      parcelaAtual: i + 1,
      totalParcelas: n,
      grupoParcelamentoId,
      tags: [...base.tags],
      criadoEm: agora,
      atualizadoEm: agora,
    };
  });
  return db.transaction('rw', db.transacoes, () => db.transacoes.bulkAdd(registros, { allKeys: true }));
}

/** Exclui vários de uma vez (ex.: desfazer um parcelamento recém-criado). */
export async function excluirLancamentos(db: FinancyDB, ids: number[]): Promise<void> {
  await db.transacoes.bulkDelete(ids);
}

/** Exclui todas as parcelas de uma compra e as devolve, para permitir "Desfazer". */
export async function excluirParcelamento(db: FinancyDB, grupo: string): Promise<Transacao[]> {
  return db.transaction('rw', db.transacoes, async () => {
    const parcelas = await db.transacoes.where('grupoParcelamentoId').equals(grupo).toArray();
    await db.transacoes.bulkDelete(parcelas.map((t) => t.id));
    return parcelas;
  });
}

/** Grava de volta lançamentos excluídos, com os mesmos ids. */
export async function restaurarLancamentos(db: FinancyDB, ts: Transacao[]): Promise<void> {
  await db.transacoes.bulkPut(ts);
}

/** Copia um lançamento para hoje, pago e sem vínculos de parcela, recorrência ou vencimento. */
export async function duplicarLancamento(
  db: FinancyDB,
  id: number,
  hoje: DataISO,
  agora: number = Date.now(),
): Promise<number> {
  const original = await db.transacoes.get(id);
  if (!original) throw new Error('Lançamento não encontrado.');
  const {
    id: _id,
    vencimento: _vencimento,
    parcelaAtual: _parcelaAtual,
    totalParcelas: _totalParcelas,
    grupoParcelamentoId: _grupo,
    recorrenciaId: _recorrencia,
    ...resto
  } = original;
  return db.transacoes.add({ ...resto, tags: [...resto.tags], data: hoje, pago: true, criadoEm: agora, atualizadoEm: agora });
}
