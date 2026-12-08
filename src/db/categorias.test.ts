import 'fake-indexeddb/auto';
import { afterEach, describe, expect, test } from 'vitest';
import { formatarBRL } from '../lib/dinheiro';
import {
  alertaDaCategoria,
  aplicarLimites,
  arquivarCategoria,
  definirOrcamentoCategoria,
  moverCategoria,
  reativarCategoria,
  restaurarCategorias,
  salvarCategoria,
} from './categorias';
import { criarDB, type FinancyDB } from './db';

let contador = 0;
let aberto: FinancyDB | undefined;

afterEach(async () => {
  await aberto?.delete();
  aberto = undefined;
});

function em(data: string): Date {
  return new Date(`${data}T15:00:00Z`);
}

async function novoBanco() {
  contador += 1;
  const db = criarDB(`financy-categorias-${contador}`);
  aberto = db;
  const id = async (nome: string) => (await db.categorias.filter((c) => c.nome === nome).first())!.id;
  return { db, restaurantes: await id('Restaurantes/Delivery'), lazer: await id('Lazer'), moradia: await id('Moradia') };
}

describe('definirOrcamentoCategoria', () => {
  test('grava limite e essencial; limite 0 remove; devolve a categoria de antes', async () => {
    const { db, lazer } = await novoBanco();
    const antes = await definirOrcamentoCategoria(db, lazer, { limiteCentavos: 20000, essencial: true });
    expect(antes.orcamentoMensalCentavos).toBeUndefined();
    expect(await db.categorias.get(lazer)).toMatchObject({ orcamentoMensalCentavos: 20000, essencial: true });

    await definirOrcamentoCategoria(db, lazer, { limiteCentavos: 0, essencial: false });
    const depois = await db.categorias.get(lazer);
    expect(depois && 'orcamentoMensalCentavos' in depois).toBe(false);
    expect(depois?.essencial).toBe(false);

    await restaurarCategorias(db, [antes]);
    expect((await db.categorias.get(lazer))?.essencial).toBe(false);
  });
});

describe('aplicarLimites', () => {
  test('só define limite em categoria sem limite; devolve as anteriores para o Desfazer', async () => {
    const { db, lazer, moradia } = await novoBanco();
    await definirOrcamentoCategoria(db, moradia, { limiteCentavos: 150000, essencial: true });
    const anteriores = await aplicarLimites(
      db,
      new Map([
        [lazer, 30000],
        [moradia, 99000],
      ]),
    );
    expect(anteriores.map((c) => c.id)).toEqual([lazer]);
    expect((await db.categorias.get(lazer))?.orcamentoMensalCentavos).toBe(30000);
    expect((await db.categorias.get(moradia))?.orcamentoMensalCentavos).toBe(150000);

    await restaurarCategorias(db, anteriores);
    expect((await db.categorias.get(lazer))?.orcamentoMensalCentavos).toBeUndefined();
  });
});

describe('alertaDaCategoria', () => {
  test('frase do alerta pelo gasto da categoria no ciclo de hoje', async () => {
    const { db, restaurantes, lazer } = await novoBanco();
    await definirOrcamentoCategoria(db, restaurantes, { limiteCentavos: 10000, essencial: false });
    const base = { tipo: 'despesa' as const, descricao: '', pago: true, fixa: false, formaPagamento: 'pix' as const, tags: [], criadoEm: 0, atualizadoEm: 0 };
    await db.transacoes.bulkAdd([
      { ...base, valorCentavos: 8500, data: '2026-12-06', categoriaId: restaurantes },
      { ...base, valorCentavos: 9000, data: '2026-12-01', categoriaId: restaurantes }, // ciclo anterior
      { ...base, valorCentavos: 9000, data: '2026-12-06', categoriaId: lazer },
    ]);
    expect(await alertaDaCategoria(db, restaurantes, em('2026-12-10'))).toBe('Restaurantes/Delivery já usou 85% do limite');
    expect(await alertaDaCategoria(db, lazer, em('2026-12-10'))).toBeUndefined();

    await db.transacoes.add({ ...base, valorCentavos: 2000, data: '2026-12-10', categoriaId: restaurantes });
    expect(await alertaDaCategoria(db, restaurantes, em('2026-12-10'))).toBe(`Restaurantes/Delivery passou do limite em ${formatarBRL(500)}`);
  });
});

describe('cadastro de categorias', () => {
  const nova = { nome: 'Academia', tipo: 'despesa' as const, icone: 'caixa', essencial: false, ehSalario: false };
  const nomes = async (db: FinancyDB, tipo: 'despesa' | 'receita') =>
    (await db.categorias.where('tipo').equals(tipo).sortBy('ordem')).filter((c) => !c.arquivada).map((c) => c.nome);

  test('nova categoria vai para o fim do seu tipo; o tipo não muda ao editar', async () => {
    const { db } = await novoBanco();
    const id = await salvarCategoria(db, nova);
    expect((await nomes(db, 'despesa')).at(-1)).toBe('Academia');
    await salvarCategoria(db, { ...nova, nome: 'Academia e esporte', tipo: 'receita', essencial: true }, id);
    expect(await db.categorias.get(id)).toMatchObject({ nome: 'Academia e esporte', tipo: 'despesa', essencial: true });
  });

  test('nome repetido no mesmo tipo é recusado (sem ligar para maiúsculas e acentos); em outro tipo, pode', async () => {
    const { db } = await novoBanco();
    await expect(salvarCategoria(db, { ...nova, nome: 'saude' })).rejects.toThrow('Já existe uma categoria de despesa com esse nome.');
    await expect(salvarCategoria(db, { ...nova, nome: 'Salário' })).resolves.toBeTypeOf('number');
    await expect(salvarCategoria(db, { ...nova, nome: ' ' })).rejects.toThrow('Dê um nome à categoria.');
  });

  test('"é salário" só vale para receitas', async () => {
    const { db } = await novoBanco();
    const id = await salvarCategoria(db, { ...nova, ehSalario: true });
    expect((await db.categorias.get(id))?.ehSalario).toBeFalsy();
  });

  test('arquivar a última ativa do tipo é recusado; reativar volta para o fim', async () => {
    const { db, lazer } = await novoBanco();
    const receitas = await db.categorias.where('tipo').equals('receita').toArray();
    for (const c of receitas.slice(1)) await arquivarCategoria(db, c.id);
    await expect(arquivarCategoria(db, receitas[0]!.id)).rejects.toThrow('Mantenha pelo menos uma categoria de receita.');
    await arquivarCategoria(db, lazer);
    expect(await nomes(db, 'despesa')).not.toContain('Lazer');
    await reativarCategoria(db, lazer);
    expect((await nomes(db, 'despesa')).at(-1)).toBe('Lazer');
  });

  test('mover troca de lugar com a vizinha do mesmo tipo', async () => {
    const { db } = await novoBanco();
    const [primeira, segunda] = await nomes(db, 'despesa');
    const id = (await db.categorias.filter((c) => c.nome === segunda).first())!.id;
    await moverCategoria(db, id, -1);
    expect((await nomes(db, 'despesa')).slice(0, 2)).toEqual([segunda, primeira]);
  });
});
