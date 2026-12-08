import { Outlet } from 'react-router';
import { AvisoAtualizacao } from '../AvisoAtualizacao';
import { TabBar } from './TabBar';

export function Layout() {
  return (
    // O fim da página fica 24 px acima da barra de abas flutuante, para ela não cobrir o último item.
    <div className="min-h-dvh pt-[env(safe-area-inset-top)] pr-[env(safe-area-inset-right)] pb-[calc(var(--abas-topo)+1.5rem)] pl-[env(safe-area-inset-left)]">
      <main className="mx-auto max-w-lg px-5">
        <Outlet />
      </main>
      <AvisoAtualizacao />
      <TabBar />
    </div>
  );
}
