# Fase 3 (Lançamento rápido + Extrato): Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** CRUD completo de transações: lançar despesa em 3 toques com aviso "Ainda pode gastar hoje", extrato agrupado por dia com busca, filtros, deslizar para editar/excluir, pago/pendente e duplicar.

**Architecture:** Regras puras em `src/lib` (dinheiro, extrato) e operações de banco em `src/db` (transacoes, orcamentoAtual), testadas com Vitest + fake-indexeddb. UI em `src/components` e `src/pages`, verificada por um roteiro de ponta a ponta no Edge headless (escrito antes da UI). Sheets usam `<dialog>` nativo (foco preso, Esc, fundo inerte).

**Tech Stack:** React 19, Dexie 4 (`useLiveQuery`), @tanstack/react-virtual (lista do extrato), Tailwind 4.

**Spec:** [PROMPT.md](../../../PROMPT.md) §6.2, §6.3 + [docs/decisoes.md](../../decisoes.md).

## Global Constraints

- Centavos inteiros; exibição só com `Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' })`.
- Datas `AAAA-MM-DD`; exibição `dd/mm/aaaa`.
- Sem `alert/confirm/prompt`; confirmações em sheet próprio.
- Inputs ≥ 16 px; alvos ≥ 44×44; labels em todos os campos.
- Animações respeitam `prefers-reduced-motion` (regra global já existe).
- Sem cartão de crédito; formas: PIX, Boleto, Débito, Dinheiro, Outro.

## Escopo movido (rulings)

- "Repetir todo mês" e "Parcelas" no lançamento → Fase 5 (dependem de recorrência/parcelamento).
- Transferência exige 2 contas; cadastro de contas é da Fase 9. Até lá, o formulário explica isso.

## Review Focus

1. Salário lançado hoje (antes do 5º dia útil) → ciclo antecipa e o salário não "vaza" para o ciclo anterior (teste em `orcamentoAtual`).
2. Renda prevista na config + salário já lançado no ciclo → não contar duas vezes (teste em `orcamentoAtual`).
3. Busca com ou sem acento/maiúscula ("acougue" acha "Açougue") (teste em `extrato`).
4. Desfazer depois de salvar/excluir → o lançamento some/volta exatamente igual, mesmo id (testes em `transacoes`).
5. Primeiro ciclo de uso, sem salário registrado → estouro desse ciclo não é cobrado no seguinte (teste em `orcamentoAtual`).

---

### Task 1: Dinheiro e datas para exibição

**Files:** Create `src/lib/dinheiro.ts`, `src/lib/dinheiro.test.ts`; Modify `src/lib/datas.ts`, `src/lib/datas.test.ts`

**Produces:**
- `formatarBRL(centavos: Centavos): string` (Intl; separador NBSP)
- `centavosDoTexto(texto: string, maxDigitos = 11): Centavos` — só dígitos, da direita para a esquerda ("1250" → 1250)
- `formatarDataBR(data: DataISO): string` → `'04/12/2026'`
- `rotuloDia(data: DataISO, hoje: DataISO): string` → `'Hoje'`, `'Ontem'`, `'Amanhã'`, senão `'quarta-feira, 2 de dezembro'` (com ano se diferente do de hoje)

**Testes:** 1250 → `R$ 12,50`; 0 → `R$ 0,00`; 123456789 → `R$ 1.234.567,89`; −500 → `-R$ 5,00`; `centavosDoTexto('R$ 12,505')` → 12505; `'R$ 0,0'` → 0; `'abc'` → 0; 13 dígitos → corta em 11; rótulos de dia (hoje, ontem, amanhã, mesmo ano, outro ano).

### Task 2: Banco v2, lançamentos e orçamento atual

**Files:** Modify `src/db/tipos.ts`, `src/db/seed.ts`, `src/db/db.ts`, `src/db/db.test.ts`; Create `src/db/transacoes.ts`, `src/db/transacoes.test.ts`, `src/db/orcamentoAtual.ts`, `src/db/orcamentoAtual.test.ts`

**Produces:**
- `Categoria.ehSalario?: boolean`; seed marca "Salário"; `version(2)` com `upgrade` que marca a categoria de receita "Salário" em bancos existentes.
- `interface DadosLancamento { tipo; valorCentavos; data; categoriaId?; contaId?; contaDestinoId?; formaPagamento; descricao; tags: string[]; observacao?; pago; fixa }`
- `validarLancamento(d: DadosLancamento): string[]` — mensagens: `'Informe um valor maior que zero.'`, `'Escolha uma categoria.'`, `'Escolha as contas de origem e destino.'`, `'A conta de destino deve ser diferente da origem.'`, `'Data inválida.'`
- `normalizarTags(texto: string): string[]` (separa por vírgula, apara, remove vazias e repetidas)
- `salvarLancamento(db, d, agora?: number): Promise<number>`; `atualizarLancamento(db, id, d, agora?)`; `excluirLancamento(db, id): Promise<Transacao | undefined>`; `restaurarLancamento(db, t: Transacao): Promise<void>`; `alternarPago(db, id, agora?)`; `duplicarLancamento(db, id, hoje: DataISO, agora?): Promise<number>`
  - transferência grava sem `categoriaId` e com `fixa: false`; receita grava `fixa: false`; duplicar grava com data de hoje, `pago: true`, sem vínculos de parcela/recorrência/vencimento
- `interface ContextoFinanceiro { hoje; config; feriadosLocais; recebimentosSalario: DataISO[]; ciclo: Periodo & { dias: number } }`
- `carregarContexto(db, agora?: Date): Promise<ContextoFinanceiro>`; `carregarOrcamento(db, agora?: Date): Promise<ResultadoOrcamento>`
  - receita de salário = receita na categoria `ehSalario` ou ligada a recorrência `ehSalario`; recebimento = receita de salário paga
  - `receitaPrevistaExtra` = renda prevista da config se o ciclo não tem receita de salário; senão 0
  - estouro: percorre os ciclos completos desde o primeiro ciclo **que começou depois** do primeiro lançamento, levando o estouro de um para o outro
  - aportes de metas protegidas = 0 até a Fase 6

**Testes:** migração v1→v2 marca "Salário"; seed novo já marca; validações (cada mensagem); `normalizarTags`; salvar/atualizar/excluir+restaurar (mesmo id)/alternarPago/duplicar; transferência sem categoria; orçamento: renda prevista vira receita quando não há salário lançado; salário lançado não conta duas vezes; salário pago em 04/12/2026 antecipa o ciclo; estouro de ciclo completo é descontado; ciclo inicial de uso não passa estouro.

### Task 3: Regras do extrato

**Files:** Create `src/lib/extrato.ts`, `src/lib/extrato.test.ts`

**Produces:**
- `type PeriodoExtrato = { tipo: 'cicloAtual' | 'cicloAnterior' | 'mesAtual' | 'mesAnterior' | 'ultimos90' | 'tudo' } | { tipo: 'personalizado'; inicio: DataISO; fim: DataISO }`
- `interface FiltrosExtrato { periodo; tipo?: TipoTransacao; categoriaId?; contaId?; formaPagamento?; tag?; situacao?: 'pago' | 'pendente'; busca: string }`; `FILTROS_PADRAO` (ciclo atual, busca vazia)
- `resolverPeriodo(p, hoje, cicloAtual: Periodo, cicloAnterior: Periodo): Periodo | null` (`null` = tudo)
- `normalizarTexto(s: string): string` (minúsculas, sem acentos)
- `filtrarTransacoes(ts, filtros, periodo: Periodo | null, categorias: Map<number, Categoria>): Transacao[]` — busca em descrição, observação, nome da categoria e tags; conta casa origem ou destino
- `agruparPorDia(ts): { data: DataISO; totalCentavos: Centavos; itens: Transacao[] }[]` — dias em ordem decrescente; total = receitas − despesas
- `resumirPeriodo(ts): { entradasCentavos; saidasCentavos; saldoCentavos }`
- `contarFiltrosAtivos(f): number` (período diferente do padrão conta 1)
- `ordenarCategoriasPorUso(categorias, ts, hoje, dias = 90): Categoria[]` — sem arquivadas; mais usadas primeiro, empate pela `ordem`

### Task 4: Componentes base

**Files:** Create `src/components/ui/{BottomSheet,Confirmacao,Segmentado,CampoValor,Avisos}.tsx`, `src/hooks/useDados.ts`; Modify `src/App.tsx`, `src/pages/Mais.tsx`

**Produces:** `BottomSheet({ aberto, onFechar, titulo, children })` (`<dialog>` + `showModal`); `Confirmacao({ aberto, titulo, mensagem, rotuloConfirmar, destrutivo?, onConfirmar, onCancelar })`; `Segmentado<T>({ rotulo, nome, opcoes, valor, onChange, ocultarRotulo? })`; `CampoValor({ id, rotulo, valorCentavos, onChange, inputRef? })` (inputmode decimal, cursor sempre no fim); `AvisosProvider` + `useAvisos().mostrar({ mensagem, acao?: { rotulo, executar }, duracaoMs = 2000 })`; `useCategorias(tipo?)`, `useContas()`, `useContexto()`, `useOrcamento()`.

### Task 5: Lançamento rápido, edição e extrato (UI)

**Files:** Create `src/components/lancamento/FormularioLancamento.tsx`, `src/components/extrato/{ItemTransacao,ListaExtrato,FiltrosExtratoSheet,AcoesTransacao}.tsx`, `src/pages/Editar.tsx`; Modify `src/pages/Novo.tsx`, `src/pages/Extrato.tsx`, `src/App.tsx`, `src/components/layout/TabBar.tsx`, `src/components/layout/Layout.tsx`

- [ ] **Primeiro** o roteiro E2E (Edge headless, 393×852): + → digitar 1250 → categoria → Salvar ⇒ aviso "Ainda pode gastar hoje" e volta à tela anterior; Desfazer remove; extrato mostra "Hoje" e R$ 12,50; busca sem acento; marcar pendente; duplicar; editar valor; excluir com confirmação; deslizar mostra Editar/Excluir; nenhuma requisição externa; console sem erros. Rodar: falha.
- [ ] `/novo` e `/editar/:id` fora do Layout (tela cheia, sem tab bar), cabeçalho Cancelar · título · **Salvar**.
- [ ] "+" foca um campo invisível no toque (iOS só abre o teclado com gesto do usuário) e o formulário transfere o foco para o valor.
- [ ] Detalhes recolhidos: data, conta, forma de pagamento (padrão PIX), descrição, tags, observação, pago (padrão: data ≤ hoje), conta fixa.
- [ ] Extrato: resumo do período, busca, sheet de filtros com contador, lista virtualizada agrupada por dia, parcela "3/10", selo "Pendente", deslizar para Editar/Excluir, toque abre ações (Editar, Duplicar, Marcar pago/pendente, Excluir).
- [ ] Rodar o roteiro E2E: passa. `npm test` e `npm run build` passam.
