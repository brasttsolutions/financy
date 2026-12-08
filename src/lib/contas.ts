import type { Centavos, Transacao } from '../db/tipos';
import { saldosDasContas } from './inicio';

/**
 * Saldo inicial que faz a conta mostrar `desejadoCentavos` hoje, dados os lançamentos já pagos ou
 * recebidos. Assim a pessoa digita "quanto tem hoje" e o histórico continua batendo.
 */
export function saldoInicialParaSaldo(contaId: number, transacoes: Transacao[], desejadoCentavos: Centavos): Centavos {
  const conta = { id: contaId, nome: '', tipo: 'corrente' as const, saldoInicialCentavos: 0, cor: '', arquivada: false, ordem: 0 };
  const movimento = saldosDasContas([conta], transacoes).porConta.get(contaId) ?? 0;
  return desejadoCentavos - movimento;
}
