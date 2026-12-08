import { describe, expect, test } from 'vitest';
import type { Transacao } from '../db/tipos';
import { contasDoCiclo, contasPrevistasParecidas, textoConta } from './contasFixas';
import { criarCalendario } from './diasUteis';

const cal = criarCalendario('bancario');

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

describe('contasDoCiclo', () => {
  const ciclo = { inicio: '2026-12-04', fim: '2027-01-06' };
  const hoje = '2026-12-04';
  const aluguel = t({ tipo: 'despesa', valorCentavos: 150000, data: '2026-12-10', vencimento: '2026-12-10', pago: false, fixa: true, recorrenciaId: 1, descricao: 'Aluguel' });
  const internet = t({ tipo: 'despesa', valorCentavos: 10000, data: '2026-12-05', vencimento: '2026-12-06', pago: true, fixa: true, recorrenciaId: 2, descricao: 'Internet' });
  const cafe = t({ tipo: 'despesa', valorCentavos: 800, data: '2026-12-04', descricao: 'Café' });
  const compra = t({ tipo: 'despesa', valorCentavos: 5000, data: '2026-12-20', pago: false, descricao: 'Compra futura' });
  const parcela = t({ tipo: 'despesa', valorCentavos: 10000, data: '2027-01-04', vencimento: '2027-01-04', pago: false, parcelaAtual: 2, totalParcelas: 10, descricao: 'Parcela' });
  const atrasada = t({ tipo: 'despesa', valorCentavos: 3000, data: '2026-11-20', vencimento: '2026-11-20', pago: false, fixa: true, descricao: 'Atrasada' });
  const depois = t({ tipo: 'despesa', valorCentavos: 4000, data: '2027-01-08', vencimento: '2027-01-08', pago: false, fixa: true, descricao: 'Próximo ciclo' });
  const salario = t({ tipo: 'receita', valorCentavos: 300000, data: '2026-12-04', vencimento: '2026-12-05', pago: true, recorrenciaId: 3, descricao: 'Salário' });
  const freela = t({ tipo: 'receita', valorCentavos: 50000, data: '2026-12-15', pago: false, descricao: 'Freela' });
  const todas = [depois, cafe, internet, parcela, compra, aluguel, atrasada, salario, freela];

  test('a pagar: fixas do ciclo, pagas ou não, e pendentes; pendentes primeiro, atrasadas no topo', () => {
    const lista = contasDoCiclo(todas, 'despesa', ciclo, hoje, cal);
    expect(lista.itens.map((i) => i.transacao.descricao)).toEqual(['Atrasada', 'Aluguel', 'Compra futura', 'Parcela', 'Internet']);
  });

  test('totais só do ciclo (a atrasada de antes não entra na conta)', () => {
    const lista = contasDoCiclo(todas, 'despesa', ciclo, hoje, cal);
    expect(lista.totalCentavos).toBe(150000 + 10000 + 5000 + 10000);
    expect(lista.pagoCentavos).toBe(10000);
    expect(lista.faltaCentavos).toBe(165000);
    expect(lista.itens.find((i) => i.transacao === atrasada)?.noCiclo).toBe(false);
  });

  test('a receber: todas as receitas do ciclo', () => {
    const lista = contasDoCiclo(todas, 'receita', ciclo, hoje, cal);
    expect(lista.itens.map((i) => i.transacao.descricao)).toEqual(['Freela', 'Salário']);
    expect(lista.pagoCentavos).toBe(300000);
    expect(lista.faltaCentavos).toBe(50000);
  });

  test('pendente do próximo ciclo aparece se cair nos próximos 7 dias (salário antes da virada)', () => {
    const cicloVelho = { inicio: '2026-11-07', fim: '2026-12-04' };
    const proximo = t({ tipo: 'receita', valorCentavos: 300000, data: '2026-12-05', vencimento: '2026-12-05', pago: false, recorrenciaId: 3, descricao: 'Próximo salário' });
    const lista = contasDoCiclo([proximo], 'receita', cicloVelho, hoje, cal);
    expect(lista.itens.map((i) => i.transacao.descricao)).toEqual(['Próximo salário']);
    expect(lista.totalCentavos).toBe(0);
  });

  test('textos: pendente usa o vencimento; paga, a data do pagamento', () => {
    const lista = contasDoCiclo(todas, 'despesa', ciclo, hoje, cal);
    const texto = (alvo: Transacao) => {
      const item = lista.itens.find((i) => i.transacao === alvo);
      if (!item) throw new Error('item não listado');
      return textoConta(item, hoje);
    };
    expect(texto(aluguel)).toBe('Vence em 6 dias · 10/12');
    expect(texto(internet)).toBe('Pago em 05/12');
    const receitas = contasDoCiclo(todas, 'receita', ciclo, hoje, cal);
    const recebido = receitas.itens.find((i) => i.transacao === salario);
    if (!recebido) throw new Error('salário não listado');
    expect(textoConta(recebido, hoje)).toBe('Recebido em 04/12');
  });
});

describe('contasPrevistasParecidas', () => {
  const aluguel = t({ tipo: 'despesa', valorCentavos: 150000, data: '2026-12-10', vencimento: '2026-12-10', pago: false, fixa: true, recorrenciaId: 1, categoriaId: 1 });
  const luz = t({ tipo: 'despesa', valorCentavos: 9000, data: '2026-12-15', vencimento: '2026-12-15', pago: false, fixa: true, recorrenciaId: 2, categoriaId: 10 });
  const agua = t({ tipo: 'despesa', valorCentavos: 6000, data: '2026-12-08', vencimento: '2026-12-08', pago: false, fixa: true, recorrenciaId: 3, categoriaId: 10 });
  const salario = t({ tipo: 'receita', valorCentavos: 300000, data: '2026-12-05', vencimento: '2026-12-05', pago: false, recorrenciaId: 4, categoriaId: 15 });

  test('pendente gerada, mesmo tipo e categoria, mais próxima primeiro', () => {
    const achadas = contasPrevistasParecidas([aluguel, luz, agua, salario], { tipo: 'despesa', categoriaId: 10, data: '2026-12-06' });
    expect(achadas).toEqual([agua, luz]);
  });

  test('salário recebido antes do dia aparece para a receita', () => {
    expect(contasPrevistasParecidas([aluguel, salario], { tipo: 'receita', categoriaId: 15, data: '2026-12-04' })).toEqual([salario]);
  });

  test('fora da janela (mais de 10 dias à frente ou de 31 para trás), paga, manual ou parcela: não', () => {
    const paga = { ...aluguel, id: 90, pago: true };
    const manual = { ...aluguel, id: 91, recorrenciaId: undefined };
    const parcela = { ...aluguel, id: 92, recorrenciaId: undefined, parcelaAtual: 2, totalParcelas: 3, grupoParcelamentoId: 'g' };
    const alvo = { tipo: 'despesa' as const, categoriaId: 1, data: '2026-12-04' };
    expect(contasPrevistasParecidas([paga, manual, parcela], alvo)).toEqual([]);
    expect(contasPrevistasParecidas([aluguel], { ...alvo, data: '2026-11-29' })).toEqual([]);
    expect(contasPrevistasParecidas([aluguel], { ...alvo, data: '2027-01-11' })).toEqual([]);
    expect(contasPrevistasParecidas([aluguel], { ...alvo, data: '2027-01-10' })).toEqual([aluguel]);
  });

  test('sem categoria escolhida: nada', () => {
    expect(contasPrevistasParecidas([aluguel], { tipo: 'despesa', data: '2026-12-10' })).toEqual([]);
  });

  test('no máximo 3', () => {
    const varias = [1, 2, 3, 4].map((d) => ({ ...luz, id: 100 + d, data: `2026-12-1${d}`, vencimento: `2026-12-1${d}` }));
    expect(contasPrevistasParecidas(varias, { tipo: 'despesa', categoriaId: 10, data: '2026-12-10' })).toHaveLength(3);
  });
});
