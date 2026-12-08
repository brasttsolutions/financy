import 'fake-indexeddb/auto';
import { afterEach, describe, expect, test } from 'vitest';
import { arquivarConta, moverConta, reativarConta, salvarConta } from './contas';
import { criarDB, type FinancyDB } from './db';

let contador = 0;
let aberto: FinancyDB | undefined;

afterEach(async () => {
  await aberto?.delete();
  aberto = undefined;
});

async function novoBanco() {
  contador += 1;
  const db = criarDB(`financy-contas-${contador}`);
  aberto = db;
  const principal = (await db.contas.toCollection().first())!.id;
  return { db, principal };
}

const ativas = async (db: FinancyDB) => (await db.contas.orderBy('ordem').filter((c) => !c.arquivada).toArray()).map((c) => c.nome);

describe('contas', () => {
  test('nova conta vai para o fim da lista; editar troca nome, tipo e saldo inicial', async () => {
    const { db } = await novoBanco();
    const id = await salvarConta(db, { nome: ' Nubank ', tipo: 'corrente', saldoInicialCentavos: 12345 });
    expect(await db.contas.get(id)).toMatchObject({ nome: 'Nubank', tipo: 'corrente', saldoInicialCentavos: 12345, arquivada: false, ordem: 1 });
    await salvarConta(db, { nome: 'Poupança', tipo: 'poupanca', saldoInicialCentavos: 0 }, id);
    expect(await db.contas.get(id)).toMatchObject({ nome: 'Poupança', tipo: 'poupanca', saldoInicialCentavos: 0, ordem: 1 });
  });

  test('nome vazio ou repetido é recusado', async () => {
    const { db, principal } = await novoBanco();
    await expect(salvarConta(db, { nome: '  ', tipo: 'corrente', saldoInicialCentavos: 0 })).rejects.toThrow('Dê um nome à conta.');
    await expect(salvarConta(db, { nome: 'conta PRINCIPAL', tipo: 'carteira', saldoInicialCentavos: 0 })).rejects.toThrow(
      'Já existe uma conta com esse nome.',
    );
    // Salvar a própria conta com o mesmo nome não conta como repetido.
    await salvarConta(db, { nome: 'Conta principal', tipo: 'carteira', saldoInicialCentavos: 0 }, principal);
  });

  test('arquivar a última conta ativa é recusado; reativar volta para o fim', async () => {
    const { db, principal } = await novoBanco();
    await expect(arquivarConta(db, principal)).rejects.toThrow('Mantenha pelo menos uma conta ativa.');
    const nubank = await salvarConta(db, { nome: 'Nubank', tipo: 'corrente', saldoInicialCentavos: 0 });
    await salvarConta(db, { nome: 'Carteira', tipo: 'carteira', saldoInicialCentavos: 0 });
    await arquivarConta(db, principal);
    expect(await ativas(db)).toEqual(['Nubank', 'Carteira']);
    await expect(arquivarConta(db, nubank)).resolves.toBeUndefined();
    await reativarConta(db, principal);
    expect(await ativas(db)).toEqual(['Carteira', 'Conta principal']);
  });

  test('mover troca de lugar com a vizinha entre as ativas', async () => {
    const { db } = await novoBanco();
    const nubank = await salvarConta(db, { nome: 'Nubank', tipo: 'corrente', saldoInicialCentavos: 0 });
    await salvarConta(db, { nome: 'Carteira', tipo: 'carteira', saldoInicialCentavos: 0 });
    await moverConta(db, nubank, -1);
    expect(await ativas(db)).toEqual(['Nubank', 'Conta principal', 'Carteira']);
    await moverConta(db, nubank, 1);
    await moverConta(db, nubank, 1);
    expect(await ativas(db)).toEqual(['Conta principal', 'Carteira', 'Nubank']);
  });
});
