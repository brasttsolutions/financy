/** Chaves de ícone das categorias. O desenho de cada uma está em src/components/IconeCategoria.tsx. */
export const CHAVES_ICONE = [
  'casa',
  'carrinho',
  'talheres',
  'onibus',
  'remedio',
  'livro',
  'controle',
  'tv',
  'sacola',
  'lampada',
  'pata',
  'presente',
  'recibo',
  'caixa',
  'maleta',
  'notebook',
  'grafico',
  'devolver',
  'moedas',
] as const;

export type ChaveIcone = (typeof CHAVES_ICONE)[number];

export function ehChaveIcone(valor: string): valor is ChaveIcone {
  return (CHAVES_ICONE as readonly string[]).includes(valor);
}

/** Emojis do seed antigo (bancos até a versão 2) → chave do ícone. */
export const ICONE_DO_EMOJI: Readonly<Record<string, ChaveIcone>> = {
  '🏠': 'casa',
  '🛒': 'carrinho',
  '🍔': 'talheres',
  '🚌': 'onibus',
  '💊': 'remedio',
  '📚': 'livro',
  '🎮': 'controle',
  '📺': 'tv',
  '🛍️': 'sacola',
  '💡': 'lampada',
  '🐾': 'pata',
  '🎁': 'presente',
  '🧾': 'recibo',
  '📦': 'caixa',
  '💼': 'maleta',
  '💻': 'notebook',
  '📈': 'grafico',
  '↩️': 'devolver',
  '💰': 'moedas',
};
