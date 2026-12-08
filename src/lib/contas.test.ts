import { describe, expect, test } from 'vitest';
import type { Transacao } from '../db/tipos';
import { saldoInicialParaSaldo } from './contas';

let id = 0;
function t(parcial: Partial<Transacao> & Pick<Transacao, 'tipo' | 'valorCentavos'>): Transacao {
  id += 1;
  return {
    id,
    data: '2026-12-01',
    descricao: '',
    pago: true,
    formaPagamento: 'pix',
    fixa: false,
    tags: [],
    criadoEm: 0,
    atualizadoEm: 0,
    ...parcial,
  };
}

describe('saldoInicialParaSaldo', () => {
  test('sem movimentos, o saldo inicial é o próprio saldo de hoje', () => {
    expect(saldoInicialParaSaldo(1, [], 150000)).toBe(150000);
  });

  test('desconta o que já entrou e saiu da conta, inclusive transferências; pendentes não contam', () => {
    const ts = [
      t({ tipo: 'receita', valorCentavos: 300000, contaId: 1 }),
      t({ tipo: 'despesa', valorCentavos: 50000, contaId: 1 }),
      t({ tipo: 'despesa', valorCentavos: 99999, contaId: 1, pago: false }), // pendente
      t({ tipo: 'transferencia', valorCentavos: 20000, contaId: 1, contaDestinoId: 2 }), // sai da 1
      t({ tipo: 'transferencia', valorCentavos: 5000, contaId: 2, contaDestinoId: 1 }), // entra na 1
      t({ tipo: 'despesa', valorCentavos: 7000, contaId: 2 }), // outra conta
    ];
    // Movimento da conta 1: +300000 − 50000 − 20000 + 5000 = +235000. Para ficar com 100000 hoje: 100000 − 235000.
    expect(saldoInicialParaSaldo(1, ts, 100000)).toBe(-135000);
  });
});
