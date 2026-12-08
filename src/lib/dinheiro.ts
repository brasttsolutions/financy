import type { Centavos } from '../db/tipos';

const formatador = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' });

/** Formata centavos inteiros como moeda brasileira (ex.: 1250 → "R$ 12,50"). */
export function formatarBRL(centavos: Centavos): string {
  return formatador.format(centavos / 100);
}

const formatadorValor = new Intl.NumberFormat('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 });

/** Só o número, sem "R$" (o símbolo fica fora do campo de valor): 1250 → "12,50". */
export function formatarValor(centavos: Centavos): string {
  return formatadorValor.format(centavos / 100);
}

/**
 * Máscara de moeda que digita da direita para a esquerda: usa só os dígitos do texto.
 * "1250" → 1250 (R$ 12,50). Limita a `maxDigitos` para não passar de R$ 999.999.999,99.
 */
export function centavosDoTexto(texto: string, maxDigitos = 11): Centavos {
  const digitos = texto.replace(/\D/g, '').replace(/^0+/, '').slice(0, maxDigitos);
  return digitos === '' ? 0 : Number.parseInt(digitos, 10);
}
