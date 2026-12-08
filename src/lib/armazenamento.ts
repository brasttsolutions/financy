type ArmazenamentoNavegador = Pick<StorageManager, 'persist' | 'persisted'>;

function storageDoNavegador(): ArmazenamentoNavegador | undefined {
  return typeof navigator !== 'undefined' && 'storage' in navigator ? navigator.storage : undefined;
}

/**
 * Pede ao navegador para não apagar os dados do app quando faltar espaço.
 * Retorna `true` se o armazenamento ficou (ou já estava) persistente.
 */
export async function pedirArmazenamentoPersistente(
  storage: ArmazenamentoNavegador | undefined = storageDoNavegador(),
): Promise<boolean> {
  if (!storage) return false;
  if (await storage.persisted()) return true;
  return storage.persist();
}
