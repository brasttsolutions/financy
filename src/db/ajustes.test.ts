import 'fake-indexeddb/auto';
import { afterEach, describe, expect, test } from 'vitest';
import { definirInicioSemana, definirRendaPrevista, definirReservaSeguranca, restaurarAjustes } from './ajustes';
import { criarDB, type FinancyDB } from './db';

let contador = 0;
let aberto: FinancyDB | undefined;

afterEach(async () => {
  await aberto?.delete();
  aberto = undefined;
});

function novoBanco(): FinancyDB {
  contador += 1;
  aberto = criarDB(`financy-ajustes-${contador}`);
  return aberto;
}

const em = (data: string) => new Date(`${data}T15:00:00Z`);

async function config(db: FinancyDB) {
  const c = await db.config.get(1);
  if (!c) throw new Error('sem config');
  return c;
}

describe('definirRendaPrevista', () => {
  test('a primeira mudança guarda o valor antigo como válido desde sempre e o novo a partir de hoje', async () => {
    const db = novoBanco();
    await db.config.update(1, { rendaMensalPrevistaCentavos: 300000 });
    const anterior = await definirRendaPrevista(db, 350000, em('2026-12-10'));
    expect(anterior).toEqual({ rendaMensalPrevistaCentavos: 300000, rendaPrevistaHistorico: undefined });
    const c = await config(db);
    expect(c.rendaMensalPrevistaCentavos).toBe(350000);
    expect(c.rendaPrevistaHistorico).toEqual([
      { desde: '0000-01-01', centavos: 300000 },
      { desde: '2026-12-10', centavos: 350000 },
    ]);
  });

  test('mudar de novo no mesmo dia troca o valor de hoje, sem empilhar', async () => {
    const db = novoBanco();
    await definirRendaPrevista(db, 350000, em('2026-12-10'));
    await definirRendaPrevista(db, 400000, em('2026-12-10'));
    expect((await config(db)).rendaPrevistaHistorico).toEqual([
      { desde: '0000-01-01', centavos: 0 },
      { desde: '2026-12-10', centavos: 400000 },
    ]);
  });

  test('desfazer devolve o valor e o histórico de antes', async () => {
    const db = novoBanco();
    await db.config.update(1, { rendaMensalPrevistaCentavos: 300000 });
    const anterior = await definirRendaPrevista(db, 350000, em('2026-12-10'));
    await restaurarAjustes(db, anterior);
    const c = await config(db);
    expect(c.rendaMensalPrevistaCentavos).toBe(300000);
    expect(c.rendaPrevistaHistorico).toBeUndefined();
  });
});

describe('definirReservaSeguranca', () => {
  test('mesma mecânica da renda prevista, sem mexer na renda', async () => {
    const db = novoBanco();
    await db.config.update(1, { reservaSegurancaCentavos: 20000 });
    const anterior = await definirReservaSeguranca(db, 50000, em('2026-12-10'));
    expect(anterior).toEqual({ reservaSegurancaCentavos: 20000, reservaSegurancaHistorico: undefined });
    const c = await config(db);
    expect(c.reservaSegurancaCentavos).toBe(50000);
    expect(c.reservaSegurancaHistorico).toEqual([
      { desde: '0000-01-01', centavos: 20000 },
      { desde: '2026-12-10', centavos: 50000 },
    ]);
    expect(c.rendaPrevistaHistorico).toBeUndefined();
    await restaurarAjustes(db, anterior);
    expect((await config(db)).reservaSegurancaCentavos).toBe(20000);
  });
});

describe('definirInicioSemana', () => {
  test('grava o dia em que a semana começa (0 = domingo, 1 = segunda)', async () => {
    const db = novoBanco();
    await definirInicioSemana(db, 0);
    expect((await config(db)).inicioSemana).toBe(0);
  });
});
