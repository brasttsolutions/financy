import { describe, expect, test } from 'vitest';
import type { RegraCiclo } from '../db/tipos';
import { cicloDe, inicioCiclo, inicioCicloPrevisto } from './ciclo';

const QUINTO_DIA_UTIL: RegraCiclo = { tipo: 'diaUtil', n: 5, sabadoConta: true, antecipacaoMaxDias: 7 };

describe('mês calendário', () => {
  test.each([
    ['2026-02-15', '2026-02-01', '2026-02-28', 28],
    ['2028-02-10', '2028-02-01', '2028-02-29', 29],
    ['2026-04-10', '2026-04-01', '2026-04-30', 30],
    ['2026-01-10', '2026-01-01', '2026-01-31', 31],
  ])('%s está no ciclo %s a %s (%i dias)', (data, inicio, fim, dias) => {
    expect(cicloDe(data, { tipo: 'calendario' })).toEqual({ inicio, fim, dias });
  });
});

describe('dia fixo', () => {
  test('dia 31 em fevereiro vira o último dia do mês', () => {
    expect(inicioCicloPrevisto(2026, 2, { tipo: 'diaFixo', dia: 31 })).toBe('2026-02-28');
  });

  test('dia 31: em março o ciclo vai de 28/02 a 30/03', () => {
    expect(cicloDe('2026-03-15', { tipo: 'diaFixo', dia: 31 })).toEqual({ inicio: '2026-02-28', fim: '2026-03-30', dias: 31 });
  });

  test('dia 5: 04/12 ainda está no ciclo que começou em 05/11', () => {
    expect(cicloDe('2026-12-04', { tipo: 'diaFixo', dia: 5 })).toEqual({ inicio: '2026-11-05', fim: '2026-12-04', dias: 30 });
  });
});

describe('5º dia útil (sábado conta)', () => {
  test('sem salário recebido, 04/12 está no ciclo de 07/11 a 04/12', () => {
    expect(cicloDe('2026-12-04', QUINTO_DIA_UTIL)).toEqual({ inicio: '2026-11-07', fim: '2026-12-04', dias: 28 });
  });

  test('no primeiro dia do ciclo', () => {
    expect(cicloDe('2026-11-07', QUINTO_DIA_UTIL).inicio).toBe('2026-11-07');
  });

  test('dia 1 do mês, antes do 5º dia útil, ainda é o ciclo anterior', () => {
    expect(cicloDe('2026-12-01', QUINTO_DIA_UTIL)).toEqual({ inicio: '2026-11-07', fim: '2026-12-04', dias: 28 });
  });

  test('salário recebido em 04/12 (antes do 5º dia útil) antecipa o ciclo', () => {
    expect(cicloDe('2026-12-04', QUINTO_DIA_UTIL, { recebimentosSalario: ['2026-12-04'] })).toEqual({
      inicio: '2026-12-04',
      fim: '2027-01-06',
      dias: 34,
    });
  });

  test('o recebimento antecipado encurta o ciclo anterior', () => {
    expect(cicloDe('2026-12-03', QUINTO_DIA_UTIL, { recebimentosSalario: ['2026-12-04'] })).toEqual({
      inicio: '2026-11-07',
      fim: '2026-12-03',
      dias: 27,
    });
  });

  test('recebimento exatamente 7 dias antes ainda antecipa', () => {
    expect(inicioCiclo(2026, 12, QUINTO_DIA_UTIL, { recebimentosSalario: ['2026-11-28'] })).toBe('2026-11-28');
  });

  test('recebimento 8 dias antes do previsto é ignorado', () => {
    expect(inicioCiclo(2026, 12, QUINTO_DIA_UTIL, { recebimentosSalario: ['2026-11-27'] })).toBe('2026-12-05');
  });

  test('recebimento no próprio 5º dia útil ou depois não muda o início', () => {
    expect(inicioCiclo(2026, 12, QUINTO_DIA_UTIL, { recebimentosSalario: ['2026-12-05', '2026-12-07'] })).toBe('2026-12-05');
  });

  test('sem contar sábado, o ciclo de novembro começa na segunda 09/11', () => {
    expect(inicioCicloPrevisto(2026, 11, { ...QUINTO_DIA_UTIL, sabadoConta: false })).toBe('2026-11-09');
  });

  test('feriado local empurra o início do ciclo', () => {
    expect(inicioCicloPrevisto(2026, 12, QUINTO_DIA_UTIL, [{ nome: 'Local', data: '2026-12-03' }])).toBe('2026-12-07');
  });
});

describe('antecipação que cai no mês anterior', () => {
  test('salário de janeiro recebido em 31/12 faz o ciclo novo começar em 31/12', () => {
    expect(cicloDe('2026-12-31', QUINTO_DIA_UTIL, { recebimentosSalario: ['2026-12-31'] })).toEqual({
      inicio: '2026-12-31',
      fim: '2027-02-04',
      dias: 36,
    });
  });

  test('o ciclo de dezembro termina em 30/12', () => {
    expect(cicloDe('2026-12-30', QUINTO_DIA_UTIL, { recebimentosSalario: ['2026-12-31'] })).toEqual({
      inicio: '2026-12-05',
      fim: '2026-12-30',
      dias: 26,
    });
  });
});
