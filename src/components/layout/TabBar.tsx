import { ChartColumn, CircleEllipsis, House, List, Plus, type LucideIcon } from 'lucide-react';
import { NavLink } from 'react-router';
import { ID_FOCO_TECLADO } from '../../App';

interface Aba {
  para: string;
  rotulo: string;
  Icone: LucideIcon;
}

const ABAS: Aba[] = [
  { para: '/', rotulo: 'Início', Icone: House },
  { para: '/extrato', rotulo: 'Extrato', Icone: List },
  { para: '/relatorios', rotulo: 'Relatórios', Icone: ChartColumn },
  { para: '/mais', rotulo: 'Mais', Icone: CircleEllipsis },
];

/** Barra de abas flutuante (cápsula de vidro) com o botão "+" ao lado. O link ativo recebe `aria-current="page"`. */
export function TabBar() {
  return (
    <nav
      aria-label="Navegação principal"
      className="fixed inset-x-0 bottom-(--abas-base) z-40 pr-[max(1.25rem,env(safe-area-inset-right))] pl-[max(1.25rem,env(safe-area-inset-left))]"
    >
      <div className="mx-auto flex max-w-lg items-center gap-2.5">
        <div className="flex h-(--abas-altura) min-w-0 flex-1 items-stretch rounded-full bg-vidro p-1 shadow-flutuante backdrop-blur-xl backdrop-saturate-150">
          {ABAS.map(({ para, rotulo, Icone }) => (
            <NavLink
              key={para}
              to={para}
              end={para === '/'}
              className={({ isActive }) =>
                `flex min-w-11 flex-1 flex-col items-center justify-center gap-0.5 rounded-full text-mini font-medium transition-colors ${
                  isActive ? 'bg-preenchimento text-marca' : 'text-texto-suave active:bg-preenchimento'
                }`
              }
            >
              <Icone size={24} strokeWidth={1.75} aria-hidden="true" />
              <span>{rotulo}</span>
            </NavLink>
          ))}
        </div>
        <NavLink
          to="/novo"
          aria-label="Novo lançamento"
          // Abre o teclado já no toque; o formulário passa o foco para o campo de valor.
          onClick={() => document.getElementById(ID_FOCO_TECLADO)?.focus()}
          className="flex size-(--abas-altura) shrink-0 items-center justify-center rounded-full bg-marca text-sobre-marca shadow-flutuante transition-transform active:scale-95"
        >
          <Plus size={26} strokeWidth={1.75} aria-hidden="true" />
        </NavLink>
      </div>
    </nav>
  );
}
