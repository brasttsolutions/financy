import { describe, expect, test } from 'vitest';
import type { Recorrencia } from '../db/tipos';
import { criarCalendario } from './diasUteis';
import {
  datasDaRecorrencia,
  descreverRegra,
  janelaDeGeracao,
  lancamentoDaRecorrencia,
  type RegraRecorrencia,
} from './recorrencias';

const salario = criarCalendario('salario');
const bancario = criarCalendario('bancario');

function mensal(campos: Partial<RegraRecorrencia> = {}): RegraRecorrencia {
  return { frequencia: 'mensal', diaDoMes: 10, inicio: '2026-01-01', ...campos };
}

describe('datasDaRecorrencia', () => {
  test('dia 31 cai no último dia dos meses mais curtos', () => {
    expect(datasDaRecorrencia(mensal({ diaDoMes: 31 }), '2026-01-01', '2026-04-30', bancario)).toEqual([
      '2026-01-31',
      '2026-02-28',
      '2026-03-31',
      '2026-04-30',
    ]);
  });

  test('dia 29 existe em fevereiro de ano bissexto', () => {
    expect(datasDaRecorrencia(mensal({ diaDoMes: 29 }), '2028-02-01', '2028-02-29', bancario)).toEqual(['2028-02-29']);
  });

  test('5º dia útil do salário (sábado conta): 07/11, 05/12 e 07/01', () => {
    const regra = mensal({ diaDoMes: undefined, diaUtil: 5 });
    expect(datasDaRecorrencia(regra, '2026-11-01', '2027-01-31', salario)).toEqual(['2026-11-07', '2026-12-05', '2027-01-07']);
  });

  test('5º dia útil bancário de dezembro de 2026 é segunda, 07/12', () => {
    const regra = mensal({ diaDoMes: undefined, diaUtil: 5 });
    expect(datasDaRecorrencia(regra, '2026-12-01', '2026-12-31', bancario)).toEqual(['2026-12-07']);
  });

  test('respeita o início e o fim da recorrência', () => {
    const regra = mensal({ diaDoMes: 5, inicio: '2026-12-10', fim: '2027-01-31' });
    expect(datasDaRecorrencia(regra, '2026-12-01', '2027-02-28', bancario)).toEqual(['2027-01-05']);
  });

  test('intervalo pedido corta as datas', () => {
    expect(datasDaRecorrencia(mensal(), '2026-12-11', '2027-01-09', bancario)).toEqual([]);
    expect(datasDaRecorrencia(mensal(), '2026-12-10', '2026-12-10', bancario)).toEqual(['2026-12-10']);
  });

  test('semanal: toda segunda a partir de uma sexta', () => {
    const regra: RegraRecorrencia = { frequencia: 'semanal', diaDaSemana: 1, inicio: '2026-01-01' };
    expect(datasDaRecorrencia(regra, '2026-12-04', '2026-12-20', bancario)).toEqual(['2026-12-07', '2026-12-14']);
  });

  test('anual: 29/02 vira 28/02 fora do ano bissexto', () => {
    const regra: RegraRecorrencia = { frequencia: 'anual', mes: 2, diaDoMes: 29, inicio: '2026-01-01' };
    expect(datasDaRecorrencia(regra, '2027-01-01', '2028-12-31', bancario)).toEqual(['2027-02-28', '2028-02-29']);
  });

  test('início depois do fim do intervalo: nenhuma data', () => {
    expect(datasDaRecorrencia(mensal({ inicio: '2027-06-01' }), '2026-12-01', '2027-01-31', bancario)).toEqual([]);
  });
});

describe('descreverRegra', () => {
  test('textos de cada regra', () => {
    expect(descreverRegra(mensal())).toBe('Todo dia 10');
    expect(descreverRegra(mensal({ diaDoMes: undefined, diaUtil: 5 }))).toBe('5º dia útil do mês');
    expect(descreverRegra({ frequencia: 'semanal', diaDaSemana: 1, inicio: '2026-01-01' })).toBe('Toda segunda');
    expect(descreverRegra({ frequencia: 'semanal', diaDaSemana: 6, inicio: '2026-01-01' })).toBe('Todo sábado');
    expect(descreverRegra({ frequencia: 'semanal', diaDaSemana: 0, inicio: '2026-01-01' })).toBe('Todo domingo');
    expect(descreverRegra({ frequencia: 'anual', mes: 3, diaDoMes: 15, inicio: '2026-01-01' })).toBe('Todo ano em 15 de março');
  });
});

describe('janelaDeGeracao', () => {
  const ciclo = { inicio: '2026-11-07', fim: '2026-12-04' };

  test('recorrência nova: de hoje até 7 dias à frente quando o ciclo acaba antes', () => {
    expect(janelaDeGeracao({ inicio: '2026-12-04' }, ciclo, '2026-12-04')).toEqual({ inicio: '2026-12-04', fim: '2026-12-11' });
  });

  test('nunca gera antes do início do ciclo atual', () => {
    expect(janelaDeGeracao({ inicio: '2020-01-01' }, ciclo, '2026-12-04')).toEqual({ inicio: '2026-11-07', fim: '2026-12-11' });
  });

  test('vai até o fim do ciclo quando ele termina depois de hoje + 7', () => {
    const longo = { inicio: '2026-12-04', fim: '2027-01-06' };
    expect(janelaDeGeracao({ inicio: '2026-12-04' }, longo, '2026-12-04')).toEqual({ inicio: '2026-12-04', fim: '2027-01-06' });
  });

  test('continua de onde parou', () => {
    const longo = { inicio: '2026-12-04', fim: '2027-01-06' };
    expect(janelaDeGeracao({ inicio: '2026-12-04', geradoAte: '2026-12-11' }, longo, '2026-12-04')).toEqual({
      inicio: '2026-12-12',
      fim: '2027-01-06',
    });
  });

  test('já gerado até o horizonte, ou terminada: nada a fazer', () => {
    expect(janelaDeGeracao({ inicio: '2026-12-04', geradoAte: '2026-12-11' }, ciclo, '2026-12-04')).toBeNull();
    expect(janelaDeGeracao({ inicio: '2026-01-01', fim: '2026-11-01' }, ciclo, '2026-12-04')).toBeNull();
  });

  test('o fim da recorrência corta a janela', () => {
    expect(janelaDeGeracao({ inicio: '2026-12-01', fim: '2026-12-08' }, ciclo, '2026-12-04')).toEqual({
      inicio: '2026-12-01',
      fim: '2026-12-08',
    });
  });
});

describe('lancamentoDaRecorrencia', () => {
  const base: Recorrencia = {
    id: 7,
    tipo: 'despesa',
    valorCentavos: 150000,
    valorVariavel: false,
    descricao: 'Aluguel',
    categoriaId: 1,
    contaId: 1,
    formaPagamento: 'boleto',
    frequencia: 'mensal',
    diaDoMes: 10,
    ehSalario: false,
    inicio: '2026-12-04',
    ativa: true,
  };

  test('despesa gerada: pendente, fixa, com vencimento e vínculo', () => {
    expect(lancamentoDaRecorrencia(base, '2026-12-10', 123)).toEqual({
      tipo: 'despesa',
      valorCentavos: 150000,
      data: '2026-12-10',
      vencimento: '2026-12-10',
      descricao: 'Aluguel',
      categoriaId: 1,
      contaId: 1,
      formaPagamento: 'boleto',
      pago: false,
      fixa: true,
      recorrenciaId: 7,
      tags: [],
      criadoEm: 123,
      atualizadoEm: 123,
    });
  });

  test('receita gerada não é marcada como conta fixa', () => {
    const r = lancamentoDaRecorrencia({ ...base, tipo: 'receita', ehSalario: true }, '2026-12-05', 1);
    expect(r.fixa).toBe(false);
    expect(r.pago).toBe(false);
    expect(r.tipo).toBe('receita');
  });
});
