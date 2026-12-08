import 'fake-indexeddb/auto';
import { afterEach, describe, expect, test } from 'vitest';
import { definirRendaPrevista, definirReservaSeguranca } from './ajustes';
import { criarDB, type FinancyDB } from './db';
import { definirMetaEconomia, guardarSobra, movimentarMeta, salvarMeta } from './metas';
import { carregarContexto, carregarOrcamento } from './orcamentoAtual';
import type { Transacao } from './tipos';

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

interface Banco {
  db: FinancyDB;
  salarioId: number;
  mercadoId: number;
  lancar(t: Partial<Transacao> & Pick<Transacao, 'tipo' | 'valorCentavos' | 'data'>): Promise<void>;
}

async function novoBanco(rendaPrevistaCentavos = 0): Promise<Banco> {
  contador += 1;
  const db = criarDB(`financy-orcamento-${contador}`);
  aberto = db;
  await db.config.update(1, { rendaMensalPrevistaCentavos: rendaPrevistaCentavos });
  const salarioId = (await db.categorias.filter((c) => c.nome === 'Salário').first())?.id;
  const mercadoId = (await db.categorias.filter((c) => c.nome === 'Alimentação/Mercado').first())?.id;
  if (salarioId === undefined || mercadoId === undefined) throw new Error('seed sem categorias');
  return {
    db,
    salarioId,
    mercadoId,
    async lancar(t) {
      await db.transacoes.add({
        descricao: '',
        pago: true,
        fixa: false,
        formaPagamento: 'pix',
        tags: [],
        criadoEm: 0,
        atualizadoEm: 0,
        categoriaId: t.tipo === 'receita' ? salarioId : mercadoId,
        ...t,
      });
    },
  };
}

describe('receita prevista', () => {
  test('sem salário lançado no ciclo, usa a renda prevista da configuração', async () => {
    const { db } = await novoBanco(300000);
    const r = await carregarOrcamento(db, em('2026-11-20'));
    expect(r.ciclo).toMatchObject({ inicio: '2026-11-07', fim: '2026-12-04', diasRestantes: 15 });
    expect(r.receitasCentavos).toBe(300000);
    expect(r.hoje.limiteCentavos).toBe(20000);
  });

  test('salário lançado no ciclo não soma com a renda prevista', async () => {
    const banco = await novoBanco(300000);
    await banco.lancar({ tipo: 'receita', valorCentavos: 280000, data: '2026-11-09' });
    const r = await carregarOrcamento(banco.db, em('2026-11-20'));
    expect(r.receitasCentavos).toBe(280000);
  });

  test('receita de outra categoria soma com a renda prevista', async () => {
    const banco = await novoBanco(300000);
    const freelaId = (await banco.db.categorias.filter((c) => c.nome === 'Freela/Extra').first())?.id;
    await banco.lancar({ tipo: 'receita', valorCentavos: 50000, data: '2026-11-09', categoriaId: freelaId });
    const r = await carregarOrcamento(banco.db, em('2026-11-20'));
    expect(r.receitasCentavos).toBe(350000);
  });
});

describe('salário antecipado', () => {
  test('salário pago em 04/12/2026 (4º dia útil) faz o ciclo começar no mesmo dia', async () => {
    const banco = await novoBanco();
    await banco.lancar({ tipo: 'receita', valorCentavos: 300000, data: '2026-12-04' });
    const contexto = await carregarContexto(banco.db, em('2026-12-04'));
    expect(contexto.ciclo).toEqual({ inicio: '2026-12-04', fim: '2027-01-06', dias: 34 });
    expect(contexto.cicloAnterior).toEqual({ inicio: '2026-11-07', fim: '2026-12-03', dias: 27 });
    const r = await carregarOrcamento(banco.db, em('2026-12-04'));
    expect(r.receitasCentavos).toBe(300000);
  });

  test('salário ainda pendente não antecipa o ciclo', async () => {
    const banco = await novoBanco();
    await banco.lancar({ tipo: 'receita', valorCentavos: 300000, data: '2026-12-04', pago: false });
    const contexto = await carregarContexto(banco.db, em('2026-12-04'));
    expect(contexto.ciclo.inicio).toBe('2026-11-07');
  });
});

describe('estouro entre ciclos', () => {
  test('o estouro de um ciclo completo é descontado do ciclo seguinte', async () => {
    const banco = await novoBanco();
    await banco.lancar({ tipo: 'despesa', valorCentavos: 1000, data: '2026-10-10' }); // começo do uso
    await banco.lancar({ tipo: 'receita', valorCentavos: 100000, data: '2026-11-07' });
    await banco.lancar({ tipo: 'despesa', valorCentavos: 150000, data: '2026-11-15' }); // estoura 50000
    await banco.lancar({ tipo: 'receita', valorCentavos: 300000, data: '2026-12-05' });
    const r = await carregarOrcamento(banco.db, em('2026-12-10'));
    expect(r.ciclo.inicio).toBe('2026-12-05');
    expect(r.disponivelCentavos).toBe(250000);
  });

  test('o ciclo em que você começou a usar o app não passa estouro', async () => {
    const banco = await novoBanco();
    await banco.lancar({ tipo: 'despesa', valorCentavos: 80000, data: '2026-11-20' });
    await banco.lancar({ tipo: 'receita', valorCentavos: 300000, data: '2026-12-05' });
    const r = await carregarOrcamento(banco.db, em('2026-12-10'));
    expect(r.disponivelCentavos).toBe(300000);
  });

  test('a sobra de um ciclo não passa para o seguinte', async () => {
    const banco = await novoBanco();
    await banco.lancar({ tipo: 'despesa', valorCentavos: 1000, data: '2026-10-10' });
    await banco.lancar({ tipo: 'receita', valorCentavos: 300000, data: '2026-11-07' });
    await banco.lancar({ tipo: 'despesa', valorCentavos: 10000, data: '2026-11-15' });
    await banco.lancar({ tipo: 'receita', valorCentavos: 300000, data: '2026-12-05' });
    const r = await carregarOrcamento(banco.db, em('2026-12-10'));
    expect(r.disponivelCentavos).toBe(300000);
  });
});

describe('metas protegidas', () => {
  const viagem = { nome: 'Viagem', valorAlvoCentavos: 600000, valorGuardadoCentavos: 0, prazo: '2027-11-30', protegida: true };

  test('o plano da meta sai do disponível; guardar abaixo do plano não muda, acima reserva o guardado, retirar devolve', async () => {
    const banco = await novoBanco();
    await banco.lancar({ tipo: 'receita', valorCentavos: 300000, data: '2026-12-05' });
    const id = await salvarMeta(banco.db, viagem, undefined, em('2026-12-05'));
    const disponivel = async () => (await carregarOrcamento(banco.db, em('2026-12-10'))).disponivelCentavos;

    expect(await disponivel()).toBe(250000);
    await movimentarMeta(banco.db, id, 20000, em('2026-12-06'));
    expect(await disponivel()).toBe(250000);
    await movimentarMeta(banco.db, id, 50000, em('2026-12-07'));
    expect(await disponivel()).toBe(230000);
    await movimentarMeta(banco.db, id, -10000, em('2026-12-08'));
    expect(await disponivel()).toBe(240000);
  });

  test('meta não protegida não mexe no disponível; meta de economia maior prevalece', async () => {
    const banco = await novoBanco();
    await banco.lancar({ tipo: 'receita', valorCentavos: 300000, data: '2026-12-05' });
    await salvarMeta(banco.db, { ...viagem, protegida: false }, undefined, em('2026-12-05'));
    expect((await carregarOrcamento(banco.db, em('2026-12-10'))).disponivelCentavos).toBe(300000);

    await salvarMeta(banco.db, viagem, undefined, em('2026-12-05'));
    await banco.db.config.update(1, { metaEconomia: { tipo: 'valor', centavos: 80000 } });
    expect((await carregarOrcamento(banco.db, em('2026-12-10'))).economiaCentavos).toBe(80000);
  });

  test('a reserva das metas também vale nos ciclos passados (estouro)', async () => {
    const banco = await novoBanco();
    await banco.lancar({ tipo: 'despesa', valorCentavos: 1000, data: '2026-10-10' }); // começo do uso
    await salvarMeta(banco.db, { ...viagem, prazo: undefined, aporteMensalCentavos: 50000 }, undefined, em('2026-11-07'));
    await banco.lancar({ tipo: 'receita', valorCentavos: 100000, data: '2026-11-07' });
    await banco.lancar({ tipo: 'despesa', valorCentavos: 60000, data: '2026-11-15' }); // 100000 − 50000 − 60000 = −10000
    await banco.lancar({ tipo: 'receita', valorCentavos: 300000, data: '2026-12-05' });
    const r = await carregarOrcamento(banco.db, em('2026-12-10'));
    expect(r.disponivelCentavos).toBe(240000);
  });
});

describe('meta de economia', () => {
  test('definida hoje, não vale para os ciclos que já passaram (não inventa estouro)', async () => {
    const banco = await novoBanco();
    await banco.lancar({ tipo: 'despesa', valorCentavos: 1000, data: '2026-10-10' }); // começo do uso
    await banco.lancar({ tipo: 'receita', valorCentavos: 100000, data: '2026-11-07' });
    await banco.lancar({ tipo: 'despesa', valorCentavos: 90000, data: '2026-11-15' }); // sobram 10000
    await banco.lancar({ tipo: 'receita', valorCentavos: 300000, data: '2026-12-05' });
    await definirMetaEconomia(banco.db, { tipo: 'valor', centavos: 30000 }, em('2026-12-10'));
    const r = await carregarOrcamento(banco.db, em('2026-12-10'));
    expect(r.economiaCentavos).toBe(30000);
    expect(r.disponivelCentavos).toBe(270000);
    expect(r.sobraCicloAnteriorCentavos).toBe(10000);
  });

  test('mudar a meta de economia não refaz as contas dos ciclos que já passaram', async () => {
    const banco = await novoBanco();
    await banco.lancar({ tipo: 'despesa', valorCentavos: 1000, data: '2026-10-10' });
    await banco.lancar({ tipo: 'receita', valorCentavos: 300000, data: '2026-11-07' });
    await definirMetaEconomia(banco.db, { tipo: 'valor', centavos: 30000 }, em('2026-11-10'));
    await banco.lancar({ tipo: 'despesa', valorCentavos: 280000, data: '2026-11-15' }); // 300000 − 30000 − 280000 = −10000
    await banco.lancar({ tipo: 'receita', valorCentavos: 300000, data: '2026-12-05' });
    await definirMetaEconomia(banco.db, { tipo: 'valor', centavos: 0 }, em('2026-12-10'));
    const r = await carregarOrcamento(banco.db, em('2026-12-10'));
    expect(r.disponivelCentavos).toBe(290000);
  });
});

describe('renda prevista e reserva de segurança', () => {
  test('mudar a renda prevista hoje não muda o estouro do ciclo passado', async () => {
    const banco = await novoBanco(300000);
    await banco.lancar({ tipo: 'despesa', valorCentavos: 1000, data: '2026-10-10' }); // começo do uso
    await banco.lancar({ tipo: 'despesa', valorCentavos: 280000, data: '2026-11-15' }); // sem salário: renda prevista 300000, sobram 20000
    await banco.lancar({ tipo: 'receita', valorCentavos: 300000, data: '2026-12-05' });
    await definirRendaPrevista(banco.db, 100000, em('2026-12-10'));
    const r = await carregarOrcamento(banco.db, em('2026-12-10'));
    expect(r.disponivelCentavos).toBe(300000);
    expect(r.sobraCicloAnteriorCentavos).toBe(20000);
  });

  test('mudar a reserva de segurança hoje não muda o estouro do ciclo passado', async () => {
    const banco = await novoBanco();
    await banco.lancar({ tipo: 'despesa', valorCentavos: 1000, data: '2026-10-10' });
    await banco.lancar({ tipo: 'receita', valorCentavos: 300000, data: '2026-11-07' });
    await banco.lancar({ tipo: 'despesa', valorCentavos: 290000, data: '2026-11-15' }); // sem reserva, sobram 10000
    await banco.lancar({ tipo: 'receita', valorCentavos: 300000, data: '2026-12-05' });
    await definirReservaSeguranca(banco.db, 50000, em('2026-12-10'));
    const r = await carregarOrcamento(banco.db, em('2026-12-10'));
    expect(r.disponivelCentavos).toBe(250000);
    expect(r.sobraCicloAnteriorCentavos).toBe(10000);
  });
});

describe('sobra do ciclo anterior', () => {
  async function comSobra() {
    const banco = await novoBanco();
    await banco.lancar({ tipo: 'despesa', valorCentavos: 1000, data: '2026-10-10' });
    await banco.lancar({ tipo: 'receita', valorCentavos: 300000, data: '2026-11-07' });
    await banco.lancar({ tipo: 'despesa', valorCentavos: 10000, data: '2026-11-15' });
    await banco.lancar({ tipo: 'receita', valorCentavos: 300000, data: '2026-12-05' });
    return banco;
  }

  test('o que sobrou do ciclo anterior completo', async () => {
    const banco = await comSobra();
    expect((await carregarOrcamento(banco.db, em('2026-12-10'))).sobraCicloAnteriorCentavos).toBe(290000);
  });

  test('sem sobra quando o ciclo anterior foi o primeiro (incompleto) ou estourou', async () => {
    const banco = await novoBanco();
    await banco.lancar({ tipo: 'receita', valorCentavos: 300000, data: '2026-11-20' });
    await banco.lancar({ tipo: 'receita', valorCentavos: 300000, data: '2026-12-05' });
    expect((await carregarOrcamento(banco.db, em('2026-12-10'))).sobraCicloAnteriorCentavos).toBe(0);

    await banco.lancar({ tipo: 'despesa', valorCentavos: 1000, data: '2026-10-10' });
    await banco.lancar({ tipo: 'despesa', valorCentavos: 400000, data: '2026-11-21' });
    expect((await carregarOrcamento(banco.db, em('2026-12-10'))).sobraCicloAnteriorCentavos).toBe(0);
  });

  test('guardar a sobra numa meta protegida não tira do ciclo atual e zera a sobra', async () => {
    const banco = await comSobra();
    const id = await salvarMeta(
      banco.db,
      { nome: 'Reserva', valorAlvoCentavos: 1000000, valorGuardadoCentavos: 0, protegida: true },
      undefined,
      em('2026-12-10'),
    );
    await guardarSobra(banco.db, id, 290000, '2026-12-04', '2026-12-05', em('2026-12-10'));
    const r = await carregarOrcamento(banco.db, em('2026-12-10'));
    expect(r.disponivelCentavos).toBe(300000);
    expect(r.sobraCicloAnteriorCentavos).toBe(0);
  });
});
