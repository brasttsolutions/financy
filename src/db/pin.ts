import { gerarSalt, hashDoPin, pinValido } from '../lib/pin';
import type { FinancyDB } from './db';

/** Liga o bloqueio com este PIN (troca o anterior, se houver). */
export async function definirPin(db: FinancyDB, pin: string): Promise<void> {
  if (!pinValido(pin)) throw new Error('O PIN precisa ter de 4 a 6 números.');
  const pinSalt = gerarSalt();
  const pinHash = await hashDoPin(pin, pinSalt);
  await db.config.update(1, { pinAtivo: true, pinHash, pinSalt, pinDigitos: pin.length });
}

export async function removerPin(db: FinancyDB): Promise<void> {
  await db.config.update(1, { pinAtivo: false, pinHash: undefined, pinSalt: undefined, pinDigitos: undefined });
}
