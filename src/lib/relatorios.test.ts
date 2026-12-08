import { describe, expect, test } from 'vitest';
import type { Categoria, Conta, Transacao } from '../db/tipos';
import { cicloDe } from './ciclo';
import { formatarBRL } from './dinheiro';
import {
  cicloEscolhido,
  compararComAnterior,
  gastosPorCategoriaNoPeriodo,
  historicoDeCiclos,
  maioresDespesas,
  mesDoCiclo,
  rotuloCiclo,
  rotuloCicloCurto,
  saldoPorDia,
  taxaDeEconomia,
  totaisDoPeriodo,
} from './relatorios';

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

function cat(id: number, nome: string, parcial: Partial<Categoria> = {}): Categoria {
  return { id, nome, tipo: 'despesa', icone: 'caixa', cor: '#000', essencial: false, ordem: id, arquivada: false, ...parcial };
}

const DEZ = { inicio: '2026-12-05', fim: '2027-01-06' };
const moradia = cat(1, 'Moradia');
const restaurantes = cat(2, 'Restaurantes');
const antiga = cat(3, 'Antiga', { arquivada: true });
const salario = cat(9, 'Salário', { tipo: 'receita' });

describe('nome do ciclo', () => {
  test('é o mês com mais dias dentro do ciclo', () => {
    expect(mesDoCiclo(DEZ)).toEqual({ ano: 2026, mes: 12 });
    expect(rotuloCiclo(DEZ)).toBe('Dezembro de 2026');
    expect(rotuloCicloCurto(DEZ)).toBe('dez');
    // Salário antecipado: começa em 30/11, mas quase tudo é dezembro.
    expect(rotuloCiclo({ inicio: '2026-11-30', fim: '2027-01-06' })).toBe('Dezembro de 2026');
    expect(rotuloCiclo({ inicio: '2027-01-07', fim: '2027-02-04' })).toBe('Janeiro de 2027');
    expect(rotuloCicloCurto({ inicio: '2027-01-07', fim: '2027-02-04' })).toBe('jan');
  });

  test('empate fica com o primeiro mês', () => {
    expect(mesDoCiclo({ inicio: '2026-11-16', fim: '2026-12-15' })).toEqual({ ano: 2026, mes: 11 });
  });
});

describe('totais do período', () => {
  const ts = [
    t({ tipo: 'receita', valorCentavos: 300000, data: '2026-12-05', categoriaId: salario.id }),
    t({ tipo: 'despesa', valorCentavos: 150000, data: '2026-12-06', categoriaId: moradia.id }),
    // Pendente com vencimento dentro do ciclo conta; a data de criação fora não importa.
    t({ tipo: 'despesa', valorCentavos: 9990, data: '2026-12-01', vencimento: '2026-12-20', pago: false }),
    t({ tipo: 'transferencia', valorCentavos: 50000, data: '2026-12-07', contaDestinoId: 2 }),
    t({ tipo: 'despesa', valorCentavos: 7000, data: '2027-01-07' }),
  ];

  test('pagas + pendentes por competência; transferências ficam fora', () => {
    expect(totaisDoPeriodo(ts, DEZ)).toEqual({ receitasCentavos: 300000, despesasCentavos: 159990 });
  });

  test('"até" corta pela data de competência', () => {
    expect(totaisDoPeriodo(ts, DEZ, '2026-12-10')).toEqual({ receitasCentavos: 300000, despesasCentavos: 150000 });
  });
});

describe('taxa de economia', () => {
  test('(receitas − despesas) ÷ receitas, truncada', () => {
    expect(taxaDeEconomia({ receitasCentavos: 300000, despesasCentavos: 230500 })).toBe(23);
    expect(taxaDeEconomia({ receitasCentavos: 100000, despesasCentavos: 120000 })).toBe(-20);
    expect(taxaDeEconomia({ receitasCentavos: 300000, despesasCentavos: 300100 })).toBe(0);
  });

  test('sem receitas não há taxa', () => {
    expect(taxaDeEconomia({ receitasCentavos: 0, despesasCentavos: 5000 })).toBeUndefined();
  });
});

describe('gastos por categoria', () => {
  test('maior primeiro, com % do total e fração do maior; sem categoria e arquivada aparecem', () => {
    const ts = [
      t({ tipo: 'despesa', valorCentavos: 150000, data: '2026-12-06', categoriaId: moradia.id }),
      t({ tipo: 'despesa', valorCentavos: 30000, data: '2026-12-08', categoriaId: restaurantes.id }),
      t({ tipo: 'despesa', valorCentavos: 20000, data: '2026-12-09' }),
      t({ tipo: 'despesa', valorCentavos: 1000, data: '2026-12-09', categoriaId: antiga.id }),
      t({ tipo: 'receita', valorCentavos: 300000, data: '2026-12-05', categoriaId: salario.id }),
    ];
    const fatias = gastosPorCategoriaNoPeriodo([moradia, restaurantes, antiga, salario], ts, DEZ);
    expect(fatias.map((f) => [f.nome, f.totalCentavos, f.percentual])).toEqual([
      ['Moradia', 150000, 74],
      ['Restaurantes', 30000, 14],
      ['Sem categoria', 20000, 9],
      ['Antiga', 1000, 0],
    ]);
    expect(fatias[0]?.categoria).toBe(moradia);
    expect(fatias[2]?.categoria).toBeUndefined();
    expect(fatias[0]?.fracaoDoMaior).toBe(1);
    expect(fatias[1]?.fracaoDoMaior).toBeCloseTo(0.2);
  });

  test('sem despesas: lista vazia', () => {
    expect(gastosPorCategoriaNoPeriodo([moradia], [], DEZ)).toEqual([]);
  });
});

describe('maiores despesas', () => {
  test('por valor, depois a mais recente; só despesas do período', () => {
    const a = t({ tipo: 'despesa', valorCentavos: 5000, data: '2026-12-06' });
    const b = t({ tipo: 'despesa', valorCentavos: 9000, data: '2026-12-07' });
    const c = t({ tipo: 'despesa', valorCentavos: 5000, data: '2026-12-09' });
    const fora = t({ tipo: 'despesa', valorCentavos: 99000, data: '2026-12-04' });
    const receita = t({ tipo: 'receita', valorCentavos: 300000, data: '2026-12-05' });
    expect(maioresDespesas([a, b, c, fora, receita], DEZ, 2)).toEqual([b, c]);
    expect(maioresDespesas([a, b, c], DEZ)).toEqual([b, c, a]);
  });
});

describe('comparação com o ciclo anterior', () => {
  const NOV = { inicio: '2026-11-07', fim: '2026-12-04' };
  const mercado = cat(4, 'Mercado');
  const lazer = cat(5, 'Lazer');
  const transporte = cat(6, 'Transporte');
  const categorias = [moradia, restaurantes, mercado, lazer, transporte];
  const despesa = (valorCentavos: number, data: string, c: Categoria) => t({ tipo: 'despesa', valorCentavos, data, categoriaId: c.id });
  const ts = [
    // Ciclo anterior: primeiros 6 dias (07/11 a 12/11) + um gasto depois do corte.
    despesa(12000, '2026-11-08', restaurantes),
    despesa(150000, '2026-11-10', moradia),
    despesa(40000, '2026-11-09', mercado),
    despesa(5000, '2026-11-11', transporte),
    despesa(50000, '2026-11-20', restaurantes),
    // Ciclo atual até hoje (10/12 = 6º dia).
    despesa(14160, '2026-12-06', restaurantes),
    despesa(160000, '2026-12-06', moradia),
    despesa(3000, '2026-12-07', lazer),
    despesa(5400, '2026-12-08', transporte),
    // Depois de hoje: fora da comparação parcial.
    despesa(99900, '2026-12-20', mercado),
  ];

  test('ciclo em andamento: compara os mesmos primeiros dias dos dois ciclos', () => {
    const c = compararComAnterior(categorias, ts, DEZ, NOV, '2026-12-10', '2026-10-10');
    expect(c?.parcial).toBe(true);
    expect(c?.dias).toBe(6);
    expect(c?.totalAnteriorCentavos).toBe(207000);
    expect(c?.totalAtualCentavos).toBe(182560);
    expect(c?.variacaoTotal).toBe(-12);
    // Moradia (+6,7%) e Transporte (+R$ 4) ficam abaixo dos limiares.
    expect(c?.destaques.map((d) => d.texto)).toEqual([
      'Ainda não gastou nada em Mercado',
      `Você gastou ${formatarBRL(3000)} em Lazer`,
      'Você gastou 18% a mais em Restaurantes',
    ]);
    expect(c?.destaques[2]).toMatchObject({ anteriorCentavos: 12000, atualCentavos: 14160 });
  });

  test('ciclo que já terminou: compara os dois ciclos inteiros', () => {
    const c = compararComAnterior(categorias, ts, DEZ, NOV, '2027-01-10', '2026-10-10');
    expect(c?.parcial).toBe(false);
    expect(c?.dias).toBe(33);
    expect(c?.totalAnteriorCentavos).toBe(257000);
    expect(c?.destaques[0]?.texto).toBe('Você gastou 150% a mais em Mercado');
    expect(c?.destaques.map((d) => d.nome)).toContain('Restaurantes');
  });

  test('o ciclo anterior incompleto (começo do uso) não serve para comparar', () => {
    expect(compararComAnterior(categorias, ts, DEZ, NOV, '2026-12-10', '2026-11-08')).toBeUndefined();
    expect(compararComAnterior(categorias, ts, DEZ, NOV, '2026-12-10', undefined)).toBeUndefined();
  });

  test('sem despesas nos dois ciclos: nada a comparar', () => {
    expect(compararComAnterior(categorias, [], DEZ, NOV, '2026-12-10', '2026-10-10')).toBeUndefined();
  });

  test('a menos, e variação total sem gasto anterior', () => {
    const c = compararComAnterior(
      categorias,
      [despesa(10000, '2026-11-08', restaurantes), despesa(5000, '2026-12-06', restaurantes)],
      DEZ,
      NOV,
      '2027-01-10',
      '2026-10-10',
    );
    expect(c?.destaques.map((d) => d.texto)).toEqual(['Você gastou 50% a menos em Restaurantes']);
    expect(c?.variacaoTotal).toBe(-50);
    const novo = compararComAnterior(categorias, [despesa(5000, '2026-12-06', lazer)], DEZ, NOV, '2027-01-10', '2026-10-10');
    expect(novo?.variacaoTotal).toBeUndefined();
  });
});

describe('histórico de ciclos', () => {
  const mensal = (d: string) => cicloDe(d, { tipo: 'calendario' });

  test('do ciclo do primeiro lançamento até o escolhido', () => {
    const ts = [
      t({ tipo: 'despesa', valorCentavos: 1000, data: '2026-11-20' }),
      t({ tipo: 'receita', valorCentavos: 300000, data: '2026-12-01' }),
      t({ tipo: 'despesa', valorCentavos: 50000, data: '2026-12-02' }),
    ];
    const h = historicoDeCiclos(ts, mensal('2026-12-10'), '2026-11-20', mensal);
    expect(h.map((c) => [c.rotulo, c.receitasCentavos, c.despesasCentavos])).toEqual([
      ['nov', 0, 1000],
      ['dez', 300000, 50000],
    ]);
    expect(h[1]?.periodo).toEqual({ inicio: '2026-12-01', fim: '2026-12-31', dias: 31 });
  });

  test('no máximo 12 ciclos', () => {
    const h = historicoDeCiclos([], mensal('2026-12-10'), '2025-10-01', mensal);
    expect(h).toHaveLength(12);
    expect(h[0]?.periodo.inicio).toBe('2026-01-01');
  });

  test('sem lançamentos: só o ciclo escolhido', () => {
    expect(historicoDeCiclos([], mensal('2026-12-10'), undefined, mensal)).toHaveLength(1);
  });
});

describe('saldo por dia', () => {
  const conta = (id: number, saldoInicialCentavos: number): Conta => ({
    id,
    nome: `Conta ${id}`,
    tipo: 'corrente',
    saldoInicialCentavos,
    cor: '#000',
    arquivada: false,
    ordem: id,
  });
  const contas = [conta(1, 100000), conta(2, 0)];
  const ts = [
    t({ tipo: 'despesa', valorCentavos: 3000, data: '2026-12-04' }),
    t({ tipo: 'receita', valorCentavos: 300000, data: '2026-12-05' }),
    t({ tipo: 'despesa', valorCentavos: 5000, data: '2026-12-06' }),
    t({ tipo: 'transferencia', valorCentavos: 20000, data: '2026-12-07', contaDestinoId: 2 }),
    t({ tipo: 'despesa', valorCentavos: 9990, data: '2026-12-01', vencimento: '2026-12-08', pago: false }),
    t({ tipo: 'receita', valorCentavos: 70000, data: '2026-12-08', contaId: 99 }),
  ];

  test('dinheiro nas contas no fim de cada dia, do início do ciclo até "ate"', () => {
    expect(saldoPorDia(contas, ts, DEZ, '2026-12-08')).toEqual([
      { data: '2026-12-05', saldoCentavos: 397000 },
      { data: '2026-12-06', saldoCentavos: 392000 },
      { data: '2026-12-07', saldoCentavos: 392000 },
      { data: '2026-12-08', saldoCentavos: 392000 },
    ]);
  });

  test('para no fim do ciclo; antes do início não há pontos', () => {
    expect(saldoPorDia(contas, ts, DEZ, '2027-03-01')).toHaveLength(33);
    expect(saldoPorDia(contas, ts, DEZ, '2026-12-04')).toEqual([]);
  });
});

describe('ciclo escolhido pela URL', () => {
  const mensal = (d: string) => cicloDe(d, { tipo: 'calendario' });
  const atual = mensal('2026-12-10');

  test('qualquer data dentro do ciclo escolhe o ciclo inteiro', () => {
    expect(cicloEscolhido('2026-11-15', atual, '2026-10-02', mensal)).toMatchObject({ inicio: '2026-11-01', fim: '2026-11-30' });
  });

  test('sem parâmetro, inválido ou no futuro: o ciclo atual', () => {
    for (const p of [null, '', 'ontem', '2026-02-30', '2026-13-01', '2027-03-01']) {
      expect(cicloEscolhido(p, atual, '2026-10-02', mensal)).toBe(atual);
    }
  });

  test('antes do primeiro lançamento: o ciclo do primeiro lançamento', () => {
    expect(cicloEscolhido('2025-01-10', atual, '2026-10-02', mensal)).toMatchObject({ inicio: '2026-10-01' });
    expect(cicloEscolhido('2025-01-10', atual, undefined, mensal)).toBe(atual);
  });
});
