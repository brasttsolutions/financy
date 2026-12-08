import { describe, expect, test } from 'vitest';
import { mesmoNome, moverNaOrdem } from './ordem';

describe('moverNaOrdem', () => {
  const itens = [
    { id: 7, ordem: 0 },
    { id: 3, ordem: 5 },
    { id: 9, ordem: 6 },
  ];

  test('troca com o vizinho e numera de novo, de 0 em diante', () => {
    expect(moverNaOrdem(itens, 9, -1)).toEqual([
      { id: 7, ordem: 0 },
      { id: 9, ordem: 1 },
      { id: 3, ordem: 2 },
    ]);
    expect(moverNaOrdem(itens, 7, 1)).toEqual([
      { id: 3, ordem: 0 },
      { id: 7, ordem: 1 },
      { id: 9, ordem: 2 },
    ]);
  });

  test('o primeiro não sobe, o último não desce, id desconhecido não muda nada', () => {
    const intacta = [
      { id: 7, ordem: 0 },
      { id: 3, ordem: 1 },
      { id: 9, ordem: 2 },
    ];
    expect(moverNaOrdem(itens, 7, -1)).toEqual(intacta);
    expect(moverNaOrdem(itens, 9, 1)).toEqual(intacta);
    expect(moverNaOrdem(itens, 42, 1)).toEqual(intacta);
  });
});

describe('mesmoNome', () => {
  test('ignora maiúsculas, acentos e espaços nas pontas', () => {
    expect(mesmoNome(' Saúde ', 'saude')).toBe(true);
    expect(mesmoNome('Lazer', 'Lazeres')).toBe(false);
  });
});
