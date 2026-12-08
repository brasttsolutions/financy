import 'fake-indexeddb/auto';
import { afterEach, describe, expect, test } from 'vitest';
import { criarDB, type FinancyDB } from './db';
import { carregarContexto, carregarOrcamento } from './orcamentoAtual';
import {
  excluirRecorrencia,
  gerarLancamentosRecorrentes,
  restaurarRecorrencia,
  salvarRecorrencia,
  validarRecorrencia,
  type DadosRecorrencia,
} from './recorrencias';
import { registrarPagamento } from './transacoes';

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
  moradia: number;
  salario: number;
  freela: number;
}

async function novoBanco(): Promise<Banco> {
  contador += 1;
  const db = criarDB(`financy-recorrencias-${contador}`);
  aberto = db;
  const id = async (nome: string) => {
    const c = await db.categorias.filter((x) => x.nome === nome).first();
    if (!c) throw new Error(`seed sem ${nome}`);
    return c.id;
  };
  return { db, moradia: await id('Moradia'), salario: await id('Salário'), freela: await id('Freela/Extra') };
}

function aluguel(categoriaId: number, campos: Partial<DadosRecorrencia> = {}): DadosRecorrencia {
  return {
    tipo: 'despesa',
    valorCentavos: 150000,
    valorVariavel: false,
    descricao: 'Aluguel',
    categoriaId,
    contaId: 1,
    formaPagamento: 'boleto',
    frequencia: 'mensal',
    diaDoMes: 10,
    inicio: '2026-12-04',
    ativa: true,
    ...campos,
  };
}

function salarioMensal(categoriaId: number, campos: Partial<DadosRecorrencia> = {}): DadosRecorrencia {
  return aluguel(categoriaId, {
    tipo: 'receita',
    valorCentavos: 300000,
    descricao: 'Salário',
    formaPagamento: 'pix',
    diaDoMes: undefined,
    diaUtil: 5,
    ...campos,
  });
}

async function daRecorrencia(db: FinancyDB, id: number) {
  return db.transacoes.where('recorrenciaId').equals(id).sortBy('data');
}

describe('validarRecorrencia', () => {
  test('cadastro completo é válido', () => {
    expect(validarRecorrencia(aluguel(1))).toEqual([]);
  });

  test('mensagens de cada problema', () => {
    expect(validarRecorrencia(aluguel(1, { valorCentavos: 0 }))).toEqual(['Informe um valor maior que zero.']);
    expect(validarRecorrencia(aluguel(1, { categoriaId: undefined }))).toEqual(['Escolha uma categoria.']);
    expect(validarRecorrencia(aluguel(1, { diaDoMes: undefined }))).toEqual(['Escolha o dia.']);
    expect(validarRecorrencia(aluguel(1, { diaDoMes: undefined, diaUtil: 11 }))).toEqual(['Escolha o dia.']);
    expect(validarRecorrencia(aluguel(1, { frequencia: 'semanal' }))).toEqual(['Escolha o dia da semana.']);
    expect(validarRecorrencia(aluguel(1, { frequencia: 'anual' }))).toEqual(['Escolha o mês.']);
    expect(validarRecorrencia(aluguel(1, { inicio: '2026-02-30' }))).toEqual(['Data de início inválida.']);
    expect(validarRecorrencia(aluguel(1, { fim: '2026-12-01' }))).toEqual(['O fim precisa ser depois do início.']);
  });
});

describe('gerar lançamentos', () => {
  test('aluguel dia 10 cadastrado em 04/12 gera a conta de 10/12, pendente e fixa', async () => {
    const { db, moradia } = await novoBanco();
    const id = await salvarRecorrencia(db, aluguel(moradia), undefined, em('2026-12-04'));
    const [conta, ...resto] = await daRecorrencia(db, id);
    expect(resto).toEqual([]);
    expect(conta).toMatchObject({ data: '2026-12-10', vencimento: '2026-12-10', pago: false, fixa: true, valorCentavos: 150000 });
  });

  test('abrir o app de novo, ou duas gerações ao mesmo tempo, não duplica', async () => {
    const { db, moradia } = await novoBanco();
    const id = await salvarRecorrencia(db, aluguel(moradia), undefined, em('2026-12-04'));
    await Promise.all([gerarLancamentosRecorrentes(db, em('2026-12-04')), gerarLancamentosRecorrentes(db, em('2026-12-04'))]);
    expect(await gerarLancamentosRecorrentes(db, em('2026-12-05'))).toBe(0);
    expect(await daRecorrencia(db, id)).toHaveLength(1);
  });

  test('lançamento gerado e excluído não volta', async () => {
    const { db, moradia } = await novoBanco();
    const id = await salvarRecorrencia(db, aluguel(moradia), undefined, em('2026-12-04'));
    await db.transacoes.where('recorrenciaId').equals(id).delete();
    await gerarLancamentosRecorrentes(db, em('2026-12-06'));
    expect(await daRecorrencia(db, id)).toEqual([]);
  });

  test('conta fixa gerada já sai do "pode gastar" do ciclo em que vence', async () => {
    const { db, moradia, salario } = await novoBanco();
    await db.transacoes.add({
      tipo: 'receita', valorCentavos: 300000, data: '2026-12-04', categoriaId: salario, descricao: '', pago: true, fixa: false,
      formaPagamento: 'pix', tags: [], criadoEm: 0, atualizadoEm: 0,
    });
    await salvarRecorrencia(db, aluguel(moradia), undefined, em('2026-12-04'));
    const r = await carregarOrcamento(db, em('2026-12-04'));
    expect(r.despesasFixasCentavos).toBe(150000);
  });

  test('salário no 5º dia útil: recebido em 04/12 antecipa o ciclo, e o ciclo novo ganha as contas dele', async () => {
    const { db, moradia, salario } = await novoBanco();
    const idSalario = await salvarRecorrencia(db, salarioMensal(salario), undefined, em('2026-12-04'));
    const idInternet = await salvarRecorrencia(db, aluguel(moradia, { descricao: 'Internet', diaDoMes: 2 }), undefined, em('2026-12-04'));

    const [previsto] = await daRecorrencia(db, idSalario);
    expect(previsto).toMatchObject({ data: '2026-12-05', vencimento: '2026-12-05', pago: false, fixa: false });
    expect(await daRecorrencia(db, idInternet)).toEqual([]); // 02/12 é antes do início; 02/01 ainda fora da janela
    expect((await carregarContexto(db, em('2026-12-04'))).ciclo.inicio).toBe('2026-11-07');

    await registrarPagamento(db, previsto?.id ?? 0, { valorCentavos: 300000, data: '2026-12-04' });
    expect((await carregarContexto(db, em('2026-12-04'))).ciclo).toEqual({ inicio: '2026-12-04', fim: '2027-01-06', dias: 34 });

    await gerarLancamentosRecorrentes(db, em('2026-12-04'));
    expect((await daRecorrencia(db, idInternet)).map((t) => t.data)).toEqual(['2027-01-02']);
    expect((await daRecorrencia(db, idSalario)).map((t) => t.vencimento)).toEqual(['2026-12-05']); // 07/01 já é o próximo ciclo
    const r = await carregarOrcamento(db, em('2026-12-04'));
    expect(r.receitasCentavos).toBe(300000);
    expect(r.despesasFixasCentavos).toBe(150000);
  });

  test('pausada não gera', async () => {
    const { db, moradia } = await novoBanco();
    const id = await salvarRecorrencia(db, aluguel(moradia, { ativa: false }), undefined, em('2026-12-04'));
    expect(await daRecorrencia(db, id)).toEqual([]);
  });
});

describe('salário define o ciclo', () => {
  test('5º dia útil → ciclo no 5º dia útil; dia 10 → ciclo no dia 10', async () => {
    const { db, salario } = await novoBanco();
    const id = await salvarRecorrencia(db, salarioMensal(salario, { diaUtil: 6 }), undefined, em('2026-12-04'));
    expect((await db.config.get(1))?.ciclo).toEqual({ tipo: 'diaUtil', n: 6, sabadoConta: true, antecipacaoMaxDias: 7 });
    await salvarRecorrencia(db, salarioMensal(salario, { diaUtil: undefined, diaDoMes: 10 }), id, em('2026-12-04'));
    expect((await db.config.get(1))?.ciclo).toEqual({ tipo: 'diaFixo', dia: 10 });
  });

  test('receita que não é salário não mexe no ciclo', async () => {
    const { db, freela } = await novoBanco();
    const antes = (await db.config.get(1))?.ciclo;
    await salvarRecorrencia(db, salarioMensal(freela, { diaUtil: undefined, diaDoMes: 20 }), undefined, em('2026-12-04'));
    expect((await db.config.get(1))?.ciclo).toEqual(antes);
  });

  test('recorrência de salário é marcada como salário', async () => {
    const { db, salario, freela } = await novoBanco();
    const s = await salvarRecorrencia(db, salarioMensal(salario), undefined, em('2026-12-04'));
    const f = await salvarRecorrencia(db, salarioMensal(freela), undefined, em('2026-12-04'));
    expect((await db.recorrencias.get(s))?.ehSalario).toBe(true);
    expect((await db.recorrencias.get(f))?.ehSalario).toBe(false);
  });
});

describe('editar e excluir', () => {
  test('editar o valor atualiza a pendente futura e não duplica a já paga', async () => {
    const { db, moradia } = await novoBanco();
    const idAluguel = await salvarRecorrencia(db, aluguel(moradia), undefined, em('2026-12-04'));
    const idInternet = await salvarRecorrencia(db, aluguel(moradia, { descricao: 'Internet', diaDoMes: 6, valorCentavos: 10000 }), undefined, em('2026-12-04'));
    const [internet] = await daRecorrencia(db, idInternet);
    await registrarPagamento(db, internet?.id ?? 0, { valorCentavos: 10000, data: '2026-12-04' });

    await salvarRecorrencia(db, aluguel(moradia, { valorCentavos: 160000 }), idAluguel, em('2026-12-04'));
    await salvarRecorrencia(db, aluguel(moradia, { descricao: 'Internet', diaDoMes: 6, valorCentavos: 12000 }), idInternet, em('2026-12-04'));

    const alugueis = await daRecorrencia(db, idAluguel);
    expect(alugueis.map((t) => [t.data, t.valorCentavos])).toEqual([['2026-12-10', 160000]]);
    const internets = await daRecorrencia(db, idInternet);
    expect(internets.map((t) => [t.vencimento, t.valorCentavos, t.pago])).toEqual([['2026-12-06', 10000, true]]);
  });

  test('mudar o dia move a pendente futura', async () => {
    const { db, moradia } = await novoBanco();
    const id = await salvarRecorrencia(db, aluguel(moradia), undefined, em('2026-12-04'));
    await salvarRecorrencia(db, aluguel(moradia, { diaDoMes: 8 }), id, em('2026-12-04'));
    expect((await daRecorrencia(db, id)).map((t) => t.data)).toEqual(['2026-12-08']);
  });

  test('pausar tira as pendentes futuras', async () => {
    const { db, moradia } = await novoBanco();
    const id = await salvarRecorrencia(db, aluguel(moradia), undefined, em('2026-12-04'));
    await salvarRecorrencia(db, aluguel(moradia, { ativa: false }), id, em('2026-12-04'));
    expect(await daRecorrencia(db, id)).toEqual([]);
  });

  test('excluir tira a recorrência e as pendentes; as pagas ficam; desfazer devolve tudo', async () => {
    const { db, moradia } = await novoBanco();
    const id = await salvarRecorrencia(db, aluguel(moradia), undefined, em('2026-12-04'));
    const paga = await db.transacoes.add({
      tipo: 'despesa', valorCentavos: 150000, data: '2026-11-10', vencimento: '2026-11-10', categoriaId: moradia, descricao: 'Aluguel',
      pago: true, fixa: true, recorrenciaId: id, formaPagamento: 'boleto', tags: [], criadoEm: 0, atualizadoEm: 0,
    });
    const antes = await db.transacoes.toArray();

    const excluido = await excluirRecorrencia(db, id);
    expect(await db.recorrencias.get(id)).toBeUndefined();
    expect(await db.transacoes.toCollection().primaryKeys()).toEqual([paga]);

    if (!excluido) throw new Error('esperava o que foi excluído');
    await restaurarRecorrencia(db, excluido);
    expect(await db.recorrencias.get(id)).toBeDefined();
    expect(await db.transacoes.toArray()).toEqual(antes);
  });
});
