import 'fake-indexeddb/auto';
import { Dexie } from 'dexie';
import { afterEach, describe, expect, test } from 'vitest';
import { criarDB, type FinancyDB } from './db';
import { ehChaveIcone } from './icones';

let contador = 0;
let aberto: FinancyDB | undefined;

function novoBanco(): FinancyDB {
  contador += 1;
  aberto = criarDB(`financy-teste-${contador}`);
  return aberto;
}

afterEach(async () => {
  if (aberto) {
    await aberto.delete();
    aberto = undefined;
  }
});

describe('seed do primeiro uso', () => {
  test('cria 14 categorias de despesa e 5 de receita no primeiro uso', async () => {
    const db = novoBanco();
    expect(await db.categorias.where('tipo').equals('despesa').count()).toBe(14);
    expect(await db.categorias.where('tipo').equals('receita').count()).toBe(5);
  });

  test('marca como essenciais: Moradia, Alimentação/Mercado, Transporte, Saúde, Educação, Contas da casa, Pets, Impostos/Taxas', async () => {
    const db = novoBanco();
    const essenciais = (await db.categorias.toArray())
      .filter((c) => c.essencial)
      .map((c) => c.nome)
      .sort();
    expect(essenciais).toEqual(
      [
        'Alimentação/Mercado',
        'Contas da casa',
        'Educação',
        'Impostos/Taxas',
        'Moradia',
        'Pets',
        'Saúde',
        'Transporte',
      ].sort(),
    );
  });

  test('categorias de cada tipo têm ordem sequencial a partir de 0', async () => {
    const db = novoBanco();
    const despesas = await db.categorias.where('tipo').equals('despesa').sortBy('ordem');
    expect(despesas.map((c) => c.ordem)).toEqual([...Array(14).keys()]);
    expect(despesas[0]?.nome).toBe('Moradia');
  });

  test('cria a config padrão com ciclo no 5º dia útil contando sábado', async () => {
    const db = novoBanco();
    const config = await db.config.get(1);
    expect(config?.ciclo).toEqual({ tipo: 'diaUtil', n: 5, sabadoConta: true, antecipacaoMaxDias: 7 });
    expect(config?.inicioSemana).toBe(1);
    expect(config?.tema).toBe('auto');
    expect(config?.onboardingConcluido).toBe(false);
  });

  test('cria uma conta "Conta principal" do tipo corrente com saldo 0', async () => {
    const db = novoBanco();
    const contas = await db.contas.toArray();
    expect(contas).toHaveLength(1);
    expect(contas[0]).toMatchObject({ nome: 'Conta principal', tipo: 'corrente', saldoInicialCentavos: 0, arquivada: false });
  });

  test('não duplica o seed ao reabrir o banco', async () => {
    const db = novoBanco();
    expect(await db.categorias.count()).toBe(19);
    db.close();
    const reaberto = criarDB(db.name);
    aberto = reaberto;
    expect(await reaberto.categorias.count()).toBe(19);
    expect(await reaberto.contas.count()).toBe(1);
  });
});

describe('versão 2: categoria de salário', () => {
  test('o seed novo marca a categoria de receita "Salário" como salário', async () => {
    const db = novoBanco();
    const salario = await db.categorias.filter((c) => c.ehSalario === true).toArray();
    expect(salario.map((c) => [c.nome, c.tipo])).toEqual([['Salário', 'receita']]);
  });

  test('a migração marca "Salário" em bancos criados na versão 1', async () => {
    contador += 1;
    const nome = `financy-teste-${contador}`;
    const v1 = new Dexie(nome);
    v1.version(1).stores({
      contas: '++id, ordem',
      categorias: '++id, tipo, ordem',
      transacoes: '++id, data, tipo, categoriaId, contaId, recorrenciaId, grupoParcelamentoId, *tags',
      recorrencias: '++id, tipo',
      metas: '++id',
      feriados: '++id',
      config: 'id',
    });
    await v1.table('categorias').bulkAdd([
      { nome: 'Salário', tipo: 'receita', icone: '💼', cor: '#000', essencial: false, ordem: 0, arquivada: false },
      { nome: 'Moradia', tipo: 'despesa', icone: '🏠', cor: '#000', essencial: true, ordem: 0, arquivada: false },
    ]);
    v1.close();

    const db = criarDB(nome);
    aberto = db;
    const categorias = await db.categorias.toArray();
    expect(categorias.find((c) => c.nome === 'Salário')?.ehSalario).toBe(true);
    expect(categorias.find((c) => c.nome === 'Moradia')?.ehSalario).toBeUndefined();
  });
});

describe('versão 3: ícones de categoria', () => {
  test('o seed novo usa só chaves de ícone conhecidas (nada de emoji)', async () => {
    const db = novoBanco();
    const icones = (await db.categorias.toArray()).map((c) => c.icone);
    expect(icones.filter((i) => !ehChaveIcone(i))).toEqual([]);
  });

  test('a migração troca os emojis do seed antigo pelas chaves e mantém os desconhecidos', async () => {
    contador += 1;
    const nome = `financy-teste-${contador}`;
    const v2 = new Dexie(nome);
    v2.version(2).stores({
      contas: '++id, ordem',
      categorias: '++id, tipo, ordem',
      transacoes: '++id, data, tipo, categoriaId, contaId, recorrenciaId, grupoParcelamentoId, *tags',
      recorrencias: '++id, tipo',
      metas: '++id',
      feriados: '++id',
      config: 'id',
    });
    await v2.table('categorias').bulkAdd([
      { nome: 'Moradia', tipo: 'despesa', icone: '🏠', cor: '#000', essencial: true, ordem: 0, arquivada: false },
      { nome: 'Compras', tipo: 'despesa', icone: '🛍️', cor: '#000', essencial: false, ordem: 1, arquivada: false },
      { nome: 'Salário', tipo: 'receita', icone: '💼', cor: '#000', essencial: false, ordem: 0, arquivada: false, ehSalario: true },
      { nome: 'Minha', tipo: 'despesa', icone: '🦄', cor: '#000', essencial: false, ordem: 2, arquivada: false },
    ]);
    v2.close();

    const db = criarDB(nome);
    aberto = db;
    const porNome = new Map((await db.categorias.toArray()).map((c) => [c.nome, c.icone]));
    expect(porNome.get('Moradia')).toBe('casa');
    expect(porNome.get('Compras')).toBe('sacola');
    expect(porNome.get('Salário')).toBe('maleta');
    expect(porNome.get('Minha')).toBe('🦄');
  });
});

describe('índices', () => {
  test('consulta transações por intervalo de data', async () => {
    const db = novoBanco();
    const base = {
      tipo: 'despesa' as const,
      valorCentavos: 1250,
      descricao: 'Teste',
      pago: true,
      fixa: false,
      formaPagamento: 'pix' as const,
      tags: [],
      criadoEm: 0,
      atualizadoEm: 0,
    };
    await db.transacoes.bulkAdd([
      { ...base, data: '2026-11-30' },
      { ...base, data: '2026-12-01' },
      { ...base, data: '2026-12-04' },
    ]);
    const dezembro = await db.transacoes.where('data').between('2026-12-01', '2026-12-31', true, true).toArray();
    expect(dezembro.map((t) => t.data)).toEqual(['2026-12-01', '2026-12-04']);
  });
});
