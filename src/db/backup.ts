import { montarBackup, type Backup, type TabelasBackup } from '../lib/backup';
import { semear, TABELAS_DO_USUARIO, VERSAO_BANCO, type FinancyDB } from './db';
import type { Config } from './tipos';

// Backup no banco: ler tudo, trocar tudo (numa transação só) e apagar tudo.

/** Lê as tabelas do usuário de uma vez (mesma fotografia) e monta o arquivo. */
export async function exportarBackup(db: FinancyDB, agora: Date = new Date()): Promise<Backup> {
  const tabelas = await db.transaction('r', [...TABELAS_DO_USUARIO], async () => {
    const [contas, categorias, transacoes, recorrencias, metas, feriados, config] = await Promise.all([
      db.contas.toArray(),
      db.categorias.toArray(),
      db.transacoes.toArray(),
      db.recorrencias.toArray(),
      db.metas.toArray(),
      db.feriados.toArray(),
      db.config.toArray(),
    ]);
    return { contas, categorias, transacoes, recorrencias, metas, feriados, config } satisfies TabelasBackup;
  });
  return montarBackup(tabelas, VERSAO_BANCO, agora);
}

export async function marcarBackupFeito(db: FinancyDB, agora: Date = new Date()): Promise<void> {
  await db.config.update(1, { ultimoBackupEm: agora.getTime() });
}

/** O que há no aparelho, para a prévia da importação. */
export async function contarDados(db: FinancyDB): Promise<{ lancamentos: number; contas: number; contasFixas: number; metas: number }> {
  const [lancamentos, contas, contasFixas, metas] = await Promise.all([db.transacoes.count(), db.contas.count(), db.recorrencias.count(), db.metas.count()]);
  return { lancamentos, contas, contasFixas, metas };
}

function pinDoAparelho(config: Config | undefined): Pick<Config, 'pinAtivo' | 'pinHash' | 'pinSalt' | 'pinDigitos'> {
  const pin: Pick<Config, 'pinAtivo' | 'pinHash' | 'pinSalt' | 'pinDigitos'> = { pinAtivo: config?.pinAtivo ?? false };
  if (config?.pinHash !== undefined) pin.pinHash = config.pinHash;
  if (config?.pinSalt !== undefined) pin.pinSalt = config.pinSalt;
  if (config?.pinDigitos !== undefined) pin.pinDigitos = config.pinDigitos;
  return pin;
}

/**
 * Troca todos os dados do aparelho pelos do backup (já validado por `lerBackup`), mantendo os ids.
 * Tudo numa transação: se algo falhar, nada muda. O PIN continua o deste aparelho.
 */
export async function importarBackup(db: FinancyDB, backup: Backup): Promise<void> {
  const { tabelas } = backup;
  await db.transaction('rw', [...TABELAS_DO_USUARIO], async () => {
    const pin = pinDoAparelho(await db.config.get(1));
    await Promise.all(TABELAS_DO_USUARIO.map((t) => db.table(t).clear()));
    await db.contas.bulkAdd(tabelas.contas);
    await db.categorias.bulkAdd(tabelas.categorias);
    await db.transacoes.bulkAdd(tabelas.transacoes);
    await db.recorrencias.bulkAdd(tabelas.recorrencias);
    await db.metas.bulkAdd(tabelas.metas);
    await db.feriados.bulkAdd(tabelas.feriados);
    const config = tabelas.config[0];
    if (!config) throw new Error('Backup sem configurações');
    await db.config.add({ ...config, ...pin, onboardingConcluido: true, ultimoBackupEm: Date.parse(backup.exportadoEm) });
  });
}

/** Volta ao estado de um app recém-instalado (o primeiro uso aparece de novo). */
export async function apagarTudo(db: FinancyDB): Promise<void> {
  await db.transaction('rw', [...TABELAS_DO_USUARIO, 'indicadores'], async (tx) => {
    await Promise.all([...TABELAS_DO_USUARIO, 'indicadores'].map((t) => db.table(t).clear()));
    await semear(tx);
  });
}
