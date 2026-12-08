// No iPhone, o app instalado fica dias suspenso sem recarregar, e o navegador só procura versão nova
// quando abre uma página. Por isso o app também procura ao voltar para a tela, no máximo de hora em hora.

export const INTERVALO_PROCURA_MS = 60 * 60 * 1000;

/** Procurar versão nova agora? `ultimaMs`: quando procurou da última vez (undefined: nunca). */
export function deveProcurarAtualizacao(ultimaMs: number | undefined, agoraMs: number, online: boolean): boolean {
  if (!online) return false;
  if (ultimaMs === undefined || agoraMs < ultimaMs) return true;
  return agoraMs - ultimaMs >= INTERVALO_PROCURA_MS;
}
