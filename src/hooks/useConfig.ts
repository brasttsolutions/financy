import { useLiveQuery } from 'dexie-react-hooks';
import { db } from '../db/db';
import type { Config } from '../db/tipos';

/** Config atual (reativa). `undefined` enquanto o banco carrega. */
export function useConfig(): Config | undefined {
  return useLiveQuery(() => db.config.get(1));
}

export async function atualizarConfig(parcial: Partial<Omit<Config, 'id'>>): Promise<void> {
  await db.config.update(1, parcial);
}
