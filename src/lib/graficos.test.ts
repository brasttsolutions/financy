import { describe, expect, test } from 'vitest';
import { escalaBonita, rotulosDoEixo } from './graficos';

describe('escalaBonita', () => {
  test('passos redondos a partir de zero', () => {
    expect(escalaBonita(0, 230500)).toEqual({ min: 0, max: 300000, ticks: [0, 100000, 200000, 300000] });
  });

  test('tudo zero: escala mínima, sem NaN', () => {
    expect(escalaBonita(0, 0)).toEqual({ min: 0, max: 1000, ticks: [0, 500, 1000] });
  });

  test('valores negativos passam pelo zero', () => {
    expect(escalaBonita(-50000, 120000).ticks).toEqual([-50000, 0, 50000, 100000, 150000]);
  });

  test('valor constante abre uma faixa em volta', () => {
    expect(escalaBonita(500000, 500000)).toEqual({
      min: 450000,
      max: 550000,
      ticks: [450000, 475000, 500000, 525000, 550000],
    });
  });

  test('passos sempre em reais inteiros', () => {
    for (const t of escalaBonita(0, 300).ticks) expect(t % 100).toBe(0);
  });
});

describe('rotulosDoEixo', () => {
  test('em reais inteiros abaixo de R$ 10 mil', () => {
    expect(rotulosDoEixo([-50000, 0, 50000, 100000, 150000])).toEqual([
      '−R$ 500',
      'R$ 0',
      'R$ 500',
      'R$ 1.000',
      'R$ 1.500',
    ]);
  });

  test('em "mil" quando o eixo chega a R$ 10 mil', () => {
    expect(rotulosDoEixo([0, 250000, 500000, 750000, 1000000])).toEqual(['R$ 0', 'R$ 2,5 mil', 'R$ 5 mil', 'R$ 7,5 mil', 'R$ 10 mil']);
  });
});
