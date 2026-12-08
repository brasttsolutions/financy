import { mesmoNome, moverNaOrdem } from '../lib/ordem';
import type { FinancyDB } from './db';
import { CONTA_PADRAO } from './seed';
import type { Centavos, Conta, TipoConta } from './tipos';

/** O que o formulário de conta edita. O saldo inicial vem de "quanto tem hoje" (ver `saldoInicialParaSaldo`). */
export interface DadosConta {
  nome: string;
  tipo: TipoConta;
  saldoInicialCentavos: Centavos;
}

export function validarConta(d: DadosConta, existentes: Conta[], id?: number): string[] {
  if (d.nome.trim() === '') return ['Dê um nome à conta.'];
  if (existentes.some((c) => c.id !== id && mesmoNome(c.nome, d.nome))) return ['Já existe uma conta com esse nome.'];
  return [];
}

/** Cria (no fim da lista) ou edita a conta. Devolve o id. */
export async function salvarConta(db: FinancyDB, d: DadosConta, id?: number): Promise<number> {
  return db.transaction('rw', db.contas, async () => {
    const todas = await db.contas.toArray();
    const problemas = validarConta(d, todas, id);
    if (problemas.length > 0) throw new Error(problemas.join(' '));
    const dados = { nome: d.nome.trim(), tipo: d.tipo, saldoInicialCentavos: d.saldoInicialCentavos };
    if (id !== undefined) {
      await db.contas.update(id, dados);
      return id;
    }
    const ordem = Math.max(-1, ...todas.map((c) => c.ordem)) + 1;
    return db.contas.add({ ...dados, cor: CONTA_PADRAO.cor, arquivada: false, ordem } as Conta);
  });
}

/** Tira a conta das listas (o histórico continua). Nunca a última ativa: todo lançamento precisa de uma conta. */
export async function arquivarConta(db: FinancyDB, id: number): Promise<void> {
  await db.transaction('rw', db.contas, async () => {
    const ativas = await db.contas.filter((c) => !c.arquivada).toArray();
    if (ativas.length <= 1 && ativas.some((c) => c.id === id)) throw new Error('Mantenha pelo menos uma conta ativa.');
    await db.contas.update(id, { arquivada: true });
  });
}

export async function reativarConta(db: FinancyDB, id: number): Promise<void> {
  await db.transaction('rw', db.contas, async () => {
    const ordem = Math.max(-1, ...(await db.contas.toArray()).map((c) => c.ordem)) + 1;
    await db.contas.update(id, { arquivada: false, ordem });
  });
}

/** Sobe (−1) ou desce (1) a conta entre as ativas. */
export async function moverConta(db: FinancyDB, id: number, direcao: -1 | 1): Promise<void> {
  await db.transaction('rw', db.contas, async () => {
    const ativas = await db.contas.filter((c) => !c.arquivada).toArray();
    await db.contas.bulkPut(moverNaOrdem(ativas, id, direcao));
  });
}

/** Desfazer: põe a conta de volta exatamente como estava. */
export async function restaurarConta(db: FinancyDB, conta: Conta): Promise<void> {
  await db.contas.put(conta);
}
