import { useLiveQuery } from 'dexie-react-hooks';
import { useState, type ReactNode } from 'react';
import { useNavigate } from 'react-router';
import { db } from '../../db/db';
import type { Categoria, Transacao } from '../../db/tipos';
import {
  duplicarLancamento,
  excluirLancamento,
  marcarComoPendente,
  registrarPagamento,
  restaurarLancamento,
  type Pagamento,
} from '../../db/transacoes';
import { useDiaAtual } from '../../hooks/useDados';
import { PagarSheet } from '../lancamento/PagarSheet';
import { useAvisos } from '../ui/Avisos';
import { AcoesTransacao } from './AcoesTransacao';
import { useExclusaoLancamento } from './useExclusaoLancamento';

interface AcoesLancamento {
  /** Abre o painel de ações (toque numa linha). */
  abrir: (t: Transacao) => void;
  editar: (t: Transacao) => void;
  /** Pede confirmação antes de excluir (deslizar → Excluir). */
  pedirExclusao: (t: Transacao) => void;
  /** Painel de ações + pagamento + confirmação; renderize uma vez na tela. */
  paineis: ReactNode;
}

/** Ações de um lançamento (editar, duplicar, pagar, excluir com "Desfazer"), iguais no Extrato, no Início e nas contas fixas. */
export function useAcoesLancamento(categorias: Map<number, Categoria>): AcoesLancamento {
  const hoje = useDiaAtual();
  const navigate = useNavigate();
  const { mostrar } = useAvisos();
  const exclusao = useExclusaoLancamento();
  const [selecionada, setSelecionada] = useState<Transacao | null>(null);
  const [pagando, setPagando] = useState<Transacao | null>(null);
  const recorrencia = useLiveQuery(
    async () => (pagando?.recorrenciaId !== undefined ? await db.recorrencias.get(pagando.recorrenciaId) : undefined),
    [pagando?.recorrenciaId],
  );
  const categoriaDe = (t: Transacao | null) => (t?.categoriaId !== undefined ? categorias.get(t.categoriaId) : undefined);

  function editar(t: Transacao) {
    setSelecionada(null);
    void navigate(`/editar/${t.id}`);
  }

  async function duplicar(t: Transacao) {
    setSelecionada(null);
    const novoId = await duplicarLancamento(db, t.id, hoje);
    mostrar({
      mensagem: 'Lançamento duplicado para hoje',
      duracaoMs: 4000,
      acao: {
        rotulo: 'Desfazer',
        executar: async () => {
          await excluirLancamento(db, novoId);
        },
      },
    });
  }

  /** Pendente → painel de pagamento (valor, data, conta). Pago → volta a pendente na hora. */
  async function trocarPago(t: Transacao) {
    setSelecionada(null);
    if (!t.pago) {
      setPagando(t);
      return;
    }
    await marcarComoPendente(db, t.id);
  }

  async function pagar(t: Transacao, p: Pagamento) {
    setPagando(null);
    const anterior = await registrarPagamento(db, t.id, p);
    mostrar({
      mensagem: t.tipo === 'receita' ? 'Recebimento registrado' : 'Pagamento registrado',
      duracaoMs: 4000,
      acao: { rotulo: 'Desfazer', executar: () => restaurarLancamento(db, anterior) },
    });
  }

  function pedirExclusao(t: Transacao) {
    setSelecionada(null);
    exclusao.pedirExclusao(t);
  }

  const paineis = (
    <>
      <AcoesTransacao
        transacao={selecionada}
        categoria={categoriaDe(selecionada)}
        onFechar={() => setSelecionada(null)}
        onEditar={editar}
        onDuplicar={(t) => void duplicar(t)}
        onAlternarPago={(t) => void trocarPago(t)}
        onExcluir={pedirExclusao}
      />
      <PagarSheet
        transacao={pagando}
        categoria={categoriaDe(pagando)}
        valorPrevisto={recorrencia?.valorVariavel}
        onFechar={() => setPagando(null)}
        onConfirmar={(t, p) => void pagar(t, p)}
      />
      {exclusao.painel}
    </>
  );

  return { abrir: setSelecionada, editar, pedirExclusao, paineis };
}
