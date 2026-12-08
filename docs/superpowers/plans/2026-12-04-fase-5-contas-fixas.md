# Fase 5 — Contas fixas, recorrências e parcelamentos Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Cadastrar contas fixas e receitas que se repetem (salário no 5º dia útil), gerar os lançamentos pendentes de cada ciclo ao abrir o app, marcar como pago ajustando valor/data/conta, e parcelar compras em N meses.

**Architecture:** Regras de datas puras em `src/lib/recorrencias.ts` e `src/lib/parcelamento.ts`; listas "A pagar/A receber" em `src/lib/contasFixas.ts`; gravação e geração idempotente em `src/db/recorrencias.ts` (Dexie, transação rw, `geradoAte` + deduplicação por vencimento). O motor (Fase 2) não muda: lançamentos gerados têm `recorrenciaId`/`vencimento` e já contam como fixos no ciclo do vencimento.

**Tech Stack:** React 19, Dexie 4 + `useLiveQuery`, Tailwind 4 (tokens Sálvia), Lucide, Vitest + fake-indexeddb.

**Spec:** PROMPT.md §4, §5 (parcelamentos), §6.6, §12; docs/decisoes.md (contas fixas, ciclo no 5º dia útil, parcelamento sem cartão).

## Global Constraints

- Centavos inteiros; datas `AAAA-MM-DD`; pt-BR; nenhuma rede; sem alert/confirm/prompt.
- Lançamento gerado: `pago: false`, `vencimento = data`, `fixa = (tipo === 'despesa')`, `recorrenciaId`.
- Parcelas: a 1ª é gasto variável no dia da compra; da 2ª em diante, pendentes com vencimento mensal (o motor já as trata como fixas por `parcelaAtual > 1`).
- Pagar uma conta pode ajustar valor, data e conta; o vencimento não muda (a competência continua a mesma).
- Conta atrasada só depois do próximo dia útil bancário (Fase 4, `proximasContas`).
- Salário: calendário de salário (sábado conta). Dia útil de despesa: calendário bancário.

## Review Focus

1. Abrir o app duas vezes (ou dois efeitos simultâneos no modo estrito) não duplica lançamentos gerados.
2. Excluir um lançamento gerado não o faz voltar na próxima abertura.
3. Salário recebido antes do 5º dia útil antecipa o ciclo, e o próximo ciclo gera as contas que caem nele.
4. Lançar à mão algo que já está previsto (salário, aluguel) não pode contar duas vezes: o formulário oferece "é este previsto".
5. Editar uma recorrência atualiza as ocorrências pendentes futuras sem duplicar as já pagas.

---

### Task 1: Regras de recorrência (puras)
**Files:** `src/lib/recorrencias.ts`, `src/lib/recorrencias.test.ts`; `Recorrencia.geradoAte?` em `src/db/tipos.ts`
- `datasDaRecorrencia(r, de, ate, cal): DataISO[]` — mensal (dia, cortado no fim do mês; ou N-ésimo dia útil), semanal, anual (29/02 → 28/02); respeita `inicio`/`fim`.
- `descreverRegra(r)`: "Todo dia 10" · "5º dia útil do mês" · "Toda segunda" · "Todo sábado" · "Todo ano em 15 de março".
- `janelaDeGeracao(r, ciclo, hoje)`: de `max(inicio, ciclo.inicio, geradoAte + 1)` até `min(fim, max(ciclo.fim, hoje + 7))`; `null` se vazia.
- `lancamentoDaRecorrencia(r, data, agora)`.
- Testes: dia 31 em fev/abr; 2028-02-29; 5º dia útil de nov/2026 = 07/11 (salário) e de dez/2026 = 07/12 (bancário); início/fim; janela.

### Task 2: Parcelas, listas e "previsto parecido" (puras)
**Files:** `src/lib/parcelamento.ts`, `src/lib/contasFixas.ts`, `src/lib/inicio.ts` (+ testes)
- `dividirEmParcelas(total, n)`: piso; o resto vai na 1ª (100000/3 → 33334, 33333, 33333). `datasDasParcelas(data, n)`: mesmo dia todo mês, cortado no fim do mês. `textoParcelas(total, n)`: "10× de R$ 100,00".
- `contasDoCiclo(ts, tipo, ciclo, hoje, cal)`: despesas fixas do ciclo + pendentes (receitas: todas do ciclo + pendentes); pendentes atrasadas ou até hoje + 7 de fora do ciclo também; pendentes primeiro; totais pago/falta só do ciclo.
- `contasPrevistasParecidas(ts, {tipo, categoriaId, data})`: pendentes geradas por recorrência, mesmo tipo e categoria, vencimento entre data − 31 e data + 10, mais próximas primeiro (máx. 3).
- `proximasContas` passa a incluir receitas pendentes ("Previsto para amanhã"; nunca "atrasada"). `resumoCiclo(mes)`: "Gastou X de Y no ciclo" ou "As contas fixas passam da renda em R$ Z".

### Task 3: Gravação e geração
**Files:** `src/db/recorrencias.ts` (novo), `src/db/transacoes.ts` (+ testes)
- `validarRecorrencia`, `dadosDaRecorrencia`, `salvarRecorrencia(db, d, hoje, id?)` (salário mensal ajusta `config.ciclo`; edição apaga pendentes com vencimento ≥ hoje e regenera), `excluirRecorrencia` (apaga a recorrência e as pendentes; devolve tudo para Desfazer), `restaurarRecorrencia`, `gerarLancamentosRecorrentes(db, agora)` (idempotente).
- `registrarPagamento(db, id, {valorCentavos, data, contaId})`, `marcarComoPendente` (volta a data para o vencimento), `salvarParcelado(db, d)`, `excluirParcelamento(db, grupo)`, `restaurarLancamentos`, `excluirLancamentos`; ao editar um pendente com vencimento, o vencimento acompanha a data.

### Task 4: Geração ao abrir o app
**Files:** `src/hooks/useGeracaoRecorrente.ts`, `src/App.tsx`
- Roda ao abrir, na virada do dia e quando o ciclo muda (salário recebido).

### Task 5: Pagar e excluir
**Files:** `src/components/lancamento/PagarSheet.tsx`, `src/components/extrato/useExclusaoLancamento.tsx`, `useAcoesLancamento.tsx`, `AcoesTransacao.tsx`, `src/components/ui/Confirmacao.tsx`, `src/pages/Editar.tsx`
- "Marcar como pago/recebido" abre o painel (valor, data, conta); "Desfazer" volta o registro anterior. Parcela: "Excluir só esta parcela" / "Excluir as N parcelas".

### Task 6: Formulário de lançamento
**Files:** `FormularioLancamento.tsx`, `src/pages/Novo.tsx`
- Despesa nova: linha "Parcelas" (À vista, 2×…24×, 36×, 48×) + "10× de R$ 100,00". Categoria com previsto parecido: cartão "É o Aluguel de 10/12?" — escolhido, salvar registra o pagamento dele em vez de criar outro.

### Task 7: Telas de contas fixas
**Files:** `src/pages/ContasFixas.tsx`, `src/pages/EditarRecorrencia.tsx`, `src/components/contasFixas/*`, `src/App.tsx`, `src/pages/Mais.tsx`, `src/components/inicio/ProximasContas.tsx`, `Heroi.tsx`, `src/components/layout/Pagina.tsx`
- Mais → "Contas fixas e recorrências". Segmentado A pagar | A receber; resumo do ciclo; lista; "Cadastradas"; "Nova conta fixa"/"Nova receita fixa". Formulário: tipo, valor, nome, categoria, repete, dia, forma, conta, valor muda todo mês, começa em, termina, ativa, excluir. Início: "Ver todas".

### Task 8: Verificação
- tsc, `npm test`, build; E2E fase5 (salário recorrente → receber antes → ciclo antecipa; aluguel gera pendente e reserva; pagar; 10× aparece em 10 meses e a 2ª reserva no ciclo; previsto parecido não duplica; excluir parcelas) claro e escuro; fase1, fase3, fase4 sem regressão; 0 requisições externas.
