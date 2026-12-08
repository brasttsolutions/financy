import { describe, expect, it } from 'vitest';
import type { Indicador } from '../db/tipos';
import { buscarIndicadores, lerBitcoin, lerDolar, lerSerieBCB, precisaAtualizar, URLS_INDICADORES, type Buscar } from './mercado';

const AGORA = Date.UTC(2026, 11, 10, 15, 0); // 10/12/2026 12:00 em São Paulo

describe('lerSerieBCB', () => {
  it('lê a resposta do SGS (taxa em centésimos de ponto percentual)', () => {
    expect(lerSerieBCB([{ data: '09/12/2026', valor: '13.75' }])).toEqual({ valor: 1375, referencia: '2026-12-09' });
    expect(lerSerieBCB([{ data: '01/10/2026', valor: '4.63' }])).toEqual({ valor: 463, referencia: '2026-10-01' });
  });

  it('usa o último item da lista', () => {
    expect(lerSerieBCB([{ data: '08/12/2026', valor: '13.50' }, { data: '09/12/2026', valor: '13.75' }])?.valor).toBe(1375);
  });

  it('aceita inflação negativa', () => {
    expect(lerSerieBCB([{ data: '01/10/2026', valor: '-0.5' }])?.valor).toBe(-50);
  });

  it.each([
    ['não é lista', { data: '09/12/2026', valor: '13.75' }],
    ['lista vazia', []],
    ['valor vazio', [{ data: '09/12/2026', valor: '' }]],
    ['valor não numérico', [{ data: '09/12/2026', valor: 'abc' }]],
    ['valor absurdo', [{ data: '09/12/2026', valor: '5000' }]],
    ['data inválida', [{ data: '32/13/2026', valor: '13.75' }]],
    ['sem data', [{ valor: '13.75' }]],
    ['HTML', '<html>erro</html>'],
    ['null', null],
  ])('rejeita resposta estranha: %s', (_nome, json) => {
    expect(lerSerieBCB(json)).toBeUndefined();
  });
});

describe('lerDolar', () => {
  const resposta = {
    USDBRL: { code: 'USD', codein: 'BRL', bid: '5.7034', pctChange: '0.765004', timestamp: '1796422029', create_date: '2026-12-04 19:07:09' },
  };

  it('lê a resposta da AwesomeAPI (preço em centavos, variação em centésimos)', () => {
    expect(lerDolar(resposta)).toEqual({ valor: 570, variacao24h: 77, referencia: '2026-12-04' });
  });

  it('sem variação válida, fica só o preço', () => {
    expect(lerDolar({ USDBRL: { bid: '5.70', pctChange: '', create_date: '2026-12-04 19:07:09' } })).toEqual({ valor: 570, referencia: '2026-12-04' });
  });

  it.each([
    ['sem USDBRL', {}],
    ['preço zero', { USDBRL: { bid: '0', create_date: '2026-12-04 19:07:09' } }],
    ['preço negativo', { USDBRL: { bid: '-5.70', create_date: '2026-12-04 19:07:09' } }],
    ['preço vazio', { USDBRL: { bid: '', create_date: '2026-12-04 19:07:09' } }],
    ['data inválida', { USDBRL: { bid: '5.70', create_date: 'ontem' } }],
    ['lista', [1, 2]],
  ])('rejeita resposta estranha: %s', (_nome, json) => {
    expect(lerDolar(json)).toBeUndefined();
  });
});

describe('lerBitcoin', () => {
  it('lê a resposta do CoinGecko (data no fuso de São Paulo)', () => {
    // 1796517383 s = 2026-12-06 00:36 UTC = 05/12 21:36 em São Paulo
    expect(lerBitcoin({ bitcoin: { brl: 246471, brl_24h_change: -3.657, last_updated_at: 1796517383 } })).toEqual({
      valor: 24647100,
      variacao24h: -366,
      referencia: '2026-12-05',
    });
  });

  it.each([
    ['sem bitcoin', { ethereum: { brl: 1 } }],
    ['preço texto', { bitcoin: { brl: 'muito', last_updated_at: 1796517383 } }],
    ['preço NaN', { bitcoin: { brl: Number.NaN, last_updated_at: 1796517383 } }],
    ['sem data', { bitcoin: { brl: 246471 } }],
    ['vazio', {}],
  ])('rejeita resposta estranha: %s', (_nome, json) => {
    expect(lerBitcoin(json)).toBeUndefined();
  });
});

interface Chamada {
  url: string;
  init: RequestInit;
}

const RESPOSTAS: Record<string, unknown> = {
  [URLS_INDICADORES.selic]: [{ data: '09/12/2026', valor: '13.75' }],
  [URLS_INDICADORES.cdi]: [{ data: '09/12/2026', valor: '13.65' }],
  [URLS_INDICADORES.ipca]: [{ data: '01/10/2026', valor: '4.63' }],
  [URLS_INDICADORES.dolar]: { USDBRL: { bid: '5.7034', pctChange: '0.765004', create_date: '2026-12-04 19:07:09' } },
  [URLS_INDICADORES.bitcoin]: { bitcoin: { brl: 246471, brl_24h_change: -3.657, last_updated_at: 1796517383 } },
};

function buscarFalso(chamadas: Chamada[], falhar: string[] = []): Buscar {
  return async (url, init) => {
    chamadas.push({ url, init });
    if (falhar.includes(url)) return { ok: false, json: async () => ({}) };
    return { ok: true, json: async () => RESPOSTAS[url] };
  };
}

describe('buscarIndicadores', () => {
  it('faz só GET nas 5 URLs fixas, sem cookies e sem referrer', async () => {
    const chamadas: Chamada[] = [];
    await buscarIndicadores(buscarFalso(chamadas), AGORA);
    expect(chamadas.map((c) => c.url).sort()).toEqual(Object.values(URLS_INDICADORES).sort());
    for (const { init } of chamadas) {
      expect(init.method).toBe('GET');
      expect(init.credentials).toBe('omit');
      expect(init.referrerPolicy).toBe('no-referrer');
      expect(init.body).toBeUndefined();
    }
  });

  it('as URLs são fixas e só dos três serviços declarados', () => {
    const hosts = new Set(Object.values(URLS_INDICADORES).map((u) => new URL(u).host));
    expect([...hosts].sort()).toEqual(['api.bcb.gov.br', 'api.coingecko.com', 'economia.awesomeapi.com.br']);
  });

  it('devolve todos com a hora da busca', async () => {
    const { indicadores, falhas } = await buscarIndicadores(buscarFalso([]), AGORA);
    expect(falhas).toEqual([]);
    expect(indicadores).toHaveLength(5);
    expect(indicadores.find((i) => i.id === 'cdi')).toEqual({ id: 'cdi', valor: 1365, referencia: '2026-12-09', buscadoEm: AGORA });
  });

  it('cada fonte falha sozinha', async () => {
    const { indicadores, falhas } = await buscarIndicadores(buscarFalso([], [URLS_INDICADORES.bitcoin, URLS_INDICADORES.ipca]), AGORA);
    expect(falhas.sort()).toEqual(['bitcoin', 'ipca']);
    expect(indicadores.map((i) => i.id).sort()).toEqual(['cdi', 'dolar', 'selic']);
  });

  it('erro de rede e resposta estranha contam como falha', async () => {
    const buscar: Buscar = async (url) => {
      if (url === URLS_INDICADORES.selic) throw new TypeError('Failed to fetch');
      if (url === URLS_INDICADORES.dolar) return { ok: true, json: async () => '<html>' };
      if (url === URLS_INDICADORES.cdi) return { ok: true, json: async () => Promise.reject(new SyntaxError('JSON')) };
      return { ok: true, json: async () => RESPOSTAS[url] };
    };
    const { falhas } = await buscarIndicadores(buscar, AGORA);
    expect(falhas.sort()).toEqual(['cdi', 'dolar', 'selic']);
  });

  it('desiste da fonte que passa do tempo-limite', async () => {
    const buscar: Buscar = (url, init) =>
      url === URLS_INDICADORES.selic
        ? new Promise((_ok, falha) => init.signal?.addEventListener('abort', () => falha(new DOMException('Aborted', 'AbortError'))))
        : Promise.resolve({ ok: true, json: async () => RESPOSTAS[url] });
    const { falhas, indicadores } = await buscarIndicadores(buscar, AGORA, 20);
    expect(falhas).toEqual(['selic']);
    expect(indicadores).toHaveLength(4);
  });
});

describe('precisaAtualizar', () => {
  const MIN = 60_000;
  const todos = (buscadoEm: number): Pick<Indicador, 'id' | 'buscadoEm'>[] =>
    (['selic', 'cdi', 'ipca', 'dolar', 'bitcoin'] as const).map((id) => ({ id, buscadoEm }));

  it('nada guardado: precisa', () => {
    expect(precisaAtualizar([], AGORA)).toBe(true);
  });

  it('falta um: precisa', () => {
    expect(precisaAtualizar(todos(AGORA).slice(1), AGORA)).toBe(true);
  });

  it('todos com menos de 15 minutos: não precisa', () => {
    expect(precisaAtualizar(todos(AGORA - 14 * MIN), AGORA)).toBe(false);
  });

  it('o mais velho com mais de 15 minutos: precisa', () => {
    const lista = todos(AGORA);
    lista[2] = { id: 'ipca', buscadoEm: AGORA - 16 * MIN };
    expect(precisaAtualizar(lista, AGORA)).toBe(true);
  });

  it('relógio do aparelho voltou no tempo: precisa', () => {
    expect(precisaAtualizar(todos(AGORA + 60 * MIN), AGORA)).toBe(true);
  });
});
