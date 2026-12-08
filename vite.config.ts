import { defineConfig } from 'vitest/config';
import type { Plugin } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import { VitePWA } from 'vite-plugin-pwa';

/**
 * A política de segurança (CSP) do index.html vale no app publicado. No `npm run dev` o Vite injeta
 * CSS e scripts embutidos para a recarga ao vivo, que ela bloquearia; lá ela sai.
 */
const cspSoNoBuild: Plugin = {
  name: 'financy:csp-so-no-build',
  apply: 'serve',
  transformIndexHtml: (html) => html.replace(/<meta http-equiv="Content-Security-Policy"[^>]*>\s*/, ''),
};

export default defineConfig({
  // Caminho relativo: o mesmo build funciona no GitHub Pages (subpasta), Cloudflare Pages ou Netlify.
  base: './',
  plugins: [
    cspSoNoBuild,
    react(),
    tailwindcss(),
    VitePWA({
      registerType: 'prompt',
      // Os ícones e o manifest já entram pelo globPatterns/plugin; evita entradas duplicadas no cache.
      includeManifestIcons: false,
      manifest: {
        id: './',
        name: 'Financy',
        short_name: 'Financy',
        description: 'Controle financeiro pessoal: quanto posso gastar hoje, na semana e no mês.',
        lang: 'pt-BR',
        dir: 'ltr',
        display: 'standalone',
        orientation: 'portrait',
        start_url: './',
        scope: './',
        theme_color: '#f4f4ef',
        background_color: '#f4f4ef',
        icons: [
          { src: 'icons/icon-192.png', sizes: '192x192', type: 'image/png', purpose: 'any' },
          { src: 'icons/icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'any' },
          { src: 'icons/icon-512-maskable.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
      },
      workbox: {
        // Só arquivos do próprio app; nenhum cache de domínios externos.
        globPatterns: ['**/*.{js,css,html,svg,png}'],
        cleanupOutdatedCaches: true,
      },
    }),
  ],
  build: {
    rollupOptions: {
      output: {
        // Bibliotecas que quase nunca mudam num pacote à parte: carregam em paralelo com o app e,
        // numa atualização, só o código do app é baixado de novo. Lista explícita para que
        // bibliotecas usadas só em telas sob demanda (ex.: gráficos) continuem fora do início.
        manualChunks(id) {
          if (/[\\/]node_modules[\\/](react|react-dom|scheduler|react-router|dexie|dexie-react-hooks)[\\/]/.test(id)) return 'base';
          return undefined;
        },
      },
    },
  },
  test: {
    environment: 'node',
    include: ['src/**/*.test.ts'],
  },
});
