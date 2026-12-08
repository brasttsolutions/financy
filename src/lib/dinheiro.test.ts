import { describe, expect, test } from 'vitest';
import { centavosDoTexto, formatarBRL, formatarValor } from './dinheiro';

const NBSP = ' ';

describe('formatarBRL', () => {
  test.each([
    [1250, `R$${NBSP}12,50`],
    [0, `R$${NBSP}0,00`],
    [123456789, `R$${NBSP}1.234.567,89`],
    [-500, `-R$${NBSP}5,00`],
  ])('%i centavos → %s', (centavos, texto) => {
    expect(formatarBRL(centavos)).toBe(texto);
  });
});

describe('formatarValor (sem o símbolo, para o campo de valor)', () => {
  test.each([
    [1250, '12,50'],
    [0, '0,00'],
    [5, '0,05'],
    [123456789, '1.234.567,89'],
  ])('%i centavos → %s', (centavos, texto) => {
    expect(formatarValor(centavos)).toBe(texto);
  });

  test('o texto formatado volta ao mesmo valor pela máscara', () => {
    expect(centavosDoTexto(formatarValor(123456789))).toBe(123456789);
  });

  test('colar um valor com símbolo continua funcionando', () => {
    expect(centavosDoTexto('R$ 12,50')).toBe(1250);
  });
});

describe('centavosDoTexto (máscara da direita para a esquerda)', () => {
  test('digitar 1, 2, 5, 0 vira R$ 12,50', () => {
    expect(centavosDoTexto('1250')).toBe(1250);
  });

  test('um dígito a mais no fim do valor formatado empurra para a esquerda', () => {
    expect(centavosDoTexto(`R$${NBSP}12,505`)).toBe(12505);
  });

  test('apagar o último dígito volta uma casa', () => {
    expect(centavosDoTexto(`R$${NBSP}12,5`)).toBe(125);
  });

  test('zeros à esquerda e texto sem dígitos viram zero', () => {
    expect(centavosDoTexto(`R$${NBSP}0,0`)).toBe(0);
    expect(centavosDoTexto('abc')).toBe(0);
  });

  test('limita a 11 dígitos (até R$ 999.999.999,99)', () => {
    expect(centavosDoTexto('1234567890123')).toBe(12345678901);
  });
});
