import { useEffect } from 'react';
import type { PreferenciaTema } from '../db/tipos';
import { COR_FUNDO, resolverTema, type TemaAplicado } from '../lib/tema';
import { useConfig } from './useConfig';

/** Espelho da preferência, lido pelo script inline do index.html antes do React carregar. */
export const CHAVE_TEMA_LOCAL = 'financy-tema';

function lerPreferenciaLocal(): PreferenciaTema {
  const valor = localStorage.getItem(CHAVE_TEMA_LOCAL);
  return valor === 'claro' || valor === 'escuro' ? valor : 'auto';
}

/** Aplica o tema (classe `dark` no <html>) e a cor da barra de status. */
export function useTema(): void {
  const config = useConfig();
  const preferencia = config?.tema ?? lerPreferenciaLocal();

  useEffect(() => {
    localStorage.setItem(CHAVE_TEMA_LOCAL, preferencia);
    const sistema = window.matchMedia('(prefers-color-scheme: dark)');

    const aplicar = () => {
      const tema = resolverTema(preferencia, sistema.matches);
      const raiz = document.documentElement;
      raiz.classList.toggle('dark', tema === 'escuro');
      raiz.style.colorScheme = tema === 'escuro' ? 'dark' : 'light';
      document.querySelectorAll<HTMLMetaElement>('meta[name="theme-color"]').forEach((meta) => {
        const temaDaMeta: TemaAplicado = (meta.getAttribute('media') ?? '').includes('dark') ? 'escuro' : 'claro';
        meta.content = COR_FUNDO[preferencia === 'auto' ? temaDaMeta : tema];
      });
    };

    aplicar();
    sistema.addEventListener('change', aplicar);
    return () => sistema.removeEventListener('change', aplicar);
  }, [preferencia]);
}
