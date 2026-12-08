import type { Config } from '../db/tipos';

// PIN do app: "proteção simples" contra quem pega o celular desbloqueado. Fica só o hash
// (SHA-256 de "salt:pin") no banco; o PIN nunca é guardado nem vai no backup.

export function pinValido(pin: string): boolean {
  return /^[0-9]{4,6}$/.test(pin);
}

function hexDe(bytes: Uint8Array): string {
  return Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
}

/** 16 bytes aleatórios em hexadecimal. */
export function gerarSalt(): string {
  return hexDe(crypto.getRandomValues(new Uint8Array(16)));
}

export async function hashDoPin(pin: string, salt: string): Promise<string> {
  const resumo = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(`${salt}:${pin}`));
  return hexDe(new Uint8Array(resumo));
}

export async function conferirPin(pin: string, config: Pick<Config, 'pinHash' | 'pinSalt'>): Promise<boolean> {
  if (config.pinHash === undefined || config.pinSalt === undefined) return false;
  return (await hashDoPin(pin, config.pinSalt)) === config.pinHash;
}

// Tentativas erradas: guardadas fora do banco, para sobreviver a recarregar a página.

export type Armazenamento = Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>;

export interface Tentativas {
  erros: number;
  /** Epoch em ms até quando o teclado fica travado (0: livre). */
  bloqueadoAte: number;
}

const CHAVE_TENTATIVAS = 'financy-pin-tentativas';
const ERROS_SEM_ESPERA = 4;
const PRIMEIRA_ESPERA_MS = 30_000;
const ESPERA_MAXIMA_MS = 15 * 60_000;

/** Quanto esperar depois do erro número `erros`: nada até o 4º; depois 30 s, dobrando, até 15 min. */
export function esperaMs(erros: number): number {
  if (erros <= ERROS_SEM_ESPERA) return 0;
  return Math.min(PRIMEIRA_ESPERA_MS * 2 ** (erros - ERROS_SEM_ESPERA - 1), ESPERA_MAXIMA_MS);
}

export function lerTentativas(armazenamento: Armazenamento = localStorage): Tentativas {
  try {
    const lido: unknown = JSON.parse(armazenamento.getItem(CHAVE_TENTATIVAS) ?? 'null');
    if (typeof lido === 'object' && lido !== null) {
      const { erros, bloqueadoAte } = lido as Record<string, unknown>;
      if (typeof erros === 'number' && typeof bloqueadoAte === 'number') return { erros, bloqueadoAte };
    }
  } catch {
    // registro estragado: conta como nenhum erro
  }
  return { erros: 0, bloqueadoAte: 0 };
}

export function registrarErro(agora: number, armazenamento: Armazenamento = localStorage): Tentativas {
  const erros = lerTentativas(armazenamento).erros + 1;
  const espera = esperaMs(erros);
  const tentativas = { erros, bloqueadoAte: espera > 0 ? agora + espera : 0 };
  armazenamento.setItem(CHAVE_TENTATIVAS, JSON.stringify(tentativas));
  return tentativas;
}

export function zerarTentativas(armazenamento: Armazenamento = localStorage): void {
  armazenamento.removeItem(CHAVE_TENTATIVAS);
}

/** Tempo em segundo plano depois do qual o app volta a pedir o PIN. */
export const TEMPO_PARA_BLOQUEAR_MS = 60_000;

export function precisaBloquear(escondidoDesde: number | undefined, agora: number): boolean {
  return escondidoDesde !== undefined && agora - escondidoDesde >= TEMPO_PARA_BLOQUEAR_MS;
}

/** Tempo de espera que falta, para a tela: "30 s", "1 min 30 s", "15 min". */
export function textoEspera(ms: number): string {
  const total = Math.ceil(ms / 1000);
  const minutos = Math.floor(total / 60);
  const segundos = total % 60;
  if (minutos === 0) return `${segundos} s`;
  return segundos === 0 ? `${minutos} min` : `${minutos} min ${segundos} s`;
}
