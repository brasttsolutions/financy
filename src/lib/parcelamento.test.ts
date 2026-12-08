import { describe, expect, test } from 'vitest';
import { datasDasParcelas, dividirEmParcelas, textoParcelas } from './parcelamento';

/** Intl usa espaço inquebrável depois do "R$". */
const nbsp = (s: string) => s.replace(/ /g, ' ');

describe('dividirEmParcelas', () => {
  test('divisão exata', () => {
    expect(dividirEmParcelas(100000, 10)).toEqual(Array(10).fill(10000));
  });

  test('o centavo que sobra vai na 1ª parcela, e a soma bate com o total', () => {
    const parcelas = dividirEmParcelas(100000, 3);
    expect(parcelas).toEqual([33334, 33333, 33333]);
    expect(parcelas.reduce((a, b) => a + b, 0)).toBe(100000);
  });

  test('resto maior que um centavo também fica na 1ª', () => {
    expect(dividirEmParcelas(1007, 4)).toEqual([254, 251, 251, 251]);
  });
});

describe('datasDasParcelas', () => {
  test('10× aparecem em 10 meses seguidos, no mesmo dia', () => {
    const datas = datasDasParcelas('2026-12-04', 10);
    expect(datas).toHaveLength(10);
    expect(datas[0]).toBe('2026-12-04');
    expect(datas[1]).toBe('2027-01-04');
    expect(datas[9]).toBe('2027-09-04');
    expect(new Set(datas.map((d) => d.slice(0, 7))).size).toBe(10);
  });

  test('dia 31 cai no último dia dos meses mais curtos, sem perder o dia nos seguintes', () => {
    expect(datasDasParcelas('2026-01-31', 4)).toEqual(['2026-01-31', '2026-02-28', '2026-03-31', '2026-04-30']);
    expect(datasDasParcelas('2028-01-30', 2)).toEqual(['2028-01-30', '2028-02-29']);
  });
});

describe('textoParcelas', () => {
  test('parcelas iguais', () => {
    expect(nbsp(textoParcelas(100000, 10))).toBe('10× de R$ 100,00');
  });

  test('1ª parcela maior', () => {
    expect(nbsp(textoParcelas(100000, 3))).toBe('1ª de R$ 333,34 + 2× de R$ 333,33');
  });
});
