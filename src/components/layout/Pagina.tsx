import { ChevronLeft } from 'lucide-react';
import type { ReactNode } from 'react';
import { useVoltar } from '../../hooks/useVoltar';

interface Props {
  titulo: string;
  /** Mostra "‹ Voltar" acima do título (telas abertas a partir de outra). */
  voltar?: boolean;
  children?: ReactNode;
}

function BotaoVoltar() {
  const voltar = useVoltar();
  return (
    <button
      type="button"
      onClick={voltar}
      className="-ml-2 flex min-h-11 items-center gap-0.5 rounded-full pr-3 text-corpo text-marca active:opacity-60"
    >
      <ChevronLeft size={24} strokeWidth={2} aria-hidden="true" />
      Voltar
    </button>
  );
}

/** Título grande no estilo iOS + conteúdo da página. */
export function Pagina({ titulo, voltar, children }: Props) {
  return (
    <>
      <header className={voltar ? 'pt-1 pb-4' : 'pt-4 pb-4'}>
        {voltar && <BotaoVoltar />}
        <h1 className="text-titulo-grande font-bold">{titulo}</h1>
      </header>
      {children}
    </>
  );
}
