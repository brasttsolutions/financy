import { useLiveQuery } from 'dexie-react-hooks';
import { useEffect, useState } from 'react';
import { db } from '../db/db';
import { carregarContexto, carregarOrcamento, type ContextoFinanceiro, type OrcamentoAtual } from '../db/orcamentoAtual';
import type { Categoria, Conta, DataISO, Meta, Recorrencia, TipoCategoria, Transacao } from '../db/tipos';
import { hojeISO } from '../lib/datas';

/** Data de hoje que se atualiza na virada do dia e quando o app volta do segundo plano. */
export function useDiaAtual(): DataISO {
  const [hoje, setHoje] = useState(() => hojeISO());
  useEffect(() => {
    const conferir = () => setHoje(hojeISO());
    const intervalo = setInterval(conferir, 60_000);
    document.addEventListener('visibilitychange', conferir);
    return () => {
      clearInterval(intervalo);
      document.removeEventListener('visibilitychange', conferir);
    };
  }, []);
  return hoje;
}

export function useCategorias(tipo?: TipoCategoria): Categoria[] | undefined {
  return useLiveQuery(
    () => (tipo ? db.categorias.where('tipo').equals(tipo).sortBy('ordem') : db.categorias.orderBy('ordem').toArray()),
    [tipo],
  );
}

/** Contas ativas (não arquivadas), na ordem definida pelo usuário. */
export function useContas(): Conta[] | undefined {
  return useLiveQuery(() => db.contas.orderBy('ordem').filter((c) => !c.arquivada).toArray());
}

/** Contas fixas e receitas que se repetem (ativas e pausadas). */
export function useRecorrencias(): Recorrencia[] | undefined {
  return useLiveQuery(() => db.recorrencias.toArray());
}

/** Metas na ordem em que foram criadas (arquivadas ficam de fora). */
export function useMetas(): Meta[] | undefined {
  return useLiveQuery(() => db.metas.filter((m) => !m.arquivada).toArray());
}

export function useTransacao(id: number | undefined): Transacao | undefined | null {
  return useLiveQuery(async () => (id === undefined ? null : ((await db.transacoes.get(id)) ?? null)), [id]);
}

export function useContexto(): ContextoFinanceiro | undefined {
  const hoje = useDiaAtual();
  return useLiveQuery(() => carregarContexto(db), [hoje]);
}

export function useOrcamento(): OrcamentoAtual | undefined {
  const hoje = useDiaAtual();
  return useLiveQuery(() => carregarOrcamento(db), [hoje]);
}
