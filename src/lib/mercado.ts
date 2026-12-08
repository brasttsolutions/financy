import type { DataISO, IdIndicador, Indicador } from '../db/tipos';
import { criarData, hojeISO } from './datas';

/*
 * Único lugar do app que acessa a internet (exceção declarada em docs/decisoes.md, Fase 8).
 * Só GET em URLs fixas de cotações públicas: nenhum dado do usuário sai do celular.
 * Chamado só pela tela Investir.
 */

export const URLS_INDICADORES: Record<IdIndicador, string> = {
  // Banco Central, SGS: 432 = meta da Selic (% a.a.), 4389 = CDI anualizado base 252 (% a.a.), 13522 = IPCA em 12 meses (%).
  selic: 'https://api.bcb.gov.br/dados/serie/bcdata.sgs.432/dados/ultimos/1?formato=json',
  cdi: 'https://api.bcb.gov.br/dados/serie/bcdata.sgs.4389/dados/ultimos/1?formato=json',
  ipca: 'https://api.bcb.gov.br/dados/serie/bcdata.sgs.13522/dados/ultimos/1?formato=json',
  dolar: 'https://economia.awesomeapi.com.br/json/last/USD-BRL',
  bitcoin:
    'https://api.coingecko.com/api/v3/simple/price?ids=bitcoin&vs_currencies=brl&include_24hr_change=true&include_last_updated_at=true',
};

const TEMPO_LIMITE_MS = 8_000;
const IDADE_MAXIMA_MS = 15 * 60_000;

export type Leitura = Pick<Indicador, 'valor' | 'variacao24h' | 'referencia'>;

/** O `fetch` do navegador, ou um falso nos testes. */
export type Buscar = (url: string, init: RequestInit) => Promise<Pick<Response, 'ok' | 'json'>>;

const buscarNaRede: Buscar = (url, init) => fetch(url, init);

function objeto(x: unknown): Record<string, unknown> | undefined {
  return typeof x === 'object' && x !== null && !Array.isArray(x) ? (x as Record<string, unknown>) : undefined;
}

/** Número finito vindo como número ou texto ("13.75"); qualquer outra coisa é `undefined`. */
function numero(x: unknown): number | undefined {
  if (typeof x === 'number') return Number.isFinite(x) ? x : undefined;
  if (typeof x === 'string' && /^-?\d+(\.\d+)?$/.test(x.trim())) return Number(x.trim());
  return undefined;
}

function centesimos(x: number): number {
  return Math.round(x * 100);
}

function dataValida(ano: number, mes: number, dia: number): DataISO | undefined {
  if (mes < 1 || mes > 12 || dia < 1 || dia > 31) return undefined;
  const data = criarData(ano, mes, dia);
  const d = new Date(Date.UTC(ano, mes - 1, dia));
  return d.getUTCMonth() === mes - 1 && d.getUTCDate() === dia ? data : undefined;
}

/** Banco Central (SGS): `[{"data":"09/12/2026","valor":"13.75"}]`. */
export function lerSerieBCB(json: unknown): Leitura | undefined {
  if (!Array.isArray(json) || json.length === 0) return undefined;
  const ultimo = objeto(json[json.length - 1]);
  const valor = numero(ultimo?.valor);
  const partes = typeof ultimo?.data === 'string' ? /^(\d{2})\/(\d{2})\/(\d{4})$/.exec(ultimo.data) : null;
  if (valor === undefined || valor < -100 || valor > 1000 || !partes) return undefined;
  const referencia = dataValida(Number(partes[3]), Number(partes[2]), Number(partes[1]));
  return referencia ? { valor: centesimos(valor), referencia } : undefined;
}

/** AwesomeAPI: `{"USDBRL":{"bid":"5.7034","pctChange":"0.765","create_date":"2026-12-04 19:07:09"}}`. */
export function lerDolar(json: unknown): Leitura | undefined {
  const cotacao = objeto(objeto(json)?.USDBRL);
  const preco = numero(cotacao?.bid);
  const partes = typeof cotacao?.create_date === 'string' ? /^(\d{4})-(\d{2})-(\d{2})/.exec(cotacao.create_date) : null;
  if (preco === undefined || preco <= 0 || !partes) return undefined;
  const referencia = dataValida(Number(partes[1]), Number(partes[2]), Number(partes[3]));
  if (!referencia) return undefined;
  const variacao = numero(cotacao?.pctChange);
  return { valor: centesimos(preco), ...(variacao !== undefined && { variacao24h: centesimos(variacao) }), referencia };
}

/** CoinGecko: `{"bitcoin":{"brl":246471,"brl_24h_change":-3.657,"last_updated_at":1796517383}}`. */
export function lerBitcoin(json: unknown): Leitura | undefined {
  const cotacao = objeto(objeto(json)?.bitcoin);
  const preco = numero(cotacao?.brl);
  const segundos = numero(cotacao?.last_updated_at);
  if (preco === undefined || preco <= 0 || segundos === undefined || segundos <= 0) return undefined;
  const variacao = numero(cotacao?.brl_24h_change);
  return {
    valor: centesimos(preco),
    ...(variacao !== undefined && { variacao24h: centesimos(variacao) }),
    referencia: hojeISO(new Date(segundos * 1000)),
  };
}

const LEITORES: Record<IdIndicador, (json: unknown) => Leitura | undefined> = {
  selic: lerSerieBCB,
  cdi: lerSerieBCB,
  ipca: lerSerieBCB,
  dolar: lerDolar,
  bitcoin: lerBitcoin,
};

async function buscarUm(id: IdIndicador, buscar: Buscar, agora: number, tempoLimiteMs: number): Promise<Indicador | undefined> {
  const controle = new AbortController();
  const relogio = setTimeout(() => controle.abort(), tempoLimiteMs);
  try {
    const resposta = await buscar(URLS_INDICADORES[id], {
      method: 'GET',
      credentials: 'omit',
      referrerPolicy: 'no-referrer',
      cache: 'no-store',
      signal: controle.signal,
    });
    if (!resposta.ok) return undefined;
    const leitura = LEITORES[id](await resposta.json());
    return leitura ? { id, ...leitura, buscadoEm: agora } : undefined;
  } catch {
    return undefined; // sem internet, tempo-limite, JSON inválido
  } finally {
    clearTimeout(relogio);
  }
}

/** Busca as 5 cotações em paralelo; cada fonte falha sozinha. */
export async function buscarIndicadores(
  buscar: Buscar = buscarNaRede,
  agora: number = Date.now(),
  tempoLimiteMs: number = TEMPO_LIMITE_MS,
): Promise<{ indicadores: Indicador[]; falhas: IdIndicador[] }> {
  const ids = Object.keys(URLS_INDICADORES) as IdIndicador[];
  const resultados = await Promise.all(ids.map((id) => buscarUm(id, buscar, agora, tempoLimiteMs)));
  return {
    indicadores: resultados.filter((r): r is Indicador => r !== undefined),
    falhas: ids.filter((_id, i) => resultados[i] === undefined),
  };
}

/** Falta algum valor ou o mais velho passou de 15 minutos (ou o relógio do aparelho voltou no tempo). */
export function precisaAtualizar(guardados: Pick<Indicador, 'id' | 'buscadoEm'>[], agora: number, idadeMaxMs = IDADE_MAXIMA_MS): boolean {
  const ids = Object.keys(URLS_INDICADORES) as IdIndicador[];
  return ids.some((id) => {
    const guardado = guardados.find((g) => g.id === id);
    return guardado === undefined || agora - guardado.buscadoEm > idadeMaxMs || guardado.buscadoEm > agora;
  });
}
