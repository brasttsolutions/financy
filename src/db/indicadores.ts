import { buscarIndicadores, type Buscar } from '../lib/mercado';
import type { FinancyDB } from './db';
import type { IdIndicador, Indicador } from './tipos';

export function lerIndicadores(db: FinancyDB): Promise<Indicador[]> {
  return db.indicadores.toArray();
}

/** Busca as cotações e guarda só as que vieram: quem falhou mantém o último valor. */
export async function atualizarIndicadores(db: FinancyDB, buscar?: Buscar, agora?: number): Promise<{ falhas: IdIndicador[] }> {
  const { indicadores, falhas } = await buscarIndicadores(buscar, agora);
  if (indicadores.length > 0) await db.indicadores.bulkPut(indicadores);
  return { falhas };
}
