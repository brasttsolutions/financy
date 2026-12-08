import { describe, expect, test } from 'vitest';
import type { Conta, Transacao } from '../db/tipos';
import { criarCalendario } from './diasUteis';
import {
  estadoDoHeroi,
  gastosPorDia,
  proximasContas,
  ROTULO_RITMO,
  rotuloFimCiclo,
  rotuloFimSemana,
  resumoCiclo,
  saldosDasContas,
  textoVencimento,
} from './inicio';
import { calcularOrcamento, type LancamentoOrcamento } from './orcamento';

/** Intl usa espaço inquebrável depois do "R$". */
const nbsp = (s: string) => s.replace(/\u00a0/g, ' ');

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

/** Ciclo de 30 dias; hoje é o primeiro dia. */
function orcamento(lancamentos: LancamentoOrcamento[]) {
  return calcularOrcamento({
    hoje: '2026-12-01',
    ciclo: { inicio: '2026-12-01', fim: '2026-12-30' },
    inicioSemana: 1,
    lancamentos,
    receitaPrevistaExtraCentavos: 0,
    metaEconomia: { tipo: 'valor', centavos: 0 },
    aportesMetasProtegidasCentavos: 0,
    retiradasMetasProtegidasCentavos: 0,
    reservaSegurancaCentavos: 0,
    estouroCicloAnteriorCentavos: 0,
  });
}

describe('estadoDoHeroi', () => {
  test('sem nenhuma renda no ciclo: semRenda (mesmo com gastos)', () => {
    expect(estadoDoHeroi(orcamento([t({ tipo: 'despesa', valorCentavos: 1250, data: '2026-12-01' })]))).toBe('semRenda');
  });

  test('com renda e sem gastos: normal', () => {
    expect(estadoDoHeroi(orcamento([t({ tipo: 'receita', valorCentavos: 300000, data: '2026-12-01' })]))).toBe('normal');
  });

  test('passou do limite de hoje, mas o ciclo ainda tem saldo: passouHoje', () => {
    // 30.000 em 30 dias = 1.000 por dia; gastar 2.000 hoje passa o dia, não o ciclo.
    const r = orcamento([
      t({ tipo: 'receita', valorCentavos: 30000, data: '2026-12-01' }),
      t({ tipo: 'despesa', valorCentavos: 2000, data: '2026-12-01' }),
    ]);
    expect(estadoDoHeroi(r)).toBe('passouHoje');
  });

  test('gastou mais do que o ciclo inteiro: estourouCiclo (tem prioridade sobre passouHoje)', () => {
    const r = orcamento([
      t({ tipo: 'receita', valorCentavos: 1000, data: '2026-12-01' }),
      t({ tipo: 'despesa', valorCentavos: 5000, data: '2026-12-01' }),
    ]);
    expect(estadoDoHeroi(r)).toBe('estourouCiclo');
  });
});

test('rótulos do ritmo seguem o sistema visual', () => {
  expect(ROTULO_RITMO).toEqual({ verde: 'No ritmo', amarelo: 'Mais devagar', laranja: 'No limite', vermelho: 'Passou do limite' });
});

describe('proximasContas', () => {
  const cal = criarCalendario('bancario');
  // 2026-12-05 é sábado; 2026-12-07, segunda.
  const sabado = t({ tipo: 'despesa', valorCentavos: 100, data: '2026-12-01', vencimento: '2026-12-05', pago: false, descricao: 'Sábado' });
  const atrasada = t({ tipo: 'despesa', valorCentavos: 200, data: '2026-12-03', pago: false, descricao: 'Atrasada' });
  const hoje = t({ tipo: 'despesa', valorCentavos: 300, data: '2026-12-07', pago: false, descricao: 'Hoje' });
  const amanha = t({ tipo: 'despesa', valorCentavos: 400, data: '2026-12-08', pago: false, descricao: 'Amanhã' });
  const seteDias = t({ tipo: 'despesa', valorCentavos: 500, data: '2026-12-14', pago: false, descricao: 'Sete dias' });
  const oitoDias = t({ tipo: 'despesa', valorCentavos: 600, data: '2026-12-15', pago: false, descricao: 'Oito dias' });
  const paga = t({ tipo: 'despesa', valorCentavos: 700, data: '2026-12-08', pago: true, descricao: 'Paga' });
  const receita = t({ tipo: 'receita', valorCentavos: 800, data: '2026-12-08', pago: false, descricao: 'Receita' });
  const todas = [seteDias, oitoDias, paga, receita, amanha, hoje, sabado, atrasada];

  test('pendentes (despesas e receitas) até 7 dias à frente; atrasadas primeiro, depois por vencimento', () => {
    const contas = proximasContas(todas, '2026-12-07', cal);
    expect(contas.map((c) => c.transacao.descricao)).toEqual(['Atrasada', 'Sábado', 'Hoje', 'Amanhã', 'Receita', 'Sete dias']);
  });

  test('transferência pendente não entra', () => {
    const tr = t({ tipo: 'transferencia', valorCentavos: 100, data: '2026-12-08', pago: false, contaDestinoId: 2 });
    expect(proximasContas([tr], '2026-12-07', cal)).toEqual([]);
  });

  test('receita prevista que não chegou nunca fica "atrasada"', () => {
    const salario = t({ tipo: 'receita', valorCentavos: 100, data: '2026-12-01', pago: false });
    expect(proximasContas([salario], '2026-12-07', cal)[0]?.atrasada).toBe(false);
  });

  test('o vencimento vale mais que a data do lançamento', () => {
    const [c] = proximasContas([sabado], '2026-12-07', cal);
    expect(c?.vencimento).toBe('2026-12-05');
  });

  test('conta que vence no sábado só fica atrasada depois do próximo dia útil bancário', () => {
    expect(proximasContas([sabado], '2026-12-07', cal)[0]?.atrasada).toBe(false);
    expect(proximasContas([sabado], '2026-12-08', cal)[0]?.atrasada).toBe(true);
  });

  test('textos de vencimento', () => {
    const texto = (tr: Transacao, dia: string) => {
      const [c] = proximasContas([tr], dia, cal);
      if (!c) throw new Error('conta não listada');
      return textoVencimento(c, dia);
    };
    expect(texto(hoje, '2026-12-07')).toBe('Vence hoje');
    expect(texto(amanha, '2026-12-07')).toBe('Vence amanhã');
    expect(texto(seteDias, '2026-12-07')).toBe('Vence em 7 dias · 14/12');
    expect(texto(atrasada, '2026-12-07')).toBe('Atrasada · venceu em 03/12');
    expect(texto(sabado, '2026-12-07')).toBe('Pague hoje sem multa');
    expect(texto(sabado, '2026-12-06')).toBe('Pague até 07/12 sem multa');
  });

  test('textos de receita prevista', () => {
    const texto = (tr: Transacao, dia: string) => {
      const [c] = proximasContas([tr], dia, cal);
      if (!c) throw new Error('receita não listada');
      return textoVencimento(c, dia);
    };
    expect(texto(receita, '2026-12-08')).toBe('Previsto para hoje');
    expect(texto(receita, '2026-12-07')).toBe('Previsto para amanhã');
    expect(texto(receita, '2026-12-05')).toBe('Previsto em 3 dias · 08/12');
    expect(texto(receita, '2026-12-10')).toBe('Previsto para 08/12');
  });
});

describe('resumoCiclo', () => {
  test('gasto de quanto no ciclo', () => {
    expect(nbsp(resumoCiclo({ gastoCentavos: 1250, limiteCentavos: 300000 }))).toBe('Gastou R$ 12,50 de R$ 3.000,00 no ciclo');
  });

  test('contas fixas maiores que a renda: explica em vez de "de -R$ X"', () => {
    expect(nbsp(resumoCiclo({ gastoCentavos: 0, limiteCentavos: -50000 }))).toBe('As contas fixas passam da renda em R$ 500,00');
  });
});

describe('gastosPorDia', () => {
  test('7 dias terminando hoje, só despesas variáveis, pela data de competência', () => {
    const ts = [
      t({ tipo: 'despesa', valorCentavos: 1000, data: '2026-12-07' }),
      t({ tipo: 'despesa', valorCentavos: 500, data: '2026-12-07', pago: false }),
      t({ tipo: 'despesa', valorCentavos: 9999, data: '2026-12-07', fixa: true }),
      t({ tipo: 'despesa', valorCentavos: 8888, data: '2026-12-07', parcelaAtual: 2, totalParcelas: 3 }),
      t({ tipo: 'despesa', valorCentavos: 7777, data: '2026-12-07', recorrenciaId: 1 }),
      t({ tipo: 'receita', valorCentavos: 6666, data: '2026-12-07' }),
      t({ tipo: 'transferencia', valorCentavos: 5555, data: '2026-12-07', contaDestinoId: 2 }),
      t({ tipo: 'despesa', valorCentavos: 300, data: '2026-12-01' }),
      t({ tipo: 'despesa', valorCentavos: 250, data: '2026-12-02', vencimento: '2026-12-03' }),
      t({ tipo: 'despesa', valorCentavos: 700, data: '2026-11-30' }),
    ];
    expect(gastosPorDia(ts, '2026-12-07')).toEqual([
      { data: '2026-12-01', gastoCentavos: 300 },
      { data: '2026-12-02', gastoCentavos: 0 },
      { data: '2026-12-03', gastoCentavos: 250 },
      { data: '2026-12-04', gastoCentavos: 0 },
      { data: '2026-12-05', gastoCentavos: 0 },
      { data: '2026-12-06', gastoCentavos: 0 },
      { data: '2026-12-07', gastoCentavos: 1500 },
    ]);
  });
});

describe('saldosDasContas', () => {
  const conta = (id: number, saldoInicialCentavos: number): Conta => ({
    id,
    nome: `Conta ${id}`,
    tipo: 'corrente',
    saldoInicialCentavos,
    cor: '',
    arquivada: false,
    ordem: id,
  });
  const contas = [conta(1, 10000), conta(2, 0)];
  const base = [
    t({ tipo: 'receita', valorCentavos: 5000, data: '2026-12-01', contaId: 1 }),
    t({ tipo: 'despesa', valorCentavos: 2000, data: '2026-12-02', contaId: 1 }),
    t({ tipo: 'despesa', valorCentavos: 999, data: '2026-12-03', contaId: 1, pago: false }),
    t({ tipo: 'despesa', valorCentavos: 100, data: '2026-12-03', contaId: 3 }),
  ];
  const transferencia = t({ tipo: 'transferencia', valorCentavos: 3000, data: '2026-12-04', contaId: 1, contaDestinoId: 2 });

  test('saldo inicial + receitas pagas − despesas pagas; pendentes e contas de fora não contam', () => {
    const { porConta, totalCentavos } = saldosDasContas(contas, base);
    expect([porConta.get(1), porConta.get(2), totalCentavos]).toEqual([13000, 0, 13000]);
  });

  test('transferência tira de uma conta e põe na outra, sem mudar o total', () => {
    const { porConta, totalCentavos } = saldosDasContas(contas, [...base, transferencia]);
    expect([porConta.get(1), porConta.get(2), totalCentavos]).toEqual([10000, 3000, 13000]);
  });
});

describe('rótulos de fim de período', () => {
  test('semana', () => {
    expect(rotuloFimSemana('2026-12-06', '2026-12-04')).toBe('até domingo');
    expect(rotuloFimSemana('2026-12-04', '2026-12-04')).toBe('termina hoje');
  });

  test('ciclo', () => {
    expect(rotuloFimCiclo('2027-01-06', '2026-12-04')).toBe('até 6 de jan.');
    expect(rotuloFimCiclo('2026-12-04', '2026-12-04')).toBe('termina hoje');
  });
});
