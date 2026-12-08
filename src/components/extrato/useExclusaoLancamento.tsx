import { useState, type ReactNode } from 'react';
import { db } from '../../db/db';
import type { Transacao } from '../../db/tipos';
import { excluirLancamento, excluirParcelamento, restaurarLancamento, restaurarLancamentos } from '../../db/transacoes';
import { useAvisos } from '../ui/Avisos';
import { Confirmacao } from '../ui/Confirmacao';

interface Opcoes {
  /** Depois de excluir (ex.: sair da tela de edição). */
  aoExcluir?: () => void;
}

interface ExclusaoLancamento {
  pedirExclusao: (t: Transacao) => void;
  /** Confirmação; renderize uma vez na tela. */
  painel: ReactNode;
}

function grupoDe(t: Transacao | null): { grupo: string; atual: number; total: number } | undefined {
  if (!t?.grupoParcelamentoId || (t.totalParcelas ?? 1) < 2) return undefined;
  return { grupo: t.grupoParcelamentoId, atual: t.parcelaAtual ?? 1, total: t.totalParcelas ?? 1 };
}

/** Confirma e exclui um lançamento, com "Desfazer". Parcela: escolhe entre só ela ou todas as parcelas da compra. */
export function useExclusaoLancamento({ aoExcluir }: Opcoes = {}): ExclusaoLancamento {
  const { mostrar } = useAvisos();
  const [alvo, setAlvo] = useState<Transacao | null>(null);
  const parcelas = grupoDe(alvo);

  async function excluirSoEste() {
    const t = alvo;
    setAlvo(null);
    if (!t) return;
    const excluido = await excluirLancamento(db, t.id);
    aoExcluir?.();
    if (excluido) {
      mostrar({
        mensagem: grupoDe(t) ? 'Parcela excluída' : 'Lançamento excluído',
        duracaoMs: 4000,
        acao: { rotulo: 'Desfazer', executar: () => restaurarLancamento(db, excluido) },
      });
    }
  }

  async function excluirTodas() {
    const p = grupoDe(alvo);
    setAlvo(null);
    if (!p) return;
    const excluidas = await excluirParcelamento(db, p.grupo);
    aoExcluir?.();
    mostrar({
      mensagem: `${excluidas.length} parcelas excluídas`,
      duracaoMs: 4000,
      acao: { rotulo: 'Desfazer', executar: () => restaurarLancamentos(db, excluidas) },
    });
  }

  const painel = (
    <Confirmacao
      aberto={alvo !== null}
      titulo={parcelas ? 'Excluir parcela?' : 'Excluir lançamento?'}
      mensagem={
        parcelas
          ? `Esta é a parcela ${parcelas.atual} de ${parcelas.total}. Você poderá desfazer logo em seguida.`
          : 'Ele sai do extrato e dos cálculos. Você poderá desfazer logo em seguida.'
      }
      rotuloConfirmar={parcelas ? 'Excluir só esta parcela' : 'Excluir'}
      acaoExtra={parcelas ? { rotulo: `Excluir as ${parcelas.total} parcelas`, onClick: () => void excluirTodas() } : undefined}
      destrutivo
      onConfirmar={() => void excluirSoEste()}
      onCancelar={() => setAlvo(null)}
    />
  );

  return { pedirExclusao: setAlvo, painel };
}
