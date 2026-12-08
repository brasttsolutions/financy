# Fase 3b (Visual "Sálvia"): Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task.

**Goal:** Aplicar o sistema visual "Sálvia" às telas existentes (Novo/Editar, Extrato, Mais, navegação) antes da Fase 4.

**Architecture:** Tokens em CSS (`:root`/`.dark`) expostos ao Tailwind; ícones Lucide embutidos; categoria guarda uma
chave de ícone (migração v3 troca emoji por chave). Regras puras testadas no Vitest; telas verificadas pelos roteiros
E2E no Edge headless (fase1, fase3) e por capturas claro/escuro.

**Tech Stack:** React 19, Tailwind 4, Dexie 4, lucide-react.

**Spec:** [docs/design/sistema-visual.md](../../design/sistema-visual.md)

## Global Constraints

- Tokens, tamanhos e cantos exatamente como no spec §2–§4; ícones só Lucide (spec §5), nunca emoji.
- Contraste AA em claro e escuro; alvos ≥ 44 px; campos ≥ 16 px; `prefers-reduced-motion` respeitado.
- Nenhuma requisição externa (fonte do sistema; ícones embutidos).
- Os roteiros E2E existentes continuam passando (ajustados só onde o visual mudou o texto ou o gesto).

## Review Focus

1. Banco com categoria de emoji desconhecido (criada pelo usuário no futuro) → migração mantém o valor e a tela mostra o ícone genérico (teste em `db`).
2. Extrato virtualizado: cantos do grupo do dia corretos no primeiro/último item depois de filtrar ou excluir.
3. Campo de valor sem "R$" dentro do input: VoiceOver lê "Valor"; colar "R$ 12,50" ainda vira 1250 (teste em `dinheiro`).
4. Barra de abas flutuante não cobre o último item da lista nem o aviso.
5. Chave liga/desliga continua um checkbox real (rótulo clicável, `getByLabel` funciona).

---

### Task 1: Tokens, tema e ícone do app
**Files:** `src/index.css`, `src/lib/tema.ts`, `index.html`, `vite.config.ts`, `scripts/gerar-icones.mjs`, `public/icons/*`
- Tokens do spec §2 (claro/escuro) + escala de texto §3 em `@theme`; `COR_FUNDO` = `#F4F4EF`/`#0E100F`; theme-color nas metas e no manifesto; ícone `#4A6B57` com "R$" branco.

### Task 2: Valor sem símbolo
**Files:** `src/lib/dinheiro.ts`, `src/lib/dinheiro.test.ts`, `src/components/ui/CampoValor.tsx`
- `formatarValor(centavos): string` → `'12,50'`, `'0,00'`, `'1.234.567,89'`. CampoValor mostra "R$" fora do input.

### Task 3: Ícones de categoria
**Files:** `src/db/icones.ts`, `src/db/seed.ts`, `src/db/db.ts`, `src/db/db.test.ts`, `src/components/IconeCategoria.tsx`
- `CHAVES_ICONE` (spec §5), `ICONE_DO_EMOJI`; seed com chaves; `version(3)` troca emoji conhecido pela chave e mantém o resto.
- Testes: seed só usa chaves conhecidas; migração v2→v3 converte e preserva desconhecido.

### Task 4: Componentes base
**Files:** `TabBar`, `Layout`, `Pagina`, `Segmentado`, `Interruptor` (novo), `BottomSheet`, `Confirmacao`, `Avisos`, `AvisoAtualizacao`
- Conforme spec §6.

### Task 5: Telas
**Files:** `FormularioLancamento`, `pages/Extrato`, `components/extrato/*`, `pages/Mais`, `pages/Inicio`, `pages/Relatorios`
- Conforme spec §6–§7. Formulário: detalhes principais sempre visíveis; conta, tags e observação em "Mais opções".

### Task 6: Verificação
- Ajustar roteiros (valor `'12,50'`; "Mais detalhes" sai), rodar fase1 + fase3 + capturas claro/escuro; `npm test`, `tsc`, build.
