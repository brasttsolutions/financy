import { partesData } from '../lib/datas';
import type { FinancyDB } from './db';
import type { DataISO, Feriado } from './tipos';

export interface DadosFeriado {
  nome: string;
  data: DataISO;
  /** Repete todo ano no mesmo dia (guarda só `mesDia`). */
  todoAno: boolean;
}

function dataValida(data: DataISO): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(data)) return false;
  const { ano, mes, dia } = partesData(data);
  const d = new Date(Date.UTC(ano, mes - 1, dia));
  return d.getUTCMonth() === mes - 1 && d.getUTCDate() === dia;
}

export function validarFeriado(d: DadosFeriado): string[] {
  if (d.nome.trim() === '') return ['Dê um nome ao feriado.'];
  if (!dataValida(d.data)) return ['Escolha a data do feriado.'];
  return [];
}

export async function salvarFeriado(db: FinancyDB, d: DadosFeriado): Promise<number> {
  const problemas = validarFeriado(d);
  if (problemas.length > 0) throw new Error(problemas.join(' '));
  const nome = d.nome.trim();
  return db.feriados.add((d.todoAno ? { nome, mesDia: d.data.slice(5) } : { nome, data: d.data }) as Feriado);
}

export async function excluirFeriado(db: FinancyDB, id: number): Promise<Feriado | undefined> {
  return db.transaction('rw', db.feriados, async () => {
    const feriado = await db.feriados.get(id);
    if (feriado) await db.feriados.delete(id);
    return feriado;
  });
}

export async function restaurarFeriado(db: FinancyDB, feriado: Feriado): Promise<void> {
  await db.feriados.put(feriado);
}
