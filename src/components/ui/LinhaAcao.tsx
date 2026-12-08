import type { LucideIcon } from 'lucide-react';
import type { ReactNode } from 'react';

/** Linha de ação: ícone 22 (em `marca`) + rótulo, como nas listas de ações do iOS. Use dentro de `.grupo [--grupo-recuo:50px]`. */
export function LinhaAcao({ Icone, onClick, perigo, children }: { Icone: LucideIcon; onClick: () => void; perigo?: boolean; children: ReactNode }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`flex min-h-12 w-full items-center gap-3 px-4 text-left text-corpo active:bg-preenchimento ${
        perigo ? 'text-perigo-texto' : 'text-texto'
      }`}
    >
      <Icone size={22} strokeWidth={1.75} aria-hidden="true" className={perigo ? '' : 'text-marca'} />
      {children}
    </button>
  );
}
