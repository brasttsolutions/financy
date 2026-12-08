import { useEffect, useId, useRef, type ReactNode } from 'react';

interface Props {
  aberto: boolean;
  onFechar: () => void;
  titulo: string;
  children: ReactNode;
}

/**
 * Painel que sobe de baixo, no estilo iOS. Usa `<dialog>` nativo: prende o foco,
 * fecha com Esc e deixa o resto da tela inerte para o VoiceOver.
 */
export function BottomSheet({ aberto, onFechar, titulo, children }: Props) {
  const ref = useRef<HTMLDialogElement>(null);
  const idTitulo = useId();
  // Fechado pela própria tela (aberto → false): o evento close não é um pedido da pessoa.
  // Sem isso, numa troca de painel (confirmação em duas etapas) o close do primeiro cancelava o segundo.
  const fechadoPelaTela = useRef(false);

  useEffect(() => {
    const dialogo = ref.current;
    if (!dialogo) return;
    if (aberto && !dialogo.open) dialogo.showModal();
    if (!aberto && dialogo.open) {
      fechadoPelaTela.current = true;
      dialogo.close();
    }
  }, [aberto]);

  return (
    <dialog
      ref={ref}
      aria-labelledby={idTitulo}
      onClose={(e) => {
        if (e.target !== e.currentTarget) return; // close de um painel de dentro
        if (fechadoPelaTela.current) {
          fechadoPelaTela.current = false;
          return;
        }
        onFechar();
      }}
      onClick={(e) => {
        // Toque no fundo escurecido fecha.
        if (e.target === e.currentTarget) onFechar();
      }}
      className="painel-inferior mx-auto mt-auto mb-0 max-h-[90dvh] w-full max-w-lg overflow-y-auto rounded-t-[28px] bg-fundo p-0 text-texto backdrop:bg-black/40"
    >
      <div className="px-5 pt-1.5 pb-[calc(1.5rem+env(safe-area-inset-bottom))]">
        <div aria-hidden="true" className="mx-auto mb-4 h-[5px] w-9 rounded-full bg-texto-suave/40" />
        <h2 id={idTitulo} className="mb-5 text-titulo font-semibold">
          {titulo}
        </h2>
        {aberto && children}
      </div>
    </dialog>
  );
}
