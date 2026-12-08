import type { PreferenciaTema } from '../db/tipos';

export type TemaAplicado = 'claro' | 'escuro';

/** Cor da barra de status / fundo do app em cada tema (igual a `--color-fundo` no CSS). */
export const COR_FUNDO: Record<TemaAplicado, string> = {
  claro: '#f4f4ef',
  escuro: '#0e100f',
};

/** A escolha manual vence o sistema; `auto` segue o sistema. */
export function resolverTema(preferencia: PreferenciaTema, sistemaEscuro: boolean): TemaAplicado {
  if (preferencia === 'auto') return sistemaEscuro ? 'escuro' : 'claro';
  return preferencia;
}
