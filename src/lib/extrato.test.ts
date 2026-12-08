import { describe, expect, test } from 'vitest';
import type { Categoria, Transacao } from '../db/tipos';
import {
  agruparPorDia,
  contarFiltrosAtivos,
  filtrarTransacoes,
  FILTROS_PADRAO,
  linhasDoExtrato,
  normalizarTexto,
  ordenarCategoriasPorUso,
  resolverPeriodo,
  resumirPeriodo,
  type FiltrosExtrato,
} from './extrato';

function categoria(id: number, nome: string, ordem: number, arquivada = false): Categoria {
  return { id, nome, tipo: 'despesa', icone: '', cor: '', essencial: false, ordem, arquivada };
}

const CATEGORIAS = new Map<number, Categoria>([
  [2, categoria(2, 'Alimentação/Mercado', 1)],
  [3, categoria(3, 'Contas da casa', 9)],
  [10, { ...categoria(10, 'Salário', 0), tipo: 'receita' }],
]);

function t(id: number, campos: Partial<Transacao> & Pick<Transacao, 'tipo' | 'valorCentavos' | 'data'>): Transacao {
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

const T1 = t(3, { tipo: 'despesa', valorCentavos: 1250, data: '2026-12-04', categoriaId: 2, descricao: 'Açougue do Zé', tags: ['casa'] });
const T2 = t(2, { tipo: 'receita', valorCentavos: 300000, data: '2026-12-04', categoriaId: 10 });
const T3 = t(4, { tipo: 'despesa', valorCentavos: 5000, data: '2026-12-02', categoriaId: 3, descricao: 'Internet', formaPagamento: 'boleto', pago: false, fixa: true });
const T4 = t(5, { tipo: 'transferencia', valorCentavos: 10000, data: '2026-11-20', contaDestinoId: 2, descricao: 'Poupança' });
const T5 = t(6, { tipo: 'despesa', valorCentavos: 800, data: '2026-11-01', categoriaId: 2, contaId: 2, formaPagamento: 'dinheiro', descricao: 'Padaria', observacao: 'pão de queijo' });
const TODAS = [T1, T2, T3, T4, T5];

const CICLO_ATUAL = { inicio: '2026-11-07', fim: '2026-12-04' };
const CICLO_ANTERIOR = { inicio: '2026-10-06', fim: '2026-11-06' };
const HOJE = '2026-12-04';

function filtrar(parcial: Partial<FiltrosExtrato>, periodo: { inicio: string; fim: string } | null = null): number[] {
  return filtrarTransacoes(TODAS, { ...FILTROS_PADRAO, ...parcial }, periodo, CATEGORIAS).map((x) => x.id);
}

describe('resolverPeriodo', () => {
  test.each([
    [{ tipo: 'cicloAtual' } as const, CICLO_ATUAL],
    [{ tipo: 'cicloAnterior' } as const, CICLO_ANTERIOR],
    [{ tipo: 'mesAtual' } as const, { inicio: '2026-12-01', fim: '2026-12-31' }],
    [{ tipo: 'mesAnterior' } as const, { inicio: '2026-11-01', fim: '2026-11-30' }],
    [{ tipo: 'ultimos90' } as const, { inicio: '2026-09-06', fim: '2026-12-04' }],
    [{ tipo: 'tudo' } as const, null],
    [{ tipo: 'personalizado', inicio: '2026-01-01', fim: '2026-01-31' } as const, { inicio: '2026-01-01', fim: '2026-01-31' }],
  ])('%o', (periodo, esperado) => {
    expect(resolverPeriodo(periodo, HOJE, CICLO_ATUAL, CICLO_ANTERIOR)).toEqual(esperado);
  });
});

describe('filtrarTransacoes', () => {
  test('pelo período', () => {
    expect(filtrar({}, CICLO_ATUAL)).toEqual([3, 2, 4, 5]);
  });

  test('por tipo', () => {
    expect(filtrar({ tipo: 'despesa' })).toEqual([3, 4, 6]);
  });

  test('por categoria', () => {
    expect(filtrar({ categoriaId: 2 })).toEqual([3, 6]);
  });

  test('por conta: vale a conta de origem ou de destino', () => {
    expect(filtrar({ contaId: 2 })).toEqual([5, 6]);
  });

  test('por forma de pagamento', () => {
    expect(filtrar({ formaPagamento: 'boleto' })).toEqual([4]);
  });

  test('por tag', () => {
    expect(filtrar({ tag: 'casa' })).toEqual([3]);
  });

  test('por situação', () => {
    expect(filtrar({ situacao: 'pendente' })).toEqual([4]);
    expect(filtrar({ situacao: 'pago' })).toEqual([3, 2, 5, 6]);
  });

  test('busca ignora acentos e maiúsculas ("acougue" acha "Açougue")', () => {
    expect(filtrar({ busca: 'acougue' })).toEqual([3]);
  });

  test('busca também olha o nome da categoria, a observação e as tags', () => {
    expect(filtrar({ busca: 'MERCADO' })).toEqual([3, 6]);
    expect(filtrar({ busca: 'queijo' })).toEqual([6]);
    expect(filtrar({ busca: 'casa' })).toEqual([3, 4]); // tag "casa" e categoria "Contas da casa"
  });
});

describe('agruparPorDia', () => {
  test('dias em ordem decrescente, com total do dia (entradas − saídas) e itens mais novos primeiro', () => {
    const grupos = agruparPorDia(TODAS);
    expect(grupos.map((g) => [g.data, g.totalCentavos, g.itens.map((i) => i.id)])).toEqual([
      ['2026-12-04', 298750, [3, 2]],
      ['2026-12-02', -5000, [4]],
      ['2026-11-20', 0, [5]],
      ['2026-11-01', -800, [6]],
    ]);
  });
});

describe('linhasDoExtrato', () => {
  function resumo(ts: Transacao[]) {
    return linhasDoExtrato(agruparPorDia(ts)).map((l) =>
      l.tipo === 'dia' ? `dia ${l.grupo.data}` : `${l.transacao.id}${l.primeira ? ' primeira' : ''}${l.ultima ? ' ultima' : ''}`,
    );
  }

  test('cabeçalho de cada dia seguido dos itens, marcando o primeiro e o último de cada dia', () => {
    expect(resumo(TODAS)).toEqual([
      'dia 2026-12-04',
      '3 primeira',
      '2 ultima',
      'dia 2026-12-02',
      '4 primeira ultima',
      'dia 2026-11-20',
      '5 primeira ultima',
      'dia 2026-11-01',
      '6 primeira ultima',
    ]);
  });

  test('depois de filtrar ou excluir, o item que sobra no dia vira primeiro e último', () => {
    expect(resumo([T2, T3])).toEqual(['dia 2026-12-04', '2 primeira ultima', 'dia 2026-12-02', '4 primeira ultima']);
  });

  test('lista vazia não gera linhas', () => {
    expect(linhasDoExtrato([])).toEqual([]);
  });
});

describe('resumirPeriodo', () => {
  test('soma entradas e saídas; transferências não entram', () => {
    expect(resumirPeriodo(TODAS)).toEqual({ entradasCentavos: 300000, saidasCentavos: 7050, saldoCentavos: 292950 });
  });
});

describe('contarFiltrosAtivos', () => {
  test('filtros padrão não contam', () => {
    expect(contarFiltrosAtivos(FILTROS_PADRAO)).toBe(0);
  });

  test('período diferente do padrão e tipo contam; a busca não', () => {
    expect(contarFiltrosAtivos({ ...FILTROS_PADRAO, periodo: { tipo: 'tudo' }, tipo: 'despesa', busca: 'x' })).toBe(2);
  });
});

describe('ordenarCategoriasPorUso', () => {
  test('mais usadas nos últimos 90 dias primeiro, empate pela ordem, sem arquivadas', () => {
    const a = categoria(21, 'A', 0);
    const b = categoria(22, 'B', 1);
    const c = categoria(23, 'C', 2);
    const d = categoria(24, 'D', 3, true);
    const usos = [
      t(1, { tipo: 'despesa', valorCentavos: 1, data: '2026-12-01', categoriaId: 23 }),
      t(2, { tipo: 'despesa', valorCentavos: 1, data: '2026-11-01', categoriaId: 23 }),
      t(3, { tipo: 'despesa', valorCentavos: 1, data: '2026-12-03', categoriaId: 22 }),
      ...[4, 5, 6].map((id) => t(id, { tipo: 'despesa', valorCentavos: 1, data: '2026-01-10', categoriaId: 21 })),
    ];
    expect(ordenarCategoriasPorUso([a, b, c, d], usos, HOJE).map((x) => x.nome)).toEqual(['C', 'B', 'A']);
  });
});

describe('normalizarTexto', () => {
  test('tira acentos e deixa em minúsculas', () => {
    expect(normalizarTexto('Açougue Ã É')).toBe('acougue a e');
  });
});
