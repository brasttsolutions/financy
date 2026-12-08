import { lazy, Suspense, type ReactNode } from 'react';
import { HashRouter, Navigate, Route, Routes } from 'react-router';
import { Layout } from './components/layout/Layout';
import { Bloqueio } from './components/pin/Bloqueio';
import { PrimeiroUso } from './components/PrimeiroUso';
import { AvisosProvider } from './components/ui/Avisos';
import { useGeracaoRecorrente } from './hooks/useGeracaoRecorrente';
import { useTema } from './hooks/useTema';
import Editar from './pages/Editar';
import Extrato from './pages/Extrato';
import Inicio from './pages/Inicio';
import Mais from './pages/Mais';
import Novo from './pages/Novo';

// Telas abertas a partir do Mais: carregadas sob demanda, para o Início abrir mais rápido (o service worker já as guarda offline).
const ContasFixas = lazy(() => import('./pages/ContasFixas'));
const EditarRecorrencia = lazy(() => import('./pages/EditarRecorrencia'));
const Metas = lazy(() => import('./pages/Metas'));
const EditarMeta = lazy(() => import('./pages/EditarMeta'));
const OrcamentoCategorias = lazy(() => import('./pages/OrcamentoCategorias'));
// Relatórios: gráficos e contas sobre todo o histórico, fora do pacote inicial.
const Relatorios = lazy(() => import('./pages/Relatorios'));
const Investir = lazy(() => import('./pages/Investir'));
// Ajustes (Mais): telas de uso raro, fora do pacote inicial.
const RendaOrcamento = lazy(() => import('./pages/ajustes/RendaOrcamento'));
const Contas = lazy(() => import('./pages/ajustes/Contas'));
const Categorias = lazy(() => import('./pages/ajustes/Categorias'));
const EditarCategoria = lazy(() => import('./pages/ajustes/EditarCategoria'));
const Feriados = lazy(() => import('./pages/ajustes/Feriados'));
const Pin = lazy(() => import('./pages/ajustes/Pin'));
const Backup = lazy(() => import('./pages/ajustes/Backup'));
const ComoInstalar = lazy(() => import('./pages/ComoInstalar'));

/** Telas de ajuste dentro do layout com a tab bar. */
const AJUSTES_NO_LAYOUT: [string, ReturnType<typeof lazy>][] = [
  ['mais/ajustes/renda', RendaOrcamento],
  ['mais/ajustes/contas', Contas],
  ['mais/ajustes/categorias', Categorias],
  ['mais/ajustes/feriados', Feriados],
  ['mais/ajustes/pin', Pin],
  ['mais/ajustes/backup', Backup],
  ['mais/como-instalar', ComoInstalar],
];

/** Tela carregada sob demanda; enquanto o arquivo chega (só na primeira vez), não mostra nada. */
function SobDemanda({ children }: { children: ReactNode }) {
  return <Suspense fallback={null}>{children}</Suspense>;
}

/** Campo invisível focado no toque do "+": o iOS só abre o teclado dentro de um gesto do usuário. */
export const ID_FOCO_TECLADO = 'foco-teclado';

export default function App() {
  useTema();
  useGeracaoRecorrente();

  return (
    <HashRouter>
      <Bloqueio>
        <AvisosProvider>
          <PrimeiroUso>
            <Routes>
              <Route element={<Layout />}>
                <Route index element={<Inicio />} />
                <Route path="extrato" element={<Extrato />} />
                <Route
                  path="relatorios"
                  element={
                    <SobDemanda>
                      <Relatorios />
                    </SobDemanda>
                  }
                />
                <Route path="mais" element={<Mais />} />
                <Route
                  path="mais/contas-fixas"
                  element={
                    <SobDemanda>
                      <ContasFixas />
                    </SobDemanda>
                  }
                />
                <Route
                  path="mais/metas"
                  element={
                    <SobDemanda>
                      <Metas />
                    </SobDemanda>
                  }
                />
                <Route
                  path="mais/orcamento"
                  element={
                    <SobDemanda>
                      <OrcamentoCategorias />
                    </SobDemanda>
                  }
                />
                <Route
                  path="mais/investir"
                  element={
                    <SobDemanda>
                      <Investir />
                    </SobDemanda>
                  }
                />
                {AJUSTES_NO_LAYOUT.map(([caminho, Tela]) => (
                  <Route
                    key={caminho}
                    path={caminho}
                    element={
                      <SobDemanda>
                        <Tela />
                      </SobDemanda>
                    }
                  />
                ))}
              </Route>
              {/* Tela cheia, sem tab bar. */}
              <Route path="novo" element={<Novo />} />
              <Route path="editar/:id" element={<Editar />} />
              {['mais/contas-fixas/nova', 'mais/contas-fixas/:id'].map((caminho) => (
                <Route
                  key={caminho}
                  path={caminho}
                  element={
                    <SobDemanda>
                      <EditarRecorrencia />
                    </SobDemanda>
                  }
                />
              ))}
              {['mais/metas/nova', 'mais/metas/:id'].map((caminho) => (
                <Route
                  key={caminho}
                  path={caminho}
                  element={
                    <SobDemanda>
                      <EditarMeta />
                    </SobDemanda>
                  }
                />
              ))}
              {['mais/ajustes/categorias/nova', 'mais/ajustes/categorias/:id'].map((caminho) => (
                <Route
                  key={caminho}
                  path={caminho}
                  element={
                    <SobDemanda>
                      <EditarCategoria />
                    </SobDemanda>
                  }
                />
              ))}
              <Route path="*" element={<Navigate to="/" replace />} />
            </Routes>
          </PrimeiroUso>
          <input
            id={ID_FOCO_TECLADO}
            type="text"
            inputMode="decimal"
            aria-hidden="true"
            tabIndex={-1}
            autoComplete="off"
            className="pointer-events-none fixed top-0 left-0 size-px text-base opacity-0"
          />
        </AvisosProvider>
      </Bloqueio>
    </HashRouter>
  );
}
