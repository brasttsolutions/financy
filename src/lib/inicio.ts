import type { Centavos, Conta, DataISO, Transacao } from '../db/tipos';
import { diferencaEmDias, formatarDataBR, formatarDiaMesCurto, nomeDiaSemana, somarDias } from './datas';
import { proximoDiaUtil, type Calendario } from './diasUteis';
import { formatarBRL } from './dinheiro';
import { dataDeCompetencia, ehDespesaFixa, type ResultadoOrcamento, type Semaforo } from './orcamento';

// Funções puras da tela Início: decidem o que mostrar; os componentes só desenham.

export type EstadoHeroi = 'semRenda' | 'estourouCiclo' | 'passouHoje' | 'normal';

/**
 * Sem renda no ciclo não há o que dividir pelos dias: o Início explica em vez de dizer "passou do limite".
 * Estouro do ciclo vem antes do estouro do dia (é o problema maior).
 */
export function estadoDoHeroi(r: ResultadoOrcamento): EstadoHeroi {
  if (r.receitasCentavos <= 0) return 'semRenda';
  if (r.mes.podeGastarCentavos < 0) return 'estourouCiclo';
  if (r.hoje.podeGastarCentavos < 0) return 'passouHoje';
  return 'normal';
}

export const ROTULO_RITMO: Record<Semaforo, string> = {
  verde: 'No ritmo',
  amarelo: 'Mais devagar',
  laranja: 'No limite',
  vermelho: 'Passou do limite',
};

export interface ContaAVencer {
  transacao: Transacao;
  vencimento: DataISO;
  /** Dias de hoje até o vencimento (negativo se já passou). */
  dias: number;
  /** Último dia para pagar sem multa: o próprio vencimento ou o próximo dia útil bancário. */
  pagarAte: DataISO;
  atrasada: boolean;
}

/**
 * Uma conta pendente vista de hoje. Despesa só fica atrasada depois do próximo dia útil bancário;
 * receita prevista que não chegou nunca fica "atrasada" (não depende de quem a recebe).
 */
export function contaAVencer(t: Transacao, hoje: DataISO, cal: Calendario): ContaAVencer {
  const vencimento = dataDeCompetencia(t);
  const pagarAte = proximoDiaUtil(vencimento, cal);
  return {
    transacao: t,
    vencimento,
    dias: diferencaEmDias(hoje, vencimento),
    pagarAte,
    atrasada: t.tipo === 'despesa' && pagarAte < hoje,
  };
}

/** Atrasadas primeiro, depois por vencimento (e ordem de criação). */
export function compararContas(a: ContaAVencer, b: ContaAVencer): number {
  return (
    Number(b.atrasada) - Number(a.atrasada) ||
    a.vencimento.localeCompare(b.vencimento) ||
    a.transacao.criadoEm - b.transacao.criadoEm
  );
}

/** Despesas e receitas pendentes que vencem até `dias` à frente, mais as atrasadas (no topo). */
export function proximasContas(ts: Transacao[], hoje: DataISO, cal: Calendario, dias = 7): ContaAVencer[] {
  const limite = somarDias(hoje, dias);
  return ts
    .filter((t) => t.tipo !== 'transferencia' && !t.pago && dataDeCompetencia(t) <= limite)
    .map((t) => contaAVencer(t, hoje, cal))
    .sort(compararContas);
}

export function diaMes(data: DataISO): string {
  return formatarDataBR(data).slice(0, 5);
}

export function textoVencimento(c: ContaAVencer, hoje: DataISO): string {
  if (c.transacao.tipo === 'receita') {
    if (c.dias < 0) return `Previsto para ${diaMes(c.vencimento)}`;
    if (c.dias === 0) return 'Previsto para hoje';
    if (c.dias === 1) return 'Previsto para amanhã';
    return `Previsto em ${c.dias} dias · ${diaMes(c.vencimento)}`;
  }
  if (c.atrasada) return `Atrasada · venceu em ${diaMes(c.vencimento)}`;
  if (c.dias < 0) return c.pagarAte === hoje ? 'Pague hoje sem multa' : `Pague até ${diaMes(c.pagarAte)} sem multa`;
  if (c.dias === 0) return 'Vence hoje';
  if (c.dias === 1) return 'Vence amanhã';
  return `Vence em ${c.dias} dias · ${diaMes(c.vencimento)}`;
}

export interface GastoDoDia {
  data: DataISO;
  gastoCentavos: Centavos;
}

/** Gasto variável de cada um dos últimos `dias` dias (terminando hoje), como o motor conta. */
export function gastosPorDia(ts: Transacao[], hoje: DataISO, dias = 7): GastoDoDia[] {
  const inicio = somarDias(hoje, -(dias - 1));
  const porDia = new Map<DataISO, Centavos>();
  for (const t of ts) {
    if (t.tipo !== 'despesa' || ehDespesaFixa(t)) continue;
    const data = dataDeCompetencia(t);
    if (data < inicio || data > hoje) continue;
    porDia.set(data, (porDia.get(data) ?? 0) + t.valorCentavos);
  }
  return Array.from({ length: dias }, (_, i) => {
    const data = somarDias(inicio, i);
    return { data, gastoCentavos: porDia.get(data) ?? 0 };
  });
}

/** Saldo de cada conta: inicial + o que já foi pago ou recebido. Pendentes ainda não mexeram no dinheiro. */
export function saldosDasContas(contas: Conta[], ts: Transacao[]): { porConta: Map<number, Centavos>; totalCentavos: Centavos } {
  const porConta = new Map(contas.map((c) => [c.id, c.saldoInicialCentavos]));
  const mover = (contaId: number | undefined, centavos: Centavos) => {
    if (contaId === undefined) return;
    const atual = porConta.get(contaId);
    if (atual !== undefined) porConta.set(contaId, atual + centavos);
  };
  for (const t of ts) {
    if (!t.pago) continue;
    if (t.tipo === 'receita') mover(t.contaId, t.valorCentavos);
    else if (t.tipo === 'despesa') mover(t.contaId, -t.valorCentavos);
    else {
      mover(t.contaId, -t.valorCentavos);
      mover(t.contaDestinoId, t.valorCentavos);
    }
  }
  const totalCentavos = [...porConta.values()].reduce((soma, v) => soma + v, 0);
  return { porConta, totalCentavos };
}

export function rotuloFimSemana(fim: DataISO, hoje: DataISO): string {
  return fim === hoje ? 'termina hoje' : `até ${nomeDiaSemana(fim)}`;
}

export function rotuloFimCiclo(fim: DataISO, hoje: DataISO): string {
  return fim === hoje ? 'termina hoje' : `até ${formatarDiaMesCurto(fim)}`;
}

/** Linha sob a barra do ciclo. Limite negativo = as contas fixas já passam da renda (não "de -R$ X"). */
export function resumoCiclo(mes: Pick<ResultadoOrcamento['mes'], 'gastoCentavos' | 'limiteCentavos'>): string {
  if (mes.limiteCentavos < 0) return `As contas fixas passam da renda em ${formatarBRL(-mes.limiteCentavos)}`;
  return `Gastou ${formatarBRL(mes.gastoCentavos)} de ${formatarBRL(mes.limiteCentavos)} no ciclo`;
}
