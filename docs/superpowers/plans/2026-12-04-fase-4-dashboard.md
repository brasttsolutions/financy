# Fase 4 — Início "Posso gastar" Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** A tela Início responde "quanto posso gastar hoje, nesta semana e neste ciclo", com semáforo, contas a vencer, gastos dos últimos 7 dias, saldo das contas e os lançamentos de hoje.

**Architecture:** O motor (`src/lib/orcamento.ts`, Fase 2) já calcula hoje/semana/mês. Esta fase cria funções puras de apresentação em `src/lib/inicio.ts` (estado do número principal, contas a vencer, gastos por dia, saldos) e formatações de data em `src/lib/datas.ts`, todas testadas; os componentes em `src/components/inicio/` só desenham. As ações de um lançamento (painel, excluir, desfazer) saem do Extrato para um hook comum.

**Tech Stack:** React 19, Dexie `useLiveQuery`, Tailwind 4 (tokens Sálvia), Lucide, Vitest. Sem Recharts no Início (decisões: Início abre em < 1 s); o mini-gráfico é feito com `div`s.

**Spec:** PROMPT.md §5 e §6.1; docs/decisoes.md (sem cartão; contas atrasadas só depois do próximo dia útil bancário; estouro vai para o próximo ciclo); docs/design/sistema-visual.md §6–§7; tela Início do canvas aprovado (opção B).

## Global Constraints

- Dinheiro em centavos inteiros; datas `AAAA-MM-DD`; textos em pt-BR; nenhuma rede.
- Semáforo: verde > 50% do limite do dia; amarelo 20–50%; laranja < 20%; vermelho estourado (`classificarSemaforo`).
- Rótulos do ritmo: No ritmo / Mais devagar / No limite / Passou do limite — ponto de 8 px + palavra (spec §6).
- Fixas (conta fixa, recorrência, parcela ≥ 2) não entram no gasto do dia (`ehDespesaFixa`).
- Um único número grande por tela; sem sombra em conteúdo; sem telas de esqueleto.

## Review Focus

1. Nenhuma renda no ciclo (app recém-instalado): o Início não pode dizer "passou do limite" — explica e oferece "Lançar receita".
2. Ciclo estourado: o número principal mostra o estouro em vermelho e diz que ele sai do próximo ciclo.
3. Boleto que vence no sábado não fica "atrasado" na segunda (próximo dia útil bancário).
4. Lançar uma despesa atualiza o Início na hora (consulta ao vivo).
5. Transferência entre contas não muda o saldo total.

---

### Task 1: Formatação de datas
**Files:** `src/lib/datas.ts`, `src/lib/datas.test.ts`
- `formatarDataLonga('2026-12-04')` → `'Sexta-feira, 4 de dezembro'`
- `formatarDiaMesCurto('2027-01-06')` → `'6 de jan.'`
- `nomeDiaSemana('2026-12-06')` → `'domingo'`
- `diaSemanaCurto('2026-12-07')` → `'seg'` (sem ponto)

### Task 2: Funções do Início
**Files:** `src/lib/inicio.ts`, `src/lib/inicio.test.ts`
- `estadoDoHeroi(r: ResultadoOrcamento): 'semRenda' | 'estourouCiclo' | 'passouHoje' | 'normal'` — nessa ordem de prioridade: receitas ≤ 0; `mes.podeGastarCentavos < 0`; `hoje.podeGastarCentavos < 0`.
- `ROTULO_RITMO: Record<Semaforo, string>`.
- `proximasContas(ts, hoje, cal, dias = 7): ContaAVencer[]` — despesas pendentes com `vencimento ?? data` ≤ hoje + 7; `atrasada` = próximo dia útil bancário do vencimento < hoje; atrasadas primeiro, depois por vencimento.
- `textoVencimento(c, hoje)`: "Vence hoje" · "Vence amanhã" · "Vence em N dias · dd/mm" · "Pague hoje sem multa" / "Pague até dd/mm sem multa" (venceu em dia sem banco) · "Atrasada · venceu em dd/mm".
- `gastosPorDia(ts, hoje, dias = 7)`: dias terminando hoje; só despesas variáveis, pela data de competência.
- `saldosDasContas(contas, ts)`: saldo inicial + receitas pagas − despesas pagas; transferência paga sai de uma conta e entra na outra; pendentes não contam.
- `rotuloFimSemana(fim, hoje)` / `rotuloFimCiclo(fim, hoje)`: "até domingo" / "até 6 de jan." / "termina hoje".

### Task 3: Mensagem após lançar sem renda
**Files:** `src/lib/mensagens.ts` (+ teste), `src/pages/Novo.tsx`
- `mensagemPosLancamento(r)`: sem renda → "Lançamento salvo"; senão a mensagem atual.
- `#/novo?tipo=receita` abre o formulário já em Receita.

### Task 4: Ações de lançamento compartilhadas
**Files:** `src/components/extrato/useAcoesLancamento.tsx` (novo), `src/pages/Extrato.tsx`
- Painel de ações + confirmação de exclusão + avisos com "Desfazer" saem do Extrato, sem mudar o comportamento (E2E da Fase 3 continua verde).

### Task 5: Tela Início
**Files:** `src/pages/Inicio.tsx`, `src/components/inicio/*`, `src/components/ui/Progresso.tsx`
- Ordem: data → número principal (+ ritmo + progresso + "Gastou R$ X hoje") → Semana | Ciclo (valor + barra) → Saldo nas contas → Próximas contas → Últimos 7 dias (barras + linha do limite ideal) → Hoje.
- Toque numa conta ou lançamento abre o mesmo painel do Extrato (inclui "Marcar como pago").

### Task 6: Verificação
- tsc, `npm test`, build; E2E (fase1, fase3, novo fase4: sem renda → receita → despesa → número cai; conta pendente aparece e some ao marcar como paga); capturas claro/escuro.
