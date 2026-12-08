# Financy

App de finanças pessoais para iPhone (PWA): quanto dá para gastar **hoje**, **nesta semana** e **neste ciclo**,
contas fixas do mês, metas, relatórios e um guia para começar a investir.

- Os dados ficam só no aparelho (IndexedDB). Sem conta, sem servidor, sem analytics, custo zero.
- A única rede é a tela Investir buscando cotações públicas (Banco Central, AwesomeAPI e CoinGecko), sem
  nenhum dado seu. A política de segurança do `index.html` bloqueia qualquer outro destino.
- Funciona offline depois da primeira abertura.

## Usar

[Publicar, instalar no iPhone, atualizar e checklist de teste](docs/publicar-e-instalar.md).

## Desenvolver

```
npm install
npm run dev        # servidor local com recarga ao vivo
npm test           # testes (Vitest)
npm run build      # checa os tipos e gera dist/
npm run preview    # serve o build em http://localhost:4173
npm run icones     # gera os ícones a partir do SVG
```

Vite, React, TypeScript (strict), Tailwind, Dexie, vite-plugin-pwa. Decisões do projeto em
[docs/decisoes.md](docs/decisoes.md); visual em [docs/design/](docs/design/).
