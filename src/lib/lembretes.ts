const DIA_MS = 86_400_000;
const INTERVALO_BACKUP_MS = 7 * DIA_MS;

/**
 * Lembrar do backup: há lançamentos e o último backup (ou, se nunca houve, o primeiro lançamento)
 * foi há mais de 7 dias. "Depois" adia até `adiadoAte`.
 */
export function precisaLembrarBackup(
  ultimoBackupEm: number | undefined,
  primeiroLancamentoEm: number | undefined,
  agora: number,
  adiadoAte?: number,
): boolean {
  if (primeiroLancamentoEm === undefined) return false;
  if (adiadoAte !== undefined && agora < adiadoAte) return false;
  return agora - (ultimoBackupEm ?? primeiroLancamentoEm) > INTERVALO_BACKUP_MS;
}

export function textoLembreteBackup(ultimoBackupEm: number | undefined, agora: number): string {
  if (ultimoBackupEm === undefined) return 'Você ainda não fez nenhum backup.';
  const dias = Math.floor((agora - ultimoBackupEm) / DIA_MS);
  return `Seu último backup foi há ${dias} dias.`;
}

const CHAVE_ADIADO = 'financy-lembrete-backup-adiado-ate';

export function lerAdiamentoBackup(): number | undefined {
  const valor = Number(localStorage.getItem(CHAVE_ADIADO));
  return Number.isFinite(valor) && valor > 0 ? valor : undefined;
}

/** "Depois": volta a lembrar em 1 dia. */
export function adiarLembreteBackup(agora: number): void {
  localStorage.setItem(CHAVE_ADIADO, String(agora + DIA_MS));
}
