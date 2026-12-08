import { Dexie, type EntityTable, type Transaction } from 'dexie';
import { ICONE_DO_EMOJI } from './icones';
import { CATEGORIAS_PADRAO, CONFIG_PADRAO, CONTA_PADRAO } from './seed';
import type { Categoria, Config, Conta, Feriado, Indicador, Meta, Recorrencia, Transacao } from './tipos';

export const NOME_BANCO = 'financy';

/** Versão atual do schema (a última `this.version(n)` abaixo). Vai no backup. */
export const VERSAO_BANCO = 4;

/** Tabelas com dados do usuário (entram no backup e em "apagar tudo"); `indicadores` fica de fora do backup. */
export const TABELAS_DO_USUARIO = ['contas', 'categorias', 'transacoes', 'recorrencias', 'metas', 'feriados', 'config'] as const;

/** O que um banco novo já traz: categorias padrão, uma conta e a configuração inicial. */
export async function semear(tx: Pick<Transaction, 'table'>): Promise<void> {
  await tx.table('categorias').bulkAdd(CATEGORIAS_PADRAO);
  await tx.table('contas').add(CONTA_PADRAO);
  await tx.table('config').add(CONFIG_PADRAO);
}

export class FinancyDB extends Dexie {
  contas!: EntityTable<Conta, 'id'>;
  categorias!: EntityTable<Categoria, 'id'>;
  transacoes!: EntityTable<Transacao, 'id'>;
  recorrencias!: EntityTable<Recorrencia, 'id'>;
  metas!: EntityTable<Meta, 'id'>;
  feriados!: EntityTable<Feriado, 'id'>;
  config!: EntityTable<Config, 'id'>;
  indicadores!: EntityTable<Indicador, 'id'>;

  constructor(nome: string = NOME_BANCO) {
    super(nome);

    // Versão 1. Para evoluir o schema, adicione `this.version(2).stores({...}).upgrade(...)`
    // abaixo, sem alterar esta. Booleanos não podem ser índices no IndexedDB.
    this.version(1).stores({
      contas: '++id, ordem',
      categorias: '++id, tipo, ordem',
      transacoes: '++id, data, tipo, categoriaId, contaId, recorrenciaId, grupoParcelamentoId, *tags',
      recorrencias: '++id, tipo',
      metas: '++id',
      feriados: '++id',
      config: 'id',
    });

    // Versão 2: marca a categoria de receita "Salário" (do seed) como salário.
    this.version(2)
      .stores({})
      .upgrade(async (tx) => {
        await tx
          .table<Categoria, number>('categorias')
          .toCollection()
          .modify((c) => {
            if (c.tipo === 'receita' && c.nome === 'Salário') c.ehSalario = true;
          });
      });

    // Versão 3: categorias guardam a chave de um ícone (Lucide) em vez de emoji.
    // Emoji que não veio do seed fica como está; a tela mostra um ícone genérico para ele.
    this.version(3)
      .stores({})
      .upgrade(async (tx) => {
        await tx
          .table<Categoria, number>('categorias')
          .toCollection()
          .modify((c) => {
            const chave = ICONE_DO_EMOJI[c.icone];
            if (chave) c.icone = chave;
          });
      });

    // Versão 4: últimas taxas e cotações da tela Investir (para mostrar sem internet).
    // Ficam fora do backup: são dados públicos, buscados de novo quando a tela abre.
    this.version(4).stores({ indicadores: 'id' });

    // Roda uma única vez, quando o banco é criado (já na versão mais nova).
    this.on('populate', (tx) => semear(tx));
  }
}

export function criarDB(nome?: string): FinancyDB {
  return new FinancyDB(nome);
}

export const db = criarDB();
