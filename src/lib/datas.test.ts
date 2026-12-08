import { describe, expect, test } from 'vitest';
import {
  criarData,
  diaDaSemana,
  diaSemanaCurto,
  diferencaEmDias,
  formatarDataBR,
  formatarDataLonga,
  formatarDiaMesCurto,
  hojeISO,
  inicioDaSemana,
  maiorData,
  menorData,
  nomeDiaSemana,
  partesData,
  rotuloDia,
  somarDias,
  somarMeses,
  ultimoDiaDoMes,
} from './datas';

describe('hojeISO', () => {
  test('usa o fuso de São Paulo: 02:30 UTC de 05/12 ainda é 04/12', () => {
    expect(hojeISO(new Date('2026-12-05T02:30:00Z'))).toBe('2026-12-04');
  });

  test('03:00 UTC de 05/12 já é 05/12 em São Paulo', () => {
    expect(hojeISO(new Date('2026-12-05T03:00:00Z'))).toBe('2026-12-05');
  });
});

describe('criarData e partesData', () => {
  test('preenche com zeros', () => {
    expect(criarData(2026, 3, 7)).toBe('2026-03-07');
  });

  test('separa ano, mês e dia', () => {
    expect(partesData('2027-01-06')).toEqual({ ano: 2027, mes: 1, dia: 6 });
  });
});

describe('somarDias', () => {
  test('cruza fevereiro de ano bissexto', () => {
    expect(somarDias('2028-02-28', 1)).toBe('2028-02-29');
  });

  test('cruza a virada do ano', () => {
    expect(somarDias('2026-12-31', 1)).toBe('2027-01-01');
  });

  test('aceita dias negativos', () => {
    expect(somarDias('2026-03-01', -1)).toBe('2026-02-28');
  });
});

describe('diferencaEmDias', () => {
  test('conta os dias entre duas datas', () => {
    expect(diferencaEmDias('2026-12-04', '2027-01-06')).toBe(33);
  });

  test('é negativa quando a segunda data vem antes', () => {
    expect(diferencaEmDias('2026-12-04', '2026-12-01')).toBe(-3);
  });
});

describe('diaDaSemana', () => {
  test('04/12/2026 é sexta-feira', () => {
    expect(diaDaSemana('2026-12-04')).toBe(5);
  });

  test('06/12/2026 é domingo', () => {
    expect(diaDaSemana('2026-12-06')).toBe(0);
  });
});

describe('ultimoDiaDoMes', () => {
  test.each([
    [2026, 2, 28],
    [2028, 2, 29],
    [2100, 2, 28],
    [2000, 2, 29],
    [2026, 4, 30],
    [2026, 12, 31],
  ])('%i/%i termina no dia %i', (ano, mes, dia) => {
    expect(ultimoDiaDoMes(ano, mes)).toBe(dia);
  });
});

describe('somarMeses', () => {
  test('avança para o ano seguinte', () => {
    expect(somarMeses(2026, 12, 1)).toEqual({ ano: 2027, mes: 1 });
  });

  test('volta para o ano anterior', () => {
    expect(somarMeses(2027, 1, -1)).toEqual({ ano: 2026, mes: 12 });
  });

  test('avança vários meses', () => {
    expect(somarMeses(2026, 3, 10)).toEqual({ ano: 2027, mes: 1 });
  });
});

describe('inicioDaSemana', () => {
  test('semana começando na segunda: domingo 06/12 pertence à semana de 30/11', () => {
    expect(inicioDaSemana('2026-12-06', 1)).toBe('2026-11-30');
  });

  test('semana começando no domingo: domingo 06/12 inicia a própria semana', () => {
    expect(inicioDaSemana('2026-12-06', 0)).toBe('2026-12-06');
  });

  test('segunda-feira é o próprio início quando a semana começa na segunda', () => {
    expect(inicioDaSemana('2026-11-30', 1)).toBe('2026-11-30');
  });
});

describe('menorData e maiorData', () => {
  test('comparam datas ISO', () => {
    expect(menorData('2026-12-04', '2026-11-30')).toBe('2026-11-30');
    expect(maiorData('2026-12-04', '2026-11-30')).toBe('2026-12-04');
  });
});

describe('exibição', () => {
  test('formatarDataBR usa dd/mm/aaaa', () => {
    expect(formatarDataBR('2026-12-04')).toBe('04/12/2026');
  });

  test.each([
    ['2026-12-04', 'Hoje'],
    ['2026-12-03', 'Ontem'],
    ['2026-12-05', 'Amanhã'],
    ['2026-12-02', 'quarta-feira, 2 de dezembro'],
    ['2025-12-02', 'terça-feira, 2 de dezembro de 2025'],
  ])('rotuloDia(%s) com hoje = 04/12/2026 → %s', (data, rotulo) => {
    expect(rotuloDia(data, '2026-12-04')).toBe(rotulo);
  });
});

describe('formatos do Início', () => {
  test('data longa com dia da semana em maiúscula', () => {
    expect(formatarDataLonga('2026-12-04')).toBe('Sexta-feira, 4 de dezembro');
    expect(formatarDataLonga('2027-01-01')).toBe('Sexta-feira, 1 de janeiro');
  });

  test('dia e mês curtos', () => {
    expect(formatarDiaMesCurto('2027-01-06')).toBe('6 de jan.');
    expect(formatarDiaMesCurto('2026-12-31')).toBe('31 de dez.');
  });

  test('nome do dia da semana', () => {
    expect(nomeDiaSemana('2026-12-06')).toBe('domingo');
    expect(nomeDiaSemana('2026-12-05')).toBe('sábado');
  });

  test('dia da semana curto, sem ponto', () => {
    expect(['2026-12-07', '2026-12-08', '2026-12-09', '2026-12-10', '2026-12-11', '2026-12-12', '2026-12-13'].map(diaSemanaCurto)).toEqual([
      'seg',
      'ter',
      'qua',
      'qui',
      'sex',
      'sáb',
      'dom',
    ]);
  });
});
