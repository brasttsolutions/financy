import { useEffect } from 'react';
import { db } from '../db/db';
import { gerarLancamentosRecorrentes } from '../db/recorrencias';
import { useContexto } from './useDados';

/**
 * Gera os lançamentos das contas fixas ao abrir o app, na virada do dia e quando o ciclo muda
 * (ex.: salário marcado como recebido antes do dia). A geração é idempotente: rodar de novo não duplica.
 */
export function useGeracaoRecorrente(): void {
  const contexto = useContexto();
  const chave = contexto ? `${contexto.hoje}|${contexto.ciclo.inicio}|${contexto.ciclo.fim}` : undefined;

  useEffect(() => {
    if (chave === undefined) return;
    gerarLancamentosRecorrentes(db).catch((erro: unknown) => {
      console.error('Não foi possível gerar as contas fixas.', erro);
    });
  }, [chave]);
}
