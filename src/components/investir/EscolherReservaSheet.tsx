import { Check } from 'lucide-react';
import type { Meta } from '../../db/tipos';
import { formatarBRL } from '../../lib/dinheiro';
import { BottomSheet } from '../ui/BottomSheet';

interface Props {
  aberto: boolean;
  /** Metas ativas. */
  metas: Meta[];
  escolhidaId: number | undefined;
  onFechar: () => void;
  onEscolher: (id: number | undefined) => void;
}

function Opcao({ nome, detalhe, escolhida, onClick }: { nome: string; detalhe?: string; escolhida: boolean; onClick: () => void }) {
  return (
    <button
      type="button"
      role="radio"
      aria-checked={escolhida}
      onClick={onClick}
      className="flex min-h-12 w-full items-center gap-3 px-4 py-2 text-left active:bg-preenchimento"
    >
      <span className="min-w-0 flex-1">
        <span className="block truncate text-corpo">{nome}</span>
        {detalhe && <span className="block text-nota text-texto-suave tabular-nums">{detalhe}</span>}
      </span>
      {escolhida && <Check size={20} strokeWidth={2.25} aria-hidden="true" className="shrink-0 text-marca" />}
    </button>
  );
}

/** Qual meta guarda a reserva de emergência. */
export function EscolherReservaSheet({ aberto, metas, escolhidaId, onFechar, onEscolher }: Props) {
  return (
    <BottomSheet aberto={aberto} onFechar={onFechar} titulo="Meta da reserva">
      <p className="-mt-3 mb-4 text-subtitulo text-texto-suave">O que estiver guardado nela conta como sua reserva de emergência.</p>
      <div role="radiogroup" aria-label="Meta da reserva" className="grupo">
        {metas.map((m) => (
          <Opcao
            key={m.id}
            nome={m.nome}
            detalhe={`${formatarBRL(m.valorGuardadoCentavos)} de ${formatarBRL(m.valorAlvoCentavos)}`}
            escolhida={m.id === escolhidaId}
            onClick={() => onEscolher(m.id)}
          />
        ))}
        <Opcao nome="Nenhuma" escolhida={escolhidaId === undefined} onClick={() => onEscolher(undefined)} />
      </div>
      {metas.length === 0 && <p className="mt-3 px-1 text-nota text-texto-suave">Você ainda não tem metas. Crie a meta de reserva pela tela Investir.</p>}
    </BottomSheet>
  );
}
