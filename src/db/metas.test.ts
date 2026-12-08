import 'fake-indexeddb/auto';
import { afterEach, describe, expect, test } from 'vitest';
import { formatarBRL } from '../lib/dinheiro';
import { criarDB, type FinancyDB } from './db';
import {
  dadosDaMeta,
  definirMetaEconomia,
  desfazerGuardarSobra,
  excluirMeta,
  guardarSobra,
  lerPedidoNovaMeta,
  movimentarMeta,
  pedidoMetaReserva,
  restaurarMeta,
  restaurarMetaEconomia,
  salvarMeta,
  validarMeta,
  validarMovimento,
  type DadosMeta,
} from './metas';

let contador = 0;
let aberto: FinancyDB | undefined;

afterEach(async () => {
  await aberto?.delete();
  aberto = undefined;
});

/** Meio-dia em São Paulo (15h UTC) da data informada. */
function em(data: string): Date {
  return new Date(`${data}T15:00:00Z`);
}

function novoBanco(): FinancyDB {
  contador += 1;
  aberto = criarDB(`financy-metas-${contador}`);
  return aberto;
}

const VIAGEM: DadosMeta = {
  nome: ' Viagem ',
  valorAlvoCentavos: 600000,
  valorGuardadoCentavos: 0,
  prazo: '2027-11-30',
  protegida: true,
};

describe('validarMeta', () => {
  test('nome, valor e prazo', () => {
    expect(validarMeta(VIAGEM, '2026-12-05')).toEqual([]);
    expect(validarMeta({ ...VIAGEM, nome: '  ', valorAlvoCentavos: 0 }, '2026-12-05')).toEqual([
      'Dê um nome para a meta.',
      'Informe o valor da meta.',
    ]);
    expect(validarMeta({ ...VIAGEM, prazo: '2026-12-04' }, '2026-12-05')).toEqual(['O prazo precisa ser hoje ou depois.']);
    expect(validarMeta({ ...VIAGEM, prazo: '' }, '2026-12-05')).toEqual(['Escolha a data do prazo.']);
  });

  test('ao editar, um prazo que já passou e não mudou é aceito', () => {
    expect(validarMeta({ ...VIAGEM, prazo: '2026-11-30' }, '2026-12-05', '2026-11-30')).toEqual([]);
  });
});

describe('salvarMeta', () => {
  test('criar: guarda o dia de criação, sem movimentos; com prazo, o valor por mês é descartado', async () => {
    const db = novoBanco();
    const id = await salvarMeta(db, { ...VIAGEM, aporteMensalCentavos: 30000 }, undefined, em('2026-12-05'));
    const meta = await db.metas.get(id);
    expect(meta).toEqual({
      id,
      nome: 'Viagem',
      valorAlvoCentavos: 600000,
      valorGuardadoCentavos: 0,
      prazo: '2027-11-30',
      cor: '#4A6B57',
      protegida: true,
      arquivada: false,
      criadaEm: '2026-12-05',
      movimentos: [],
    });
    expect(dadosDaMeta(meta!)).toEqual({ ...VIAGEM, nome: 'Viagem' });
  });

  test('editar mantém o histórico e o dia de criação; tirar o prazo apaga o campo', async () => {
    const db = novoBanco();
    const id = await salvarMeta(db, VIAGEM, undefined, em('2026-12-05'));
    await movimentarMeta(db, id, 20000, em('2026-12-06'));
    await salvarMeta(db, { ...VIAGEM, prazo: undefined, aporteMensalCentavos: 30000, valorGuardadoCentavos: 25000 }, id, em('2026-12-07'));
    const meta = await db.metas.get(id);
    expect(meta).toMatchObject({ criadaEm: '2026-12-05', aporteMensalCentavos: 30000, valorGuardadoCentavos: 25000 });
    expect(meta?.movimentos).toHaveLength(1);
    expect(meta && 'prazo' in meta).toBe(false);
  });
});

describe('guardar e retirar', () => {
  test('movimento entra no histórico com a data de hoje e muda o total; devolve a meta de antes', async () => {
    const db = novoBanco();
    const id = await salvarMeta(db, VIAGEM, undefined, em('2026-12-05'));
    const antes = await movimentarMeta(db, id, 20000, em('2026-12-06'));
    expect(antes.valorGuardadoCentavos).toBe(0);
    await movimentarMeta(db, id, -5000, em('2026-12-07'));
    const meta = await db.metas.get(id);
    expect(meta?.valorGuardadoCentavos).toBe(15000);
    expect(meta?.movimentos.map((m) => [m.data, m.valorCentavos])).toEqual([
      ['2026-12-06', 20000],
      ['2026-12-07', -5000],
    ]);
    await restaurarMeta(db, antes);
    expect((await db.metas.get(id))?.movimentos).toEqual([]);
  });

  test('não retira mais do que está guardado nem aceita zero', async () => {
    const db = novoBanco();
    const id = await salvarMeta(db, { ...VIAGEM, valorGuardadoCentavos: 10000 }, undefined, em('2026-12-05'));
    const meta = (await db.metas.get(id))!;
    expect(validarMovimento(meta, 0)).toBe('Informe um valor maior que zero.');
    expect(validarMovimento(meta, -10001)).toBe(`Esta meta tem ${formatarBRL(10000)} guardados.`);
    expect(validarMovimento(meta, -10000)).toBeUndefined();
    await expect(movimentarMeta(db, id, -10001, em('2026-12-06'))).rejects.toThrow('guardados');
    expect((await db.metas.get(id))?.valorGuardadoCentavos).toBe(10000);
  });
});

describe('excluir', () => {
  test('excluir devolve a meta para o Desfazer', async () => {
    const db = novoBanco();
    const id = await salvarMeta(db, VIAGEM, undefined, em('2026-12-05'));
    const excluida = await excluirMeta(db, id);
    expect(await db.metas.count()).toBe(0);
    await restaurarMeta(db, excluida!);
    expect((await db.metas.get(id))?.nome).toBe('Viagem');
  });
});

describe('guardarSobra', () => {
  test('o movimento fica no fim do ciclo anterior e a sugestão é marcada como respondida', async () => {
    const db = novoBanco();
    const id = await salvarMeta(db, VIAGEM, undefined, em('2026-12-05'));
    const feito = await guardarSobra(db, id, 29000, '2026-12-04', '2026-12-05', em('2026-12-10'));
    expect((await db.metas.get(id))?.movimentos.map((m) => [m.data, m.valorCentavos])).toEqual([['2026-12-04', 29000]]);
    expect((await db.config.get(1))?.sobraAvisadaCiclo).toBe('2026-12-05');

    await desfazerGuardarSobra(db, feito);
    expect((await db.metas.get(id))?.valorGuardadoCentavos).toBe(0);
    expect((await db.config.get(1))?.sobraAvisadaCiclo).toBeUndefined();
  });
});

describe('definirMetaEconomia', () => {
  test('guarda desde quando cada valor vale (no mesmo dia, substitui) e o Desfazer volta ao anterior', async () => {
    const db = novoBanco();
    const primeiro = await definirMetaEconomia(db, { tipo: 'valor', centavos: 30000 }, em('2026-12-10'));
    expect(primeiro).toEqual({ metaEconomia: { tipo: 'valor', centavos: 0 }, metaEconomiaHistorico: undefined });

    await definirMetaEconomia(db, { tipo: 'percentual', percentual: 10 }, em('2026-12-10'));
    const terceiro = await definirMetaEconomia(db, { tipo: 'valor', centavos: 50000 }, em('2027-01-10'));
    const config = await db.config.get(1);
    expect(config?.metaEconomia).toEqual({ tipo: 'valor', centavos: 50000 });
    expect(config?.metaEconomiaHistorico).toEqual([
      { desde: '2026-12-10', meta: { tipo: 'percentual', percentual: 10 } },
      { desde: '2027-01-10', meta: { tipo: 'valor', centavos: 50000 } },
    ]);

    await restaurarMetaEconomia(db, terceiro);
    expect((await db.config.get(1))?.metaEconomiaHistorico).toEqual([{ desde: '2026-12-10', meta: { tipo: 'percentual', percentual: 10 } }]);
    await restaurarMetaEconomia(db, primeiro);
    const desfeito = await db.config.get(1);
    expect(desfeito?.metaEconomia).toEqual({ tipo: 'valor', centavos: 0 });
    expect(desfeito?.metaEconomiaHistorico).toBeUndefined();
  });
});

describe('pedido de nova meta (vindo da tela Investir)', () => {
  test('a meta de reserva vem preenchida e marcada como reserva', () => {
    const pedido = pedidoMetaReserva(1830000, 50000);
    expect(pedido).toEqual({
      modelo: { nome: 'Reserva de emergência', valorAlvoCentavos: 1830000, valorGuardadoCentavos: 0, aporteMensalCentavos: 50000, protegida: true },
      reserva: true,
    });
    // Passa pelo histórico do navegador e volta igual.
    expect(lerPedidoNovaMeta(structuredClone(pedido))).toEqual(pedido);
  });

  test('sem quanto guardar por mês, fica sem aporte', () => {
    expect(pedidoMetaReserva(1830000).modelo).not.toHaveProperty('aporteMensalCentavos');
  });

  test.each([
    ['nada', undefined],
    ['null', null],
    ['texto', 'oi'],
    ['sem modelo', { reserva: true }],
    ['nome vazio', { modelo: { nome: '', valorAlvoCentavos: 100, valorGuardadoCentavos: 0, protegida: true }, reserva: true }],
    ['alvo negativo', { modelo: { nome: 'R', valorAlvoCentavos: -1, valorGuardadoCentavos: 0, protegida: true }, reserva: true }],
    ['alvo quebrado', { modelo: { nome: 'R', valorAlvoCentavos: 1.5, valorGuardadoCentavos: 0, protegida: true }, reserva: true }],
    ['aporte texto', { modelo: { nome: 'R', valorAlvoCentavos: 100, valorGuardadoCentavos: 0, aporteMensalCentavos: '9', protegida: true }, reserva: true }],
    ['filtros do Extrato', { filtros: { categoriaId: 1 } }],
  ])('estado estranho é ignorado: %s', (_nome, estado) => {
    expect(lerPedidoNovaMeta(estado)).toBeUndefined();
  });
});
