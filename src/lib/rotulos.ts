import type { FormaPagamento, TipoConta, TipoTransacao } from '../db/tipos';
import type { PeriodoExtrato } from './extrato';

export const ROTULO_FORMA: Record<FormaPagamento, string> = {
  pix: 'PIX',
  boleto: 'Boleto',
  debito: 'Débito',
  dinheiro: 'Dinheiro',
  outro: 'Outro',
};

export const ROTULO_TIPO: Record<TipoTransacao, string> = {
  despesa: 'Despesa',
  receita: 'Receita',
  transferencia: 'Transferência',
};

export const ROTULO_PERIODO: Record<PeriodoExtrato['tipo'], string> = {
  cicloAtual: 'Ciclo atual',
  cicloAnterior: 'Ciclo anterior',
  mesAtual: 'Este mês',
  mesAnterior: 'Mês passado',
  ultimos90: 'Últimos 90 dias',
  tudo: 'Tudo',
  personalizado: 'Personalizado',
};

export const ROTULO_TIPO_CONTA: Record<TipoConta, string> = {
  corrente: 'Conta corrente',
  poupanca: 'Poupança',
  carteira: 'Dinheiro',
  investimento: 'Investimento',
};
