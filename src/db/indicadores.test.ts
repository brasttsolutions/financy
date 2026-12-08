import 'fake-indexeddb/auto';
import { afterEach, describe, expect, test } from 'vitest';
import { URLS_INDICADORES, type Buscar } from '../lib/mercado';
import { criarDB, type FinancyDB } from './db';
import { atualizarIndicadores, lerIndicadores } from './indicadores';
import type { Indicador } from './tipos';

let contador = 0;
let aberto: FinancyDB | undefined;

afterEach(async () => {
  await aberto?.delete();
  aberto = undefined;
});

function novoBanco(): FinancyDB {
  contador += 1;
  aberto = criarDB(`financy-indicadores-${contador}`);
  return aberto;
}

const ONTEM = Date.UTC(2026, 11, 9, 15, 0);
const AGORA = Date.UTC(2026, 11, 10, 15, 0);

const RESPOSTAS: Record<string, unknown> = {
  [URLS_INDICADORES.selic]: [{ data: '09/12/2026', valor: '13.75' }],
  [URLS_INDICADORES.cdi]: [{ data: '09/12/2026', valor: '13.65' }],
  [URLS_INDICADORES.ipca]: [{ data: '01/10/2026', valor: '4.63' }],
  [URLS_INDICADORES.dolar]: { USDBRL: { bid: '5.7034', pctChange: '0.765004', create_date: '2026-12-04 19:07:09' } },
  [URLS_INDICADORES.bitcoin]: { bitcoin: { brl: 246471, brl_24h_change: -3.657, last_updated_at: 1796517383 } },
};

const buscarTudo: Buscar = async (url) => ({ ok: true, json: async () => RESPOSTAS[url] });

describe('indicadores guardados', () => {
  test('banco novo começa sem nenhum', async () => {
    expect(await lerIndicadores(novoBanco())).toEqual([]);
  });

  test('atualizar guarda os 5 com a hora da busca', async () => {
    const db = novoBanco();
    const { falhas } = await atualizarIndicadores(db, buscarTudo, AGORA);
    expect(falhas).toEqual([]);
    const guardados = await lerIndicadores(db);
    expect(guardados).toHaveLength(5);
    expect(guardados.every((i) => i.buscadoEm === AGORA)).toBe(true);
  });

  test('a fonte que falhou mantém o valor guardado antes', async () => {
    const db = novoBanco();
    const antigo: Indicador = { id: 'bitcoin', valor: 30000000, variacao24h: 120, referencia: '2026-12-08', buscadoEm: ONTEM };
    await db.indicadores.put(antigo);
    const semBitcoin: Buscar = async (url) =>
      url === URLS_INDICADORES.bitcoin ? Promise.reject(new TypeError('Failed to fetch')) : { ok: true, json: async () => RESPOSTAS[url] };

    const { falhas } = await atualizarIndicadores(db, semBitcoin, AGORA);

    expect(falhas).toEqual(['bitcoin']);
    expect(await db.indicadores.get('bitcoin')).toEqual(antigo);
    expect((await db.indicadores.get('cdi'))?.buscadoEm).toBe(AGORA);
  });

  test('sem internet nada muda', async () => {
    const db = novoBanco();
    await atualizarIndicadores(db, buscarTudo, ONTEM);
    const antes = await lerIndicadores(db);
    const semRede: Buscar = () => Promise.reject(new TypeError('Failed to fetch'));

    const { falhas } = await atualizarIndicadores(db, semRede, AGORA);

    expect(falhas).toHaveLength(5);
    expect(await lerIndicadores(db)).toEqual(antes);
  });
});
