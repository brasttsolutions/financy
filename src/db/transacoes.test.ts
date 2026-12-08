import 'fake-indexeddb/auto';
import { afterEach, describe, expect, test } from 'vitest';
import { criarDB, type FinancyDB } from './db';
import {
  atualizarLancamento,
  dadosDaTransacao,
  duplicarLancamento,
  excluirLancamento,
  excluirLancamentos,
  excluirParcelamento,
  marcarComoPendente,
  normalizarTags,
  registrarPagamento,
  restaurarLancamento,
  restaurarLancamentos,
  salvarLancamento,
  salvarParcelado,
  validarLancamento,
  type DadosLancamento,
} from './transacoes';
import type { Transacao } from './tipos';

const DESPESA: DadosLancamento = {
  tipo: 'despesa',
  valorCentavos: 1250,
  data: '2026-12-04',
  categoriaId: 2,
  contaId: 1,
  formaPagamento: 'pix',
  descricao: '  Mercado  ',
  tags: [],
  pago: true,
  fixa: false,
};

let contador = 0;
let aberto: FinancyDB | undefined;

function novoBanco(): FinancyDB {
  contador += 1;
  aberto = criarDB(`financy-transacoes-${contador}`);
  return aberto;
}

afterEach(async () => {
  await aberto?.delete();
  aberto = undefined;
});

describe('validarLancamento', () => {
  test('lançamento completo é válido', () => {
    expect(validarLancamento(DESPESA)).toEqual([]);
  });

  test('valor zero é recusado', () => {
    expect(validarLancamento({ ...DESPESA, valorCentavos: 0 })).toEqual(['Informe um valor maior que zero.']);
  });

  test('despesa sem categoria é recusada', () => {
    expect(validarLancamento({ ...DESPESA, categoriaId: undefined })).toEqual(['Escolha uma categoria.']);
  });

  test('transferência não exige categoria, mas exige origem e destino', () => {
    const transferencia: DadosLancamento = { ...DESPESA, tipo: 'transferencia', categoriaId: undefined, contaDestinoId: undefined };
    expect(validarLancamento(transferencia)).toEqual(['Escolha as contas de origem e destino.']);
  });

  test('transferência para a mesma conta é recusada', () => {
    const transferencia: DadosLancamento = { ...DESPESA, tipo: 'transferencia', contaId: 1, contaDestinoId: 1 };
    expect(validarLancamento(transferencia)).toEqual(['A conta de destino deve ser diferente da origem.']);
  });

  test('só despesa pode ser parcelada, e cada parcela precisa de ao menos um centavo', () => {
    expect(validarLancamento({ ...DESPESA, tipo: 'receita', parcelas: 3 })).toEqual(['Só despesas podem ser parceladas.']);
    expect(validarLancamento({ ...DESPESA, valorCentavos: 2, parcelas: 3 })).toEqual(['Cada parcela precisa de pelo menos R$ 0,01.']);
    expect(validarLancamento({ ...DESPESA, parcelas: 49 })).toEqual(['Número de parcelas inválido.']);
    expect(validarLancamento({ ...DESPESA, parcelas: 10 })).toEqual([]);
  });

  test('data inexistente é recusada', () => {
    expect(validarLancamento({ ...DESPESA, data: '2026-02-30' })).toEqual(['Data inválida.']);
    expect(validarLancamento({ ...DESPESA, data: '' })).toEqual(['Data inválida.']);
  });
});

describe('dadosDaTransacao', () => {
  test('devolve os campos do formulário de um lançamento salvo', () => {
    const salvo = { ...DESPESA, id: 9, descricao: 'Mercado', observacao: undefined, recorrenciaId: 3, criadoEm: 1, atualizadoEm: 2 };
    expect(dadosDaTransacao(salvo)).toEqual({ ...DESPESA, descricao: 'Mercado', observacao: '', contaDestinoId: undefined });
  });
});

describe('normalizarTags', () => {
  test('separa por vírgula, apara e remove vazias e repetidas', () => {
    expect(normalizarTags(' mercado, viagem,,mercado ')).toEqual(['mercado', 'viagem']);
  });
});

describe('salvar, atualizar e excluir', () => {
  test('salva com a descrição aparada e as datas de criação', async () => {
    const db = novoBanco();
    const id = await salvarLancamento(db, DESPESA, 1000);
    expect(await db.transacoes.get(id)).toMatchObject({
      descricao: 'Mercado',
      valorCentavos: 1250,
      criadoEm: 1000,
      atualizadoEm: 1000,
    });
  });

  test('transferência é gravada sem categoria e nunca como fixa', async () => {
    const db = novoBanco();
    const id = await salvarLancamento(db, { ...DESPESA, tipo: 'transferencia', contaDestinoId: 2, fixa: true }, 1000);
    const salvo = await db.transacoes.get(id);
    expect(salvo?.categoriaId).toBeUndefined();
    expect(salvo?.fixa).toBe(false);
  });

  test('receita é gravada sem a marca de conta fixa', async () => {
    const db = novoBanco();
    const id = await salvarLancamento(db, { ...DESPESA, tipo: 'receita', fixa: true }, 1000);
    expect((await db.transacoes.get(id))?.fixa).toBe(false);
  });

  test('lançamento inválido não é gravado', async () => {
    const db = novoBanco();
    await expect(salvarLancamento(db, { ...DESPESA, valorCentavos: 0 })).rejects.toThrow('Informe um valor maior que zero.');
    expect(await db.transacoes.count()).toBe(0);
  });

  test('atualizar muda os dados e a data de atualização, mas não a de criação', async () => {
    const db = novoBanco();
    const id = await salvarLancamento(db, DESPESA, 1000);
    await atualizarLancamento(db, id, { ...DESPESA, valorCentavos: 2000 }, 5000);
    expect(await db.transacoes.get(id)).toMatchObject({ valorCentavos: 2000, criadoEm: 1000, atualizadoEm: 5000 });
  });

  test('excluir e depois desfazer devolve o lançamento igual, com o mesmo id', async () => {
    const db = novoBanco();
    const id = await salvarLancamento(db, DESPESA, 1000);
    const original = await db.transacoes.get(id);
    const excluido = await excluirLancamento(db, id);
    expect(await db.transacoes.get(id)).toBeUndefined();
    if (!excluido) throw new Error('esperava o lançamento excluído');
    await restaurarLancamento(db, excluido);
    expect(await db.transacoes.get(id)).toEqual(original);
  });

  test('duplicar cria um lançamento novo, hoje, pago e sem vínculos', async () => {
    const db = novoBanco();
    const id = await db.transacoes.add({
      ...DESPESA,
      data: '2026-11-10',
      vencimento: '2026-11-10',
      pago: false,
      parcelaAtual: 3,
      totalParcelas: 10,
      grupoParcelamentoId: 'g1',
      recorrenciaId: 7,
      tags: ['casa'],
      criadoEm: 1,
      atualizadoEm: 1,
    });
    const novoId = await duplicarLancamento(db, id, '2026-12-04', 9000);
    expect(novoId).not.toBe(id);
    const copia = await db.transacoes.get(novoId);
    expect(copia).toMatchObject({ data: '2026-12-04', pago: true, valorCentavos: 1250, tags: ['casa'], criadoEm: 9000 });
    expect(copia?.vencimento).toBeUndefined();
    expect(copia?.parcelaAtual).toBeUndefined();
    expect(copia?.grupoParcelamentoId).toBeUndefined();
    expect(copia?.recorrenciaId).toBeUndefined();
  });
});

/** Conta gerada por recorrência: pendente, vencendo em 10/12. */
function contaGerada(campos: Partial<Transacao> = {}): Omit<Transacao, 'id'> {
  return {
    ...DESPESA,
    descricao: 'Aluguel',
    valorCentavos: 150000,
    data: '2026-12-10',
    vencimento: '2026-12-10',
    pago: false,
    fixa: true,
    recorrenciaId: 4,
    criadoEm: 1,
    atualizadoEm: 1,
    ...campos,
  };
}

describe('pagar e voltar a pendente', () => {
  test('pagar muda valor, data e conta; o vencimento continua o mesmo; devolve o registro anterior', async () => {
    const db = novoBanco();
    const id = await db.transacoes.add(contaGerada());
    const antes = await db.transacoes.get(id);
    const anterior = await registrarPagamento(db, id, { valorCentavos: 151000, data: '2026-12-08', contaId: 2 }, 5000);
    expect(anterior).toEqual(antes);
    expect(await db.transacoes.get(id)).toMatchObject({
      pago: true,
      valorCentavos: 151000,
      data: '2026-12-08',
      vencimento: '2026-12-10',
      contaId: 2,
      atualizadoEm: 5000,
    });
  });

  test('pendente sem vencimento paga em outro dia guarda a data original como vencimento (não muda de ciclo)', async () => {
    const db = novoBanco();
    const id = await db.transacoes.add(contaGerada({ vencimento: undefined, data: '2026-12-03' }));
    await registrarPagamento(db, id, { valorCentavos: 150000, data: '2026-12-06' });
    expect(await db.transacoes.get(id)).toMatchObject({ data: '2026-12-06', vencimento: '2026-12-03' });
  });

  test('pagamento inválido não muda nada', async () => {
    const db = novoBanco();
    const id = await db.transacoes.add(contaGerada());
    await expect(registrarPagamento(db, id, { valorCentavos: 0, data: '2026-12-08' })).rejects.toThrow('Informe um valor maior que zero.');
    await expect(registrarPagamento(db, id, { valorCentavos: 100, data: '2026-02-30' })).rejects.toThrow('Data inválida.');
    expect((await db.transacoes.get(id))?.pago).toBe(false);
  });

  test('voltar a pendente devolve a data ao vencimento', async () => {
    const db = novoBanco();
    const id = await db.transacoes.add(contaGerada({ pago: true, data: '2026-12-08' }));
    await marcarComoPendente(db, id, 7000);
    expect(await db.transacoes.get(id)).toMatchObject({ pago: false, data: '2026-12-10', atualizadoEm: 7000 });
  });
});

describe('editar uma conta com vencimento', () => {
  test('pendente: mudar a data muda o vencimento junto', async () => {
    const db = novoBanco();
    const id = await db.transacoes.add(contaGerada());
    const atual = await db.transacoes.get(id);
    if (!atual) throw new Error('não gravou');
    await atualizarLancamento(db, id, { ...dadosDaTransacao(atual), data: '2026-12-15' });
    expect(await db.transacoes.get(id)).toMatchObject({ data: '2026-12-15', vencimento: '2026-12-15', recorrenciaId: 4 });
  });

  test('paga: mudar a data (do pagamento) não muda o vencimento', async () => {
    const db = novoBanco();
    const id = await db.transacoes.add(contaGerada({ pago: true, data: '2026-12-08' }));
    const atual = await db.transacoes.get(id);
    if (!atual) throw new Error('não gravou');
    await atualizarLancamento(db, id, { ...dadosDaTransacao(atual), data: '2026-12-09' });
    expect(await db.transacoes.get(id)).toMatchObject({ data: '2026-12-09', vencimento: '2026-12-10' });
  });
});

describe('parcelamento', () => {
  const COMPRA: DadosLancamento = { ...DESPESA, valorCentavos: 100000, data: '2026-12-04', descricao: 'Geladeira', parcelas: 10 };

  test('10× gera 10 lançamentos, um por mês, ligados pelo mesmo grupo', async () => {
    const db = novoBanco();
    const ids = await salvarParcelado(db, COMPRA, 1000);
    expect(ids).toHaveLength(10);
    const parcelas = await db.transacoes.bulkGet(ids);
    expect(parcelas.map((p) => p?.parcelaAtual)).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9, 10]);
    expect(parcelas.map((p) => p?.data.slice(0, 7))).toEqual([
      '2026-12', '2027-01', '2027-02', '2027-03', '2027-04', '2027-05', '2027-06', '2027-07', '2027-08', '2027-09',
    ]);
    expect(new Set(parcelas.map((p) => p?.grupoParcelamentoId)).size).toBe(1);
    expect(parcelas.every((p) => p?.totalParcelas === 10 && p.valorCentavos === 10000 && p.descricao === 'Geladeira')).toBe(true);
  });

  test('a 1ª segue o formulário (paga, variável); as outras ficam pendentes com vencimento', async () => {
    const db = novoBanco();
    const [primeira, segunda] = await db.transacoes.bulkGet(await salvarParcelado(db, { ...COMPRA, parcelas: 3, fixa: true }, 1000));
    expect(primeira).toMatchObject({ pago: true, fixa: false, data: '2026-12-04', valorCentavos: 33334 });
    expect(primeira?.vencimento).toBeUndefined();
    expect(segunda).toMatchObject({ pago: false, fixa: false, data: '2027-01-04', vencimento: '2027-01-04', valorCentavos: 33333 });
  });

  test('desfazer o parcelamento apaga todas', async () => {
    const db = novoBanco();
    await excluirLancamentos(db, await salvarParcelado(db, COMPRA));
    expect(await db.transacoes.count()).toBe(0);
  });

  test('excluir o parcelamento apaga as 10 e devolve todas para desfazer', async () => {
    const db = novoBanco();
    const ids = await salvarParcelado(db, COMPRA);
    const outra = await salvarLancamento(db, DESPESA);
    const grupo = (await db.transacoes.get(ids[3] ?? 0))?.grupoParcelamentoId;
    if (!grupo) throw new Error('sem grupo');
    const excluidas = await excluirParcelamento(db, grupo);
    expect(excluidas).toHaveLength(10);
    expect(await db.transacoes.toCollection().primaryKeys()).toEqual([outra]);
    await restaurarLancamentos(db, excluidas);
    expect(await db.transacoes.count()).toBe(11);
  });

  test('parcelamento inválido não grava nada', async () => {
    const db = novoBanco();
    await expect(salvarParcelado(db, { ...COMPRA, valorCentavos: 5 })).rejects.toThrow('Cada parcela precisa de pelo menos R$ 0,01.');
    expect(await db.transacoes.count()).toBe(0);
  });
});
