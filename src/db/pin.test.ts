import 'fake-indexeddb/auto';
import { afterEach, describe, expect, test } from 'vitest';
import { conferirPin } from '../lib/pin';
import { criarDB, type FinancyDB } from './db';
import { definirPin, removerPin } from './pin';

let contador = 0;
let aberto: FinancyDB | undefined;

afterEach(async () => {
  await aberto?.delete();
  aberto = undefined;
});

function novoBanco(): FinancyDB {
  contador += 1;
  aberto = criarDB(`financy-pin-${contador}`);
  return aberto;
}

describe('PIN no banco', () => {
  test('definir liga o bloqueio e guarda só o hash, o salt e a quantidade de dígitos', async () => {
    const db = novoBanco();
    await definirPin(db, '24680');
    const config = (await db.config.get(1))!;
    expect(config.pinAtivo).toBe(true);
    expect(config.pinDigitos).toBe(5);
    expect(config.pinSalt).toMatch(/^[0-9a-f]{32}$/);
    expect(config.pinHash).toMatch(/^[0-9a-f]{64}$/);
    expect(JSON.stringify(config)).not.toContain('24680');
    expect(await conferirPin('24680', config)).toBe(true);
  });

  test('PIN inválido não é gravado', async () => {
    const db = novoBanco();
    await expect(definirPin(db, '12')).rejects.toThrow('O PIN precisa ter de 4 a 6 números.');
    expect((await db.config.get(1))!.pinAtivo).toBe(false);
  });

  test('remover desliga o bloqueio e apaga hash, salt e dígitos', async () => {
    const db = novoBanco();
    await definirPin(db, '1234');
    await removerPin(db);
    const config = (await db.config.get(1))!;
    expect(config.pinAtivo).toBe(false);
    expect(config).not.toHaveProperty('pinHash');
    expect(config).not.toHaveProperty('pinSalt');
    expect(config).not.toHaveProperty('pinDigitos');
  });
});
