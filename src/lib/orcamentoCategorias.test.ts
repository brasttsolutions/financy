import { describe, expect, test } from 'vitest';
import type { Categoria, Transacao } from '../db/tipos';
import { cicloDe } from './ciclo';
import { formatarBRL } from './dinheiro';
import {
  ciclosParaMedia,
  divisao503020,
  estadoDoLimite,
  gastosPorCategoria,
  mediasPorCategoria,
  montarOrcamento,
  sugestaoDeLimite,
  textoAlerta,
  textoSituacaoLimite,
} from './orcamentoCategorias';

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

const CICLO = { inicio: '2026-12-05', fim: '2027-01-06' };
const moradia = cat(1, 'Moradia', { essencial: true, orcamentoMensalCentavos: 200000 });
const restaurantes = cat(2, 'Restaurantes', { orcamentoMensalCentavos: 10000 });
const mercado = cat(3, 'Mercado', { essencial: true, orcamentoMensalCentavos: 50000 });
const lazer = cat(4, 'Lazer');
const pets = cat(5, 'Pets', { essencial: true });
const arquivada = cat(6, 'Antiga', { arquivada: true, orcamentoMensalCentavos: 1000 });
const salario = cat(7, 'Salário', { tipo: 'receita', orcamentoMensalCentavos: 1 });
const categorias = [moradia, restaurantes, mercado, lazer, pets, arquivada, salario];

const doCiclo = [
  t({ tipo: 'despesa', valorCentavos: 150000, data: '2026-12-10', vencimento: '2026-12-10', pago: false, fixa: true, categoriaId: 1 }),
  t({ tipo: 'despesa', valorCentavos: 8500, data: '2026-12-05', categoriaId: 2 }),
  t({ tipo: 'despesa', valorCentavos: 2000, data: '2026-12-06', categoriaId: 2 }),
  t({ tipo: 'despesa', valorCentavos: 30000, data: '2026-12-07', categoriaId: 3 }),
  t({ tipo: 'despesa', valorCentavos: 4000, data: '2026-12-08', categoriaId: 4 }),
  t({ tipo: 'despesa', valorCentavos: 1500, data: '2026-12-09' }),
  // Fora do ciclo, receitas e transferências não contam.
  t({ tipo: 'despesa', valorCentavos: 99900, data: '2026-12-04', categoriaId: 2 }),
  t({ tipo: 'despesa', valorCentavos: 99900, data: '2026-12-01', vencimento: '2027-01-07', pago: false, categoriaId: 2 }),
  t({ tipo: 'receita', valorCentavos: 300000, data: '2026-12-05', categoriaId: 7 }),
  t({ tipo: 'transferencia', valorCentavos: 50000, data: '2026-12-05', contaDestinoId: 2 }),
];

describe('gastosPorCategoria', () => {
  test('soma pagas e pendentes pela competência e separa o que ainda está a pagar', () => {
    const gastos = gastosPorCategoria(doCiclo, CICLO);
    expect(gastos.get(1)).toEqual({ totalCentavos: 150000, pendenteCentavos: 150000 });
    expect(gastos.get(2)).toEqual({ totalCentavos: 10500, pendenteCentavos: 0 });
    expect(gastos.get(7)).toBeUndefined();
    expect([...gastos.keys()].sort()).toEqual([1, 2, 3, 4]);
  });
});

describe('estadoDoLimite', () => {
  test('atenção a partir de 80%, estourado só acima de 100%', () => {
    expect(estadoDoLimite(5000, undefined)).toBe('semLimite');
    expect(estadoDoLimite(5000, 0)).toBe('semLimite');
    expect(estadoDoLimite(7999, 10000)).toBe('ok');
    expect(estadoDoLimite(8000, 10000)).toBe('atencao');
    expect(estadoDoLimite(10000, 10000)).toBe('atencao');
    expect(estadoDoLimite(10001, 10000)).toBe('estourado');
  });
});

describe('montarOrcamento', () => {
  const r = montarOrcamento(categorias, doCiclo, CICLO, new Map([[4, 3000]]));

  test('só despesas não arquivadas; com limite, o maior % primeiro; sem limite, o maior gasto primeiro', () => {
    expect(r.comLimite.map((l) => l.categoria.nome)).toEqual(['Restaurantes', 'Moradia', 'Mercado']);
    expect(r.semLimite.map((l) => l.categoria.nome)).toEqual(['Lazer', 'Pets']);
  });

  test('cada linha traz gasto, pendente, %, estado e média', () => {
    expect(r.comLimite[0]).toMatchObject({ gastoCentavos: 10500, limiteCentavos: 10000, percentual: 105, estado: 'estourado' });
    expect(r.comLimite[1]).toMatchObject({ gastoCentavos: 150000, pendenteCentavos: 150000, percentual: 75, estado: 'ok' });
    expect(r.semLimite[0]).toMatchObject({ gastoCentavos: 4000, estado: 'semLimite', mediaCentavos: 3000 });
    expect(r.semLimite[1]).toMatchObject({ gastoCentavos: 0, mediaCentavos: undefined });
  });

  test('total das categorias com limite', () => {
    expect(r.gastoComLimiteCentavos).toBe(190500);
    expect(r.totalLimitesCentavos).toBe(260000);
  });
});

describe('textoAlerta', () => {
  const linha = (gastoCentavos: number) => montarOrcamento([restaurantes], [t({ tipo: 'despesa', valorCentavos: gastoCentavos, data: '2026-12-05', categoriaId: 2 })], CICLO).comLimite[0]!;

  test('abaixo de 80% ou sem limite não alerta', () => {
    expect(textoAlerta(linha(7999))).toBeUndefined();
    expect(textoAlerta(montarOrcamento([lazer], doCiclo, CICLO).semLimite[0]!)).toBeUndefined();
  });

  test('80%, 100% e acima', () => {
    expect(textoAlerta(linha(8550))).toBe('Restaurantes já usou 85% do limite');
    expect(textoAlerta(linha(10000))).toBe('Restaurantes chegou ao limite do ciclo');
    expect(textoAlerta(linha(10500))).toBe(`Restaurantes passou do limite em ${formatarBRL(500)}`);
  });
});

describe('textoSituacaoLimite', () => {
  const linha = (gastoCentavos: number) => montarOrcamento([restaurantes], [t({ tipo: 'despesa', valorCentavos: gastoCentavos, data: '2026-12-05', categoriaId: 2 })], CICLO).comLimite[0]!;

  test('quanto resta, % do limite a partir de 80%, quanto passou', () => {
    expect(textoSituacaoLimite(linha(2000))).toBe(`restam ${formatarBRL(8000)}`);
    expect(textoSituacaoLimite(linha(9000))).toBe('90% do limite');
    expect(textoSituacaoLimite(linha(12000))).toBe(`passou ${formatarBRL(2000)}`);
  });
});

describe('médias e sugestões', () => {
  const regra = { tipo: 'calendario' } as const;
  const cicloDeData = (d: string) => cicloDe(d, regra);
  const atual = cicloDeData('2026-12-15');

  test('até 3 ciclos completos antes do atual, que começaram depois do primeiro lançamento', () => {
    expect(ciclosParaMedia(atual, '2026-01-10', cicloDeData).map((c) => c.inicio)).toEqual(['2026-11-01', '2026-10-01', '2026-09-01']);
    expect(ciclosParaMedia(atual, '2026-10-01', cicloDeData).map((c) => c.inicio)).toEqual(['2026-11-01', '2026-10-01']);
    expect(ciclosParaMedia(atual, '2026-10-02', cicloDeData).map((c) => c.inicio)).toEqual(['2026-11-01']);
    expect(ciclosParaMedia(atual, '2026-12-01', cicloDeData)).toEqual([]);
    expect(ciclosParaMedia(atual, undefined, cicloDeData)).toEqual([]);
  });

  test('média por ciclo (ciclo sem gasto conta como zero), arredondada para baixo', () => {
    const ciclos = ciclosParaMedia(atual, '2026-09-01', cicloDeData);
    const ts = [
      t({ tipo: 'despesa', valorCentavos: 10000, data: '2026-09-10', categoriaId: 2 }),
      t({ tipo: 'despesa', valorCentavos: 20001, data: '2026-11-10', categoriaId: 2 }),
      t({ tipo: 'despesa', valorCentavos: 5000, data: '2026-12-10', categoriaId: 2 }),
      t({ tipo: 'despesa', valorCentavos: 9000, data: '2026-10-31', categoriaId: 4 }),
    ];
    const medias = mediasPorCategoria(ts, ciclos);
    expect(medias.get(2)).toBe(10000);
    expect(medias.get(4)).toBe(3000);
    expect(mediasPorCategoria(ts, []).size).toBe(0);
  });

  test('sugestão: múltiplo de R$ 10 acima da média', () => {
    expect(sugestaoDeLimite(48733)).toBe(49000);
    expect(sugestaoDeLimite(49000)).toBe(49000);
    expect(sugestaoDeLimite(1)).toBe(1000);
    expect(sugestaoDeLimite(0)).toBe(0);
  });
});

describe('divisao503020', () => {
  test('essenciais, desejos (sem categoria incluída), guardar e o que sobra, em % da renda', () => {
    const d = divisao503020(categorias, doCiclo, CICLO, 300000, 60000);
    expect(d).toEqual({
      rendaCentavos: 300000,
      essenciaisCentavos: 180000,
      desejosCentavos: 16000,
      guardarCentavos: 60000,
      livreCentavos: 44000,
      percentuais: { essenciais: 60, desejos: 5, guardar: 20, livre: 14 },
    });
  });

  test('sem renda: percentuais zerados', () => {
    expect(divisao503020(categorias, doCiclo, CICLO, 0, 0).percentuais).toEqual({ essenciais: 0, desejos: 0, guardar: 0, livre: 0 });
  });
});
