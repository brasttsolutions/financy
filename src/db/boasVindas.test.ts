import 'fake-indexeddb/auto';
import { afterEach, describe, expect, test } from 'vitest';
import { concluirBoasVindas, pularBoasVindas } from './boasVindas';
import { criarDB, type FinancyDB } from './db';
import { CONFIG_PADRAO } from './seed';

let contador = 0;
let aberto: FinancyDB | undefined;

afterEach(async () => {
  await aberto?.delete();
  aberto = undefined;
});

function novoBanco(): FinancyDB {
  contador += 1;
  aberto = criarDB(`financy-boas-vindas-${contador}`);
  return aberto;
}

const em = (data: string) => new Date(`${data}T15:00:00Z`);
const nomeDaCategoria = async (db: FinancyDB, id: number) => (await db.categorias.get(id))?.nome;

describe('concluirBoasVindas', () => {
  test('grava renda, contas fixas, meta de economia e saldos, e marca o primeiro uso como feito', async () => {
    const db = novoBanco();
    await concluirBoasVindas(
      db,
      {
        rendaCentavos: 450000,
        contasFixas: [
          { descricao: 'Aluguel', valorCentavos: 150000, diaDoMes: 10 },
          { descricao: 'Luz', valorCentavos: 18000, diaDoMes: 15 },
          { descricao: 'Academia', valorCentavos: 9990, diaDoMes: 5 },
        ],
        metaEconomia: { tipo: 'percentual', percentual: 10 },
        contas: [
          { nome: 'Nubank', saldoCentavos: 230000 },
          { nome: 'Carteira', saldoCentavos: 5000 },
        ],
      },
      em('2026-12-07'),
    );

    const config = (await db.config.get(1))!;
    expect(config.onboardingConcluido).toBe(true);
    expect(config.rendaMensalPrevistaCentavos).toBe(450000);
    expect(config.rendaPrevistaHistorico).toEqual([
      { desde: '0000-01-01', centavos: 0 },
      { desde: '2026-12-07', centavos: 450000 },
    ]);
    expect(config.metaEconomia).toEqual({ tipo: 'percentual', percentual: 10 });
    expect(config.metaEconomiaHistorico).toEqual([{ desde: '2026-12-07', meta: { tipo: 'percentual', percentual: 10 } }]);

    const contas = await db.contas.orderBy('ordem').toArray();
    expect(contas.map((c) => [c.nome, c.saldoInicialCentavos, c.arquivada])).toEqual([
      ['Nubank', 230000, false],
      ['Carteira', 5000, false],
    ]);

    const fixas = await db.recorrencias.toArray();
    expect(fixas).toHaveLength(3);
    for (const r of fixas) {
      expect(r).toMatchObject({ tipo: 'despesa', frequencia: 'mensal', inicio: '2026-12-07', ativa: true, ehSalario: false, contaId: contas[0]!.id });
    }
    const [aluguel, luz, academia] = fixas;
    expect(aluguel).toMatchObject({ descricao: 'Aluguel', valorCentavos: 150000, diaDoMes: 10, valorVariavel: false });
    expect(await nomeDaCategoria(db, aluguel!.categoriaId)).toBe('Moradia');
    expect(luz).toMatchObject({ descricao: 'Luz', valorVariavel: true });
    expect(await nomeDaCategoria(db, luz!.categoriaId)).toBe('Contas da casa');
    expect(await nomeDaCategoria(db, academia!.categoriaId)).toBe('Outros');
    // As contas fixas do ciclo já viram lançamentos pendentes (não mexem no saldo).
    expect(await db.transacoes.where('recorrenciaId').equals(aluguel!.id).count()).toBeGreaterThan(0);
  });

  test('"agora não" na meta de economia deixa a meta como estava', async () => {
    const db = novoBanco();
    await concluirBoasVindas(db, { rendaCentavos: 300000, contasFixas: [], contas: [{ nome: 'Conta principal', saldoCentavos: 0 }] }, em('2026-12-07'));
    const config = (await db.config.get(1))!;
    expect(config.metaEconomia).toEqual(CONFIG_PADRAO.metaEconomia);
    expect(config.metaEconomiaHistorico).toBeUndefined();
  });

  test('renda zero não cria histórico', async () => {
    const db = novoBanco();
    await concluirBoasVindas(db, { rendaCentavos: 0, contasFixas: [], contas: [{ nome: 'Conta principal', saldoCentavos: 0 }] }, em('2026-12-07'));
    expect((await db.config.get(1))!.rendaPrevistaHistorico).toBeUndefined();
  });
});

describe('pularBoasVindas', () => {
  test('só marca o primeiro uso como feito', async () => {
    const db = novoBanco();
    await pularBoasVindas(db);
    expect(await db.config.get(1)).toEqual({ ...CONFIG_PADRAO, onboardingConcluido: true });
    expect(await db.recorrencias.count()).toBe(0);
  });
});
