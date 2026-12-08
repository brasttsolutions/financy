import { lazy, Suspense, useState, type ReactNode } from 'react';
import { useConfig } from '../hooks/useConfig';
import { continuarNoSafari, situacaoDoNavegador, telaInicial } from '../lib/instalacao';

// Só aparecem uma vez: fora do pacote inicial.
const BoasVindas = lazy(() => import('../pages/BoasVindas'));
const InstalarAntes = lazy(() => import('../pages/ComoInstalar').then((m) => ({ default: m.InstalarAntes })));

/** Antes do app: ensinar a instalar (iPhone no Safari) e o assistente de primeiro uso. */
export function PrimeiroUso({ children }: { children: ReactNode }) {
  const config = useConfig();
  const [situacao, setSituacao] = useState(situacaoDoNavegador);
  if (!config) return null;
  const tela = telaInicial({ ...situacao, onboardingConcluido: config.onboardingConcluido });
  if (tela === undefined) return children;
  return (
    <Suspense fallback={null}>
      {tela === 'instalar' ? (
        <InstalarAntes
          onContinuar={() => {
            continuarNoSafari();
            setSituacao((s) => ({ ...s, dispensouInstalar: true }));
          }}
        />
      ) : (
        <BoasVindas />
      )}
    </Suspense>
  );
}
