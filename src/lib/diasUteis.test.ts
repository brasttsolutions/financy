import { describe, expect, test } from 'vitest';
import { criarCalendario, enesimoDiaUtil, feriadosNacionais, pascoa, proximoDiaUtil } from './diasUteis';

describe('pascoa', () => {
  test.each([
    [2024, '2024-03-31'],
    [2025, '2025-04-20'],
    [2026, '2026-04-05'],
    [2027, '2027-03-28'],
    [2038, '2038-04-25'],
  ])('Páscoa de %i é %s', (ano, data) => {
    expect(pascoa(ano)).toBe(data);
  });
});

describe('feriadosNacionais', () => {
  test('Sexta-feira Santa de 2026 é 03/04', () => {
    expect(feriadosNacionais(2026).map((f) => f.data)).toContain('2026-04-03');
  });

  test('tem os 10 feriados nacionais de 2026', () => {
    expect(feriadosNacionais(2026).map((f) => f.data)).toEqual([
      '2026-01-01',
      '2026-04-03',
      '2026-04-21',
      '2026-05-01',
      '2026-09-07',
      '2026-10-12',
      '2026-11-02',
      '2026-11-15',
      '2026-11-20',
      '2026-12-25',
    ]);
  });

  test('20/11 (Consciência Negra) vale a partir de 2024', () => {
    expect(feriadosNacionais(2024).map((f) => f.data)).toContain('2024-11-20');
  });

  test('20/11 não é feriado nacional em 2023', () => {
    expect(feriadosNacionais(2023).map((f) => f.data)).not.toContain('2023-11-20');
  });
});

describe('calendário de salário (sábado conta)', () => {
  const salario = criarCalendario('salario');

  test('sábado é dia útil', () => {
    expect(salario.ehDiaUtil('2026-12-05')).toBe(true);
  });

  test('domingo não é dia útil', () => {
    expect(salario.ehDiaUtil('2026-12-06')).toBe(false);
  });

  test('feriado nacional não é dia útil', () => {
    expect(salario.ehDiaUtil('2026-11-02')).toBe(false);
  });

  test.each([
    [2026, 11, '2026-11-07'], // 02/11 Finados; sábado 07 é o 5º
    [2026, 12, '2026-12-05'], // sexta 04 é o 4º, sábado 05 é o 5º
    [2026, 4, '2026-04-07'], // Sexta-feira Santa em 03/04
    [2027, 1, '2027-01-07'], // 01/01 feriado, sábado 02 conta
    [2025, 3, '2025-03-06'], // Carnaval não é feriado nacional para salário
  ])('5º dia útil de %i/%i é %s', (ano, mes, data) => {
    expect(enesimoDiaUtil(ano, mes, 5, salario)).toBe(data);
  });

  test('sem contar sábado, o 5º dia útil de nov/2026 é segunda 09', () => {
    const semSabado = criarCalendario('salario', { sabadoUtil: false });
    expect(enesimoDiaUtil(2026, 11, 5, semSabado)).toBe('2026-11-09');
  });

  test('feriado local de um ano só empurra o 5º dia útil', () => {
    const comLocal = criarCalendario('salario', { feriadosLocais: [{ nome: 'Local', data: '2026-12-03' }] });
    expect(enesimoDiaUtil(2026, 12, 5, comLocal)).toBe('2026-12-07');
  });

  test('feriado local anual vale em todos os anos', () => {
    const comLocal = criarCalendario('salario', { feriadosLocais: [{ nome: 'Aniversário da cidade', mesDia: '12-03' }] });
    expect(comLocal.ehDiaUtil('2026-12-03')).toBe(false);
    expect(comLocal.ehDiaUtil('2027-12-03')).toBe(false);
  });
});

describe('calendário bancário (vencimento de boletos)', () => {
  const banco = criarCalendario('bancario');

  test('sábado não é dia útil bancário', () => {
    expect(banco.ehDiaUtil('2026-12-05')).toBe(false);
  });

  test.each([
    ['2026-11-07', '2026-11-09'], // sábado → segunda
    ['2026-11-15', '2026-11-16'], // domingo e feriado → segunda
    ['2027-02-08', '2027-02-10'], // segunda e terça de Carnaval → quarta de Cinzas
    ['2026-06-04', '2026-06-05'], // Corpus Christi → sexta
    ['2026-12-04', '2026-12-04'], // já é dia útil
  ])('boleto que vence em %s pode ser pago até %s', (vencimento, limite) => {
    expect(proximoDiaUtil(vencimento, banco)).toBe(limite);
  });
});
