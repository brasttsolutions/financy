// Listas que a pessoa ordena (contas, categorias) e nomes que não podem se repetir.

/** Move o item uma posição (−1 sobe, 1 desce) e devolve a lista inteira com a ordem de 0 em diante. */
export function moverNaOrdem<T extends { id: number; ordem: number }>(itens: readonly T[], id: number, direcao: -1 | 1): T[] {
  const lista = [...itens].sort((a, b) => a.ordem - b.ordem);
  const i = lista.findIndex((item) => item.id === id);
  const j = i + direcao;
  if (i >= 0 && j >= 0 && j < lista.length) [lista[i], lista[j]] = [lista[j]!, lista[i]!];
  return lista.map((item, ordem) => ({ ...item, ordem }));
}

function normalizar(nome: string): string {
  return nome.trim().normalize('NFD').replace(/\p{Diacritic}/gu, '').toLocaleLowerCase('pt-BR');
}

export function mesmoNome(a: string, b: string): boolean {
  return normalizar(a) === normalizar(b);
}
