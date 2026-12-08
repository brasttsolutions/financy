import { describe, expect, test } from 'vitest';
import type { Categoria, Recorrencia, Transacao } from '../db/tipos';
import {
  aliquotaIR,
  gastoEssencialMedio,
  guardaPorMes,
  proximoPasso,
  reservaIdeal,
  simularAportes,
  sobraMedia,
  textoMeses,
  textoMesReferencia,
  textoQuando,
  textoTaxa,
  textoVariacao,
  type GastoEssencial,
} from './investir';

let proximoId = 1;
function t(campos: Partial<Transacao> & Pick<Transacao, 'tipo' | 'valorCentavos' | 'data'>): Transacao {
  const id = proximoId++;
  return {
    id,
    descricao: '',
    contaId: 1,
    formaPagamento: 'pix',
    tags: [],
    pago: true,
    fixa: false,
    criadoEm: id,
    atualizadoEm: id,
    ...campos,
  };
}

function cat(id: number, essencial: boolean): Categoria {
  return { id, nome: `C${id}`, tipo: 'despesa', icone: 'caixa', cor: '#000', essencial, ordem: id, arquivada: false };
}

function rec(campos: Partial<Recorrencia> & Pick<Recorrencia, 'valorCentavos' | 'frequencia' | 'categoriaId'>): Recorrencia {
  return {
    id: proximoId++,
    tipo: 'despesa',
    valorVariavel: false,
    descricao: '',
    formaPagamento: 'boleto',
    ehSalario: false,
    inicio: '2026-01-01',
    ativa: true,
    ...campos,
  };
}

const MORADIA = cat(1, true);
const MERCADO = cat(2, true);
const LAZER = cat(3, false);
const CATEGORIAS = [MORADIA, MERCADO, LAZER];

const SET = { inicio: '2026-09-04', fim: '2026-10-06' };
const OUT = { inicio: '2026-10-07', fim: '2026-11-05' };
const NOV = { inicio: '2026-11-06', fim: '2026-12-04' };
const HOJE = '2026-12-10';

describe('gastoEssencialMedio', () => {
  const ts = [
    t({ tipo: 'despesa', valorCentavos: 150000, data: '2026-09-10', categoriaId: MORADIA.id }),
    t({ tipo: 'despesa', valorCentavos: 60000, data: '2026-09-12', categoriaId: MERCADO.id }),
    t({ tipo: 'despesa', valorCentavos: 150000, data: '2026-10-10', categoriaId: MORADIA.id }),
    // pendente com vencimento no ciclo conta
    t({ tipo: 'despesa', valorCentavos: 45001, data: '2026-11-01', vencimento: '2026-11-10', pago: false, categoriaId: MERCADO.id }),
    // fora: não essencial, transferência, receita
    t({ tipo: 'despesa', valorCentavos: 99900, data: '2026-10-12', categoriaId: LAZER.id }),
    t({ tipo: 'transferencia', valorCentavos: 500000, data: '2026-10-12', contaDestinoId: 2 }),
    t({ tipo: 'receita', valorCentavos: 800000, data: '2026-10-07', categoriaId: 9 }),
  ];

  test('média do gasto em categorias essenciais nos ciclos completos (ciclo sem gasto conta zero), para baixo', () => {
    // set 2100,00; out 1500,00; nov 450,01 → 4050,01 / 3 = 1350,0033…
    expect(gastoEssencialMedio(CATEGORIAS, ts, [NOV, OUT, SET], [], HOJE)).toEqual({ mediaCentavos: 135000, origem: 'ciclos', ciclos: 3 });
  });

  test('sem ciclos completos usa as contas fixas essenciais ativas, por mês', () => {
    const recorrencias = [
      rec({ valorCentavos: 150000, frequencia: 'mensal', categoriaId: MORADIA.id }),
      rec({ valorCentavos: 10000, frequencia: 'semanal', categoriaId: MERCADO.id }), // 100 × 52 / 12 = 433,33… → 433,34
      rec({ valorCentavos: 120001, frequencia: 'anual', categoriaId: MORADIA.id }), // 1200,01 / 12 → 100,01 (para cima)
      rec({ valorCentavos: 99999, frequencia: 'mensal', categoriaId: LAZER.id }), // não essencial
      rec({ valorCentavos: 99999, frequencia: 'mensal', categoriaId: MORADIA.id, ativa: false }),
      rec({ valorCentavos: 99999, frequencia: 'mensal', categoriaId: MORADIA.id, fim: '2026-11-30' }), // já terminou
      rec({ valorCentavos: 99999, frequencia: 'mensal', categoriaId: MORADIA.id, tipo: 'receita' }),
    ];
    expect(gastoEssencialMedio(CATEGORIAS, ts, [], recorrencias, HOJE)).toEqual({
      mediaCentavos: 150000 + 43334 + 10001,
      origem: 'contasFixas',
      ciclos: 0,
    });
  });

  test('ciclos completos sem nenhum gasto essencial também caem nas contas fixas', () => {
    const recorrencias = [rec({ valorCentavos: 150000, frequencia: 'mensal', categoriaId: MORADIA.id })];
    expect(gastoEssencialMedio(CATEGORIAS, [], [NOV], recorrencias, HOJE)?.origem).toBe('contasFixas');
  });

  test('sem ciclos e sem contas fixas essenciais: não dá para calcular', () => {
    expect(gastoEssencialMedio(CATEGORIAS, ts, [], [], HOJE)).toBeUndefined();
    expect(gastoEssencialMedio([LAZER], ts, [NOV, OUT, SET], [], HOJE)).toBeUndefined();
  });
});

describe('reservaIdeal', () => {
  test('6 × o gasto essencial, arredondado para os R$ 100 de cima', () => {
    expect(reservaIdeal(305000)).toBe(1830000);
    expect(reservaIdeal(305001)).toBe(1840000);
    expect(reservaIdeal(0)).toBe(0);
  });
});

describe('sobraMedia', () => {
  test('média de receitas − despesas nos ciclos completos', () => {
    const ts = [
      t({ tipo: 'receita', valorCentavos: 500000, data: '2026-10-07' }),
      t({ tipo: 'despesa', valorCentavos: 400000, data: '2026-10-08' }),
      t({ tipo: 'receita', valorCentavos: 500000, data: '2026-11-06' }),
      t({ tipo: 'despesa', valorCentavos: 300001, data: '2026-11-08' }),
    ];
    // out 1000,00; nov 1999,99 → 1499,995 → 1499,99
    expect(sobraMedia(ts, [OUT, NOV])).toBe(149999);
  });

  test('sem ciclos: undefined', () => {
    expect(sobraMedia([], [])).toBeUndefined();
  });
});

describe('guardaPorMes', () => {
  test('primeiro o plano da meta de reserva', () => {
    expect(guardaPorMes({ planoMetaCentavos: 40000, metaEconomiaCentavos: 50000, sobraMediaCentavos: 90000 })).toEqual({
      centavos: 40000,
      origem: 'meta',
    });
  });

  test('depois a meta de economia', () => {
    expect(guardaPorMes({ planoMetaCentavos: 0, metaEconomiaCentavos: 50000, sobraMediaCentavos: 90000 })).toEqual({
      centavos: 50000,
      origem: 'metaEconomia',
    });
  });

  test('depois o que sobrou em média', () => {
    expect(guardaPorMes({ metaEconomiaCentavos: 0, sobraMediaCentavos: 90000 })).toEqual({ centavos: 90000, origem: 'sobra' });
  });

  test('tudo zero ou negativo: undefined', () => {
    expect(guardaPorMes({ planoMetaCentavos: 0, metaEconomiaCentavos: 0, sobraMediaCentavos: -5000 })).toBeUndefined();
    expect(guardaPorMes({ metaEconomiaCentavos: 0 })).toBeUndefined();
  });
});

describe('proximoPasso', () => {
  const essencial: GastoEssencial = { mediaCentavos: 305000, origem: 'ciclos', ciclos: 3 };
  const guarda = { centavos: 50000, origem: 'metaEconomia' as const };

  test('sem dados e sem meta de reserva', () => {
    expect(proximoPasso(undefined, undefined, guarda)).toEqual({ estado: 'semDados' });
  });

  test('sem meta de reserva: criar, com prazo arredondado para cima', () => {
    // 18.300,00 / 500,00 = 36,6 → 37 meses
    expect(proximoPasso(essencial, undefined, guarda)).toEqual({
      estado: 'criarReserva',
      idealCentavos: 1830000,
      guardadoCentavos: 0,
      faltaCentavos: 1830000,
      essencial,
      guarda,
      meses: 37,
    });
  });

  test('com meta de reserva: o que já está guardado abate', () => {
    const passo = proximoPasso(essencial, { valorAlvoCentavos: 1800000, valorGuardadoCentavos: 830000 }, guarda);
    expect(passo).toMatchObject({ estado: 'guardando', guardadoCentavos: 830000, faltaCentavos: 1000000, meses: 20 });
  });

  test('sem quanto guardar por mês: sem prazo (nada de divisão por zero)', () => {
    const passo = proximoPasso(essencial, undefined, undefined);
    expect(passo).toMatchObject({ estado: 'criarReserva', faltaCentavos: 1830000 });
    expect(passo).not.toHaveProperty('meses');
  });

  test('guardado ≥ reserva ideal: completa', () => {
    expect(proximoPasso(essencial, { valorAlvoCentavos: 1830000, valorGuardadoCentavos: 1830000 }, guarda)).toEqual({
      estado: 'completa',
      idealCentavos: 1830000,
      guardadoCentavos: 1830000,
      essencial,
    });
  });

  test('sem dados de gasto, mas com meta de reserva: usa o alvo da meta', () => {
    expect(proximoPasso(undefined, { valorAlvoCentavos: 1200000, valorGuardadoCentavos: 200000 }, guarda)).toMatchObject({
      estado: 'guardando',
      idealCentavos: 1200000,
      faltaCentavos: 1000000,
      meses: 20,
    });
    expect(proximoPasso(undefined, { valorAlvoCentavos: 0, valorGuardadoCentavos: 0 }, guarda)).toEqual({ estado: 'semDados' });
  });
});

describe('textos', () => {
  test('textoMeses', () => {
    expect(textoMeses(1)).toBe('1 mês');
    expect(textoMeses(11)).toBe('11 meses');
    expect(textoMeses(12)).toBe('1 ano');
    expect(textoMeses(14)).toBe('1 ano e 2 meses');
    expect(textoMeses(13)).toBe('1 ano e 1 mês');
    expect(textoMeses(36)).toBe('3 anos');
    expect(textoMeses(40)).toBe('3 anos e 4 meses');
  });

  test('textoTaxa e textoVariacao', () => {
    expect(textoTaxa(1375)).toBe('13,75%');
    expect(textoTaxa(1500)).toBe('15,00%');
    expect(textoTaxa(-50)).toBe('−0,50%');
    expect(textoVariacao(77)).toBe('+0,77%');
    expect(textoVariacao(-366)).toBe('−3,66%');
    expect(textoVariacao(0)).toBe('0,00%');
  });
});

describe('quando os valores foram buscados', () => {
  // 10/12/2026 12:00 em São Paulo
  const AGORA = Date.UTC(2026, 11, 10, 15, 0);

  test('textoQuando: hoje, ontem ou a data, com a hora de São Paulo', () => {
    expect(textoQuando(Date.UTC(2026, 11, 10, 17, 32), AGORA)).toBe('hoje às 14:32');
    expect(textoQuando(Date.UTC(2026, 11, 10, 3, 5), AGORA)).toBe('hoje às 00:05');
    expect(textoQuando(Date.UTC(2026, 11, 10, 2, 59), AGORA)).toBe('ontem às 23:59');
    expect(textoQuando(Date.UTC(2026, 11, 4, 22, 7), AGORA)).toBe('04/12 às 19:07');
    expect(textoQuando(Date.UTC(2025, 11, 4, 22, 7), AGORA)).toBe('04/12/2025 às 19:07');
  });

  test('textoMesReferencia: mês por extenso, com o ano se for outro', () => {
    expect(textoMesReferencia('2026-10-01', '2026-12-10')).toBe('outubro');
    expect(textoMesReferencia('2026-12-01', '2027-01-20')).toBe('dezembro de 2026');
  });
});

describe('simularAportes', () => {
  test('alíquota do IR regressivo pelo tempo aplicado', () => {
    expect(aliquotaIR(30)).toBe(0.225);
    expect(aliquotaIR(180)).toBe(0.225);
    expect(aliquotaIR(181)).toBe(0.2);
    expect(aliquotaIR(360)).toBe(0.2);
    expect(aliquotaIR(361)).toBe(0.175);
    expect(aliquotaIR(720)).toBe(0.175);
    expect(aliquotaIR(721)).toBe(0.15);
  });

  test('CDI zero: só o que foi guardado, sem imposto', () => {
    expect(simularAportes(50000, 12, 0)).toEqual({
      aportadoCentavos: 600000,
      brutoCentavos: 600000,
      rendimentoCentavos: 0,
      impostoCentavos: 0,
      liquidoCentavos: 600000,
    });
  });

  test('R$ 500 por mês, 12 meses, CDI 13,65%: bate com a fórmula fechada', () => {
    // i = 1,1365^(1/12) − 1; bruto = P · (1 + i) · ((1 + i)^12 − 1) / i = 6.434,955…
    const r = simularAportes(50000, 12, 1365);
    expect(r.aportadoCentavos).toBe(600000);
    expect(r.brutoCentavos).toBe(643496);
    expect(r.rendimentoCentavos).toBe(43496);
    // Aportes de 1 a 6 meses pagam 22,5%; de 7 a 12 meses, 20%: imposto entre os dois.
    expect(r.impostoCentavos).toBeGreaterThan(Math.round(43496 * 0.2));
    expect(r.impostoCentavos).toBeLessThan(Math.round(43496 * 0.225));
    expect(r.liquidoCentavos).toBe(r.brutoCentavos - r.impostoCentavos);
  });

  test('um aporte por um mês paga 22,5% do rendimento', () => {
    // 1.000,00 × (1,1365^(1/12) − 1) = 10,7198… → imposto 2,4119…
    expect(simularAportes(100000, 1, 1365)).toEqual({
      aportadoCentavos: 100000,
      brutoCentavos: 101072,
      rendimentoCentavos: 1072,
      impostoCentavos: 241,
      liquidoCentavos: 100831,
    });
  });
});
