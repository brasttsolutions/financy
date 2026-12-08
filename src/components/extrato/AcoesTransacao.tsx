import { CircleCheck, Clock, Copy, Pencil, Trash } from 'lucide-react';
import type { Categoria, Transacao } from '../../db/tipos';
import { formatarDataBR } from '../../lib/datas';
import { formatarBRL } from '../../lib/dinheiro';
import { BottomSheet } from '../ui/BottomSheet';
import { LinhaAcao } from '../ui/LinhaAcao';
import { tituloTransacao } from './ItemTransacao';

interface Props {
  transacao: Transacao | null;
  categoria?: Categoria;
  onFechar: () => void;
  onEditar: (t: Transacao) => void;
  onDuplicar: (t: Transacao) => void;
  onAlternarPago: (t: Transacao) => void;
  onExcluir: (t: Transacao) => void;
}

function rotuloAlternarPago(t: Transacao): string {
  if (!t.pago) return t.tipo === 'receita' ? 'Marcar como recebido' : 'Marcar como pago';
  return 'Marcar como pendente';
}

/** Ações de um lançamento, abertas com um toque na linha do extrato. */
export function AcoesTransacao({ transacao: t, categoria, onFechar, onEditar, onDuplicar, onAlternarPago, onExcluir }: Props) {
  // O título precisa existir mesmo fechado (o <dialog> fica montado).
  const titulo = t ? tituloTransacao(t, categoria) : 'Lançamento';
  const pendente = t !== null && !t.pago;
  const pagarOuPendente = t && t.tipo !== 'transferencia' && (
    <LinhaAcao Icone={t.pago ? Clock : CircleCheck} onClick={() => onAlternarPago(t)}>
      {rotuloAlternarPago(t)}
    </LinhaAcao>
  );

  return (
    <BottomSheet aberto={t !== null} onFechar={onFechar} titulo={titulo}>
      {t && (
        <>
          <p className="-mt-4 mb-5 text-subtitulo text-texto-suave tabular-nums">
            {formatarBRL(t.valorCentavos)} · {formatarDataBR(t.data)}
          </p>
          {/* Divisória depois do ícone: 16 + 22 + 12 px. */}
          <div className="grupo [--grupo-recuo:50px]">
            {/* Pendente: pagar é o mais provável, vem primeiro. */}
            {pendente && pagarOuPendente}
            <LinhaAcao Icone={Pencil} onClick={() => onEditar(t)}>
              Editar
            </LinhaAcao>
            <LinhaAcao Icone={Copy} onClick={() => onDuplicar(t)}>
              Duplicar
            </LinhaAcao>
            {!pendente && pagarOuPendente}
          </div>
          <div className="grupo mt-5">
            <LinhaAcao Icone={Trash} onClick={() => onExcluir(t)} perigo>
              Excluir
            </LinhaAcao>
          </div>
        </>
      )}
    </BottomSheet>
  );
}
