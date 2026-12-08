import 'fake-indexeddb/auto';
import { afterEach, describe, expect, test } from 'vitest';
import { criarDB, type FinancyDB } from './db';
import { excluirFeriado, restaurarFeriado, salvarFeriado } from './feriados';
import { carregarContexto } from './orcamentoAtual';

let contador = 0;
let aberto: FinancyDB | undefined;

afterEach(async () => {
  await aberto?.delete();
  aberto = undefined;
});

function novoBanco(): FinancyDB {
  contador += 1;
  aberto = criarDB(`financy-feriados-${contador}`);
  return aberto;
}

const em = (data: string) => new Date(`${data}T15:00:00Z`);

describe('feriados locais', () => {
  test('"todo ano" guarda só mês e dia; senão, a data inteira', async () => {
    const db = novoBanco();
    const anual = await salvarFeriado(db, { nome: ' Aniversário da cidade ', data: '2026-12-03', todoAno: true });
    const unico = await salvarFeriado(db, { nome: 'Ponto facultativo', data: '2026-12-24', todoAno: false });
    expect(await db.feriados.get(anual)).toEqual({ id: anual, nome: 'Aniversário da cidade', mesDia: '12-03' });
    expect(await db.feriados.get(unico)).toEqual({ id: unico, nome: 'Ponto facultativo', data: '2026-12-24' });
  });

  test('nome vazio ou data inválida são recusados', async () => {
    const db = novoBanco();
    await expect(salvarFeriado(db, { nome: '', data: '2026-12-03', todoAno: false })).rejects.toThrow('Dê um nome ao feriado.');
    await expect(salvarFeriado(db, { nome: 'X', data: '', todoAno: false })).rejects.toThrow('Escolha a data do feriado.');
  });

  test('o feriado anual mexe no 5º dia útil de todo ano; o de um ano só, naquele ano', async () => {
    // Dezembro/2026: 5º dia útil (sábado conta) é sáb 05. Com feriado na qui 03, passa para seg 07.
    // Dezembro/2027: 5º dia útil é seg 06. Com feriado na sex 03, passa para ter 07.
    const anual = novoBanco();
    await salvarFeriado(anual, { nome: 'Cidade', data: '2026-12-03', todoAno: true });
    expect((await carregarContexto(anual, em('2026-12-10'))).ciclo.inicio).toBe('2026-12-07');
    expect((await carregarContexto(anual, em('2027-12-10'))).ciclo.inicio).toBe('2027-12-07');
    await anual.delete();

    const unico = novoBanco();
    await salvarFeriado(unico, { nome: 'Cidade', data: '2026-12-03', todoAno: false });
    expect((await carregarContexto(unico, em('2026-12-10'))).ciclo.inicio).toBe('2026-12-07');
    expect((await carregarContexto(unico, em('2027-12-10'))).ciclo.inicio).toBe('2027-12-06');
  });

  test('excluir devolve o feriado para o Desfazer', async () => {
    const db = novoBanco();
    const id = await salvarFeriado(db, { nome: 'Cidade', data: '2026-12-03', todoAno: true });
    const excluido = await excluirFeriado(db, id);
    expect(await db.feriados.count()).toBe(0);
    await restaurarFeriado(db, excluido!);
    expect(await db.feriados.get(id)).toEqual({ id, nome: 'Cidade', mesDia: '12-03' });
  });
});
