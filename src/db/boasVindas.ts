import { saldoInicialParaSaldo } from '../lib/contas';
import { hojeISO } from '../lib/datas';
import { mesmoNome } from '../lib/ordem';
import { definirRendaPrevista } from './ajustes';
import { salvarConta } from './contas';
import type { FinancyDB } from './db';
import { definirMetaEconomia } from './metas';
import { salvarRecorrencia } from './recorrencias';
import type { Categoria, Centavos, MetaEconomia } from './tipos';

/** Atalhos do passo "contas fixas": a categoria de cada um e se o valor muda todo mês. */
export const ATALHOS_CONTAS_FIXAS: readonly { descricao: string; categoria: string; variavel: boolean }[] = [
  { descricao: 'Aluguel', categoria: 'Moradia', variavel: false },
  { descricao: 'Condomínio', categoria: 'Moradia', variavel: false },
  { descricao: 'Luz', categoria: 'Contas da casa', variavel: true },
  { descricao: 'Água', categoria: 'Contas da casa', variavel: true },
  { descricao: 'Internet', categoria: 'Contas da casa', variavel: false },
  { descricao: 'Celular', categoria: 'Contas da casa', variavel: false },
  { descricao: 'Escola', categoria: 'Educação', variavel: false },
  { descricao: 'Plano de saúde', categoria: 'Saúde', variavel: false },
];

export interface ContaFixaInicial {
  descricao: string;
  valorCentavos: Centavos;
  diaDoMes: number;
}

export interface ContaInicial {
  nome: string;
  saldoCentavos: Centavos;
}

export interface DadosBoasVindas {
  rendaCentavos: Centavos;
  contasFixas: ContaFixaInicial[];
  /** `undefined`: "agora não". */
  metaEconomia?: MetaEconomia;
  /** A primeira substitui a conta principal (nome e saldo); as outras são novas. */
  contas: ContaInicial[];
}

function categoriaDaContaFixa(descricao: string, despesas: Categoria[]): Categoria | undefined {
  const atalho = ATALHOS_CONTAS_FIXAS.find((a) => mesmoNome(a.descricao, descricao));
  const porNome = (nome: string) => despesas.find((c) => mesmoNome(c.nome, nome));
  return (atalho && porNome(atalho.categoria)) ?? porNome('Outros') ?? despesas[0];
}

/**
 * Grava o assistente de primeiro uso de uma vez (tudo ou nada): contas e saldos, contas fixas
 * (recorrências mensais na conta principal), renda prevista e meta de economia valendo a partir de hoje.
 */
export async function concluirBoasVindas(db: FinancyDB, dados: DadosBoasVindas, agora: Date = new Date()): Promise<void> {
  const hoje = hojeISO(agora);
  const tabelas = [db.config, db.contas, db.categorias, db.recorrencias, db.transacoes, db.feriados, db.metas];
  await db.transaction('rw', tabelas, async () => {
    const principal = await db.contas.orderBy('ordem').filter((c) => !c.arquivada).first();
    if (!principal) throw new Error('Conta principal não encontrada.');
    const transacoes = await db.transacoes.toArray();
    const [primeira, ...outras] = dados.contas;
    if (primeira) {
      const saldoInicialCentavos = saldoInicialParaSaldo(principal.id, transacoes, primeira.saldoCentavos);
      await salvarConta(db, { nome: primeira.nome, tipo: principal.tipo, saldoInicialCentavos }, principal.id);
    }
    for (const conta of outras) await salvarConta(db, { nome: conta.nome, tipo: 'corrente', saldoInicialCentavos: conta.saldoCentavos });

    const despesas = (await db.categorias.where('tipo').equals('despesa').sortBy('ordem')).filter((c) => !c.arquivada);
    for (const fixa of dados.contasFixas) {
      const atalho = ATALHOS_CONTAS_FIXAS.find((a) => mesmoNome(a.descricao, fixa.descricao));
      await salvarRecorrencia(
        db,
        {
          tipo: 'despesa',
          valorCentavos: fixa.valorCentavos,
          valorVariavel: atalho?.variavel ?? false,
          descricao: fixa.descricao,
          categoriaId: categoriaDaContaFixa(fixa.descricao, despesas)?.id,
          contaId: principal.id,
          formaPagamento: 'boleto',
          frequencia: 'mensal',
          diaDoMes: fixa.diaDoMes,
          inicio: hoje,
          ativa: true,
        },
        undefined,
        agora,
      );
    }

    if (dados.rendaCentavos > 0) await definirRendaPrevista(db, dados.rendaCentavos, agora);
    if (dados.metaEconomia) await definirMetaEconomia(db, dados.metaEconomia, agora);
    await db.config.update(1, { onboardingConcluido: true });
  });
}

/** "Pular": só marca o primeiro uso como feito (tudo continua com os valores padrão). */
export async function pularBoasVindas(db: FinancyDB): Promise<void> {
  await db.config.update(1, { onboardingConcluido: true });
}
