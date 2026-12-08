import { describe, expect, test, vi } from 'vitest';
import { pedirArmazenamentoPersistente } from './armazenamento';

describe('pedirArmazenamentoPersistente', () => {
  test('retorna false quando o navegador não suporta', async () => {
    expect(await pedirArmazenamentoPersistente(undefined)).toBe(false);
  });

  test('não pede de novo quando já está persistente', async () => {
    const persist = vi.fn(async () => true);
    const storage = { persisted: async () => true, persist };
    expect(await pedirArmazenamentoPersistente(storage)).toBe(true);
    expect(persist).not.toHaveBeenCalled();
  });

  test('pede e devolve a resposta do navegador quando ainda não está persistente', async () => {
    const storage = { persisted: async () => false, persist: async () => false };
    expect(await pedirArmazenamentoPersistente(storage)).toBe(false);
    const aceito = { persisted: async () => false, persist: async () => true };
    expect(await pedirArmazenamentoPersistente(aceito)).toBe(true);
  });
});
