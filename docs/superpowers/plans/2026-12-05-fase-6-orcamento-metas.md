# Fase 6 — Orçamento por categoria e Metas Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Limite opcional por categoria com alertas em 80% e 100%, sugestão pela média dos últimos ciclos e visão 50/30/20; metas (caixinhas) com valor-alvo, prazo e quanto guardar por mês, em que as protegidas saem do "pode gastar"; meta de economia (valor ou % da renda); sugestão de guardar a sobra do ciclo anterior.

**Architecture:** Contas puras em `src/lib/metas.ts` e `src/lib/orcamentoCategorias.ts`. O motor (`orcamento.ts`) ganha só `retiradasMetasProtegidasCentavos`; `orcamentoAtual.ts` passa, para cada ciclo (inclusive os passados do estouro), a reserva e as retiradas das metas protegidas e devolve a sobra do ciclo anterior. Gravação em `src/db/metas.ts` e `src/db/categorias.ts`. Telas em Mais → "Orçamento por categoria" e "Metas", carregadas sob demanda.

**Tech Stack:** React 19, Dexie 4 + `useLiveQuery`, Tailwind 4 (tokens Sálvia), Lucide, Vitest + fake-indexeddb.

**Spec:** PROMPT.md §4 (metas, config), §5 (meta de economia, aportes), §6.4, §6.7; docs/decisoes.md (meta de economia = max(meta, aportes das protegidas); virada do ciclo: "Mandar R$ X para a Reserva?").

## Global Constraints

- Centavos inteiros; datas `AAAA-MM-DD`; pt-BR; nenhuma rede; sem alert/confirm/prompt; sem notificação push.
- O motor reserva `max(metaEconomia, Σ reserva das metas protegidas)`, nunca a soma.
- Reserva de uma meta protegida no ciclo = `max(plano do ciclo, aportes feitos no ciclo)`; retiradas no ciclo voltam para o disponível.
- Plano do ciclo usa o guardado **no início do ciclo**: guardar durante o ciclo não muda o plano do próprio ciclo.
- Gasto da categoria no ciclo = despesas pagas + pendentes com competência no ciclo (mesma regra do motor para fixas).
- Alerta: ≥ 80% do limite = atenção; > 100% = estourado. Nada de alerta fora do app.
- Nenhuma mudança de schema do Dexie (campos novos não são índices).

## Review Focus

1. Guardar numa meta protegida durante o ciclo não pode aumentar o "pode gastar" (o plano não cai no meio do ciclo).
2. Registrar dinheiro já guardado antes (campo "Já guardado" ou a sobra do ciclo anterior) não pode tirar do ciclo atual.
3. Excluir/editar uma meta ou um limite tem Desfazer e não deixa o Início com número velho (consultas ao vivo).
4. Categoria sem limite nunca gera alerta; limite 0 = sem limite; sugestão nunca sobrescreve limite existente.
5. Ciclo sem renda: 50/30/20 explica em vez de dividir por zero; % da renda com renda 0 = R$ 0.

---

### Task 1: Metas (puro) + motor
**Files:** `src/lib/metas.ts`, `src/lib/metas.test.ts`; `src/lib/orcamento.ts` (+ teste); `src/db/tipos.ts`
- `Meta` ganha `criadaEm: DataISO`, `aporteMensalCentavos?`, `movimentos: MovimentoMeta[]` (`{ data, valorCentavos (+ guardar / − retirar), criadoEm }`). `valorGuardadoCentavos` continua sendo o total atual. `Config.sobraAvisadaCiclo?: DataISO`.
- `guardadoEm(meta, data)` = total − movimentos com data ≥ `data` (mínimo 0).
- `ciclosAtePrazo(ciclo, prazo)`: 0 se prazo < início do ciclo; senão 1 + quantos `fim + 1 + k meses` (k ≥ 0, dia cortado no fim do mês) cabem até o prazo.
- `planoDoCiclo(meta, ciclo)`: 0 se arquivada, se o ciclo terminou antes de `criadaEm`, se já alcançou ou se o prazo passou; com prazo `ceil(falta / ciclos)`; sem prazo `min(aporteMensal, falta)`.
- `movimentosNoPeriodo(meta, periodo)` → `{ aportesCentavos, retiradasCentavos }`; `efeitoDasMetas(metas, ciclo)` → `{ reservaCentavos, retiradasCentavos }` só das protegidas não arquivadas.
- `resumoMeta(meta, ciclo)` → `{ fracao, faltaCentavos, planoCentavos, aportadoNoCicloCentavos, situacao: 'alcancada' | 'prazoPassou' | 'comPrazo' | 'mensal' | 'livre', texto }` com "Guarde R$ 500,00 por mês até 30/11/2027" · "Guarde R$ 300,00 por mês" · "Meta alcançada" · "O prazo passou · faltam R$ X" · "Sem prazo nem valor por mês".
- Motor: `EntradaOrcamento.retiradasMetasProtegidasCentavos` soma no disponível (não em receitas).
- Testes: criada no meio do ciclo reserva já neste ciclo; guardar R$ 200 de um plano de R$ 500 não muda a reserva; guardar R$ 700 reserva R$ 700; retirar R$ 100 devolve R$ 100; prazo dentro do ciclo atual = falta inteira; prazo 30/11/2027 a partir do ciclo 05/12/2026–06/01/2027 = 12 ciclos; 29/02.

### Task 2: Orçamento por categoria (puro)
**Files:** `src/lib/orcamentoCategorias.ts`, `src/lib/orcamentoCategorias.test.ts`
- `gastosPorCategoria(ts, periodo)` → `Map<id, { totalCentavos, pendenteCentavos }>` (despesas, competência no período).
- `estadoDoLimite(gasto, limite?)`: `'semLimite' | 'ok' | 'atencao' | 'estourado'`; `montarOrcamento(categorias, ts, ciclo, medias)` → `{ comLimite (maior % primeiro), semLimite (maior gasto primeiro), gastoComLimiteCentavos, totalLimitesCentavos }` (só despesas não arquivadas).
- `textoAlerta(linha)`: "Restaurantes já usou 85% do limite" · "Restaurantes chegou ao limite do ciclo" · "Restaurantes passou do limite em R$ 5,00"; `undefined` abaixo de 80% ou sem limite.
- `ciclosParaMedia(ciclo, primeiraData, cicloDe, max = 3)`: ciclos anteriores completos que começaram em ou depois do primeiro lançamento. `mediasPorCategoria(ts, ciclos)` (piso); `sugestaoDeLimite(media)` = múltiplo de R$ 10 acima.
- `divisao503020(categorias, ts, ciclo, renda, guardar)` → essenciais (categorias `essencial`), desejos (resto, sem categoria incluído), guardar (= economia reservada), livre; percentuais com piso.

### Task 3: Gravação e motor ligado ao banco
**Files:** `src/db/metas.ts`, `src/db/categorias.ts`, `src/db/orcamentoAtual.ts` (+ testes)
- `validarMeta(d, hoje, prazoAnterior?)` ("Dê um nome para a meta." · "Informe o valor da meta." · "O prazo precisa ser hoje ou depois."), `salvarMeta`, `excluirMeta`/`restaurarMeta`, `movimentarMeta(db, id, valorCentavos, data)` (devolve a meta anterior; retirar além do guardado lança erro), `guardarSobra(db, metaId, valor, dataFimCicloAnterior, inicioCiclo)` (movimento datado no fim do ciclo anterior + `sobraAvisadaCiclo`), `desfazerGuardarSobra`.
- `definirOrcamentoCategoria(db, id, { limiteCentavos, essencial })` (0 remove o limite; devolve a anterior), `aplicarLimites(db, Map)`, `restaurarCategorias`.
- `carregarOrcamento` lê metas e passa `efeitoDasMetas` em cada ciclo; devolve `OrcamentoAtual = ResultadoOrcamento & { sobraCicloAnteriorCentavos }` (só quando o ciclo anterior é completo e acompanhado). `alertaDaCategoria(db, categoriaId, agora)`.

### Task 4: Telas de metas
**Files:** `src/pages/Metas.tsx`, `src/pages/EditarMeta.tsx`, `src/components/metas/*`, `src/components/ui/CampoValorLinha.tsx`, `src/components/ui/Progresso.tsx` (`variante: 'gasto' | 'meta'`, `atencao`), `src/hooks/useDados.ts` (`useMetas`)
- Metas: grupo "Meta de economia" (valor ou %, abre painel) / "Metas protegidas pedem" / nota "Sai do que você pode gastar o maior dos dois: R$ X"; cartões de meta (guardado de alvo, barra, texto do plano, "Neste ciclo: R$ X de R$ Y", Guardar / Retirar); "Nova meta".
- Formulário: valor da meta, nome, já guardado, tem prazo → até, sem prazo → guardar por mês, proteger (padrão ligado), excluir (confirmação + Desfazer). Prévia "R$ 500,00 por mês em 12 meses".

### Task 5: Tela de orçamento por categoria
**Files:** `src/pages/OrcamentoCategorias.tsx`, `src/components/orcamento/*`
- Segmentado Categorias | 50/30/20. Categorias: resumo dos limites, "Definir limites pela média" (só categorias sem limite com média > 0; Desfazer), grupos "Com limite" e "Sem limite"; painel da categoria: limite (0 = sem), média e "Usar R$ X", essencial, "Remover limite".
- 50/30/20: renda do ciclo, Essenciais (até 50%), Desejos (até 30%), Guardar (pelo menos 20%), Ainda livre; sem renda → explicação.

### Task 6: Alertas e sobra no Início, links e rotas
**Files:** `src/components/ui/Avisos.tsx` (`detalhe`), `src/pages/Novo.tsx`, `src/components/inicio/LimitesCategorias.tsx`, `src/components/inicio/SobraCiclo.tsx`, `src/pages/Inicio.tsx`, `src/pages/Mais.tsx`, `src/App.tsx`
- Depois de lançar despesa numa categoria ≥ 80%: o aviso ganha a linha do alerta e dura 3,5 s.
- Início: "Limites por categoria" só com as categorias em atenção/estouradas (link para o orçamento); cartão "Sobraram R$ X no ciclo passado" com "Guardar numa meta" (painel: valor, meta) e "Agora não"; sem metas → "Criar meta".
- Mais: "Orçamento por categoria" e "Metas". Rotas `mais/orcamento`, `mais/metas`, `mais/metas/nova`, `mais/metas/:id` (lazy).

### Task 7: Verificação
- tsc, `npm test`, build; E2E fase6 (relógio fixo em 05/12/2026) claro e escuro: renda → meta de economia → meta protegida reduz o hero → guardar abaixo/acima do plano → retirar → limite de categoria e alertas 85%/estouro → Início "Limites" → 50/30/20 → sobra do ciclo anterior guardada → excluir meta + Desfazer; fase1/3/4/5 sem regressão (relógio fixo em 04/12/2026); 0 requisições externas, 0 erros no console.
