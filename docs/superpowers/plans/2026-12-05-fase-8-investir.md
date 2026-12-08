# Fase 8 — Investir Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Tela Investir (Mais → Investir), educativa: o próximo passo do usuário (reserva de emergência) calculado com os dados dele, taxas do dia (Selic, CDI, IPCA), cotações (dólar, bitcoin) com aviso de risco, simulador "R$ Y/mês a 100% do CDI por N meses" e um guia curto offline.

**Architecture:** Toda a rede fica em `src/lib/mercado.ts` (URLs fixas, só `GET`, `fetch` injetável, leitores puros de cada API). Os últimos valores ficam numa tabela nova do IndexedDB (`indicadores`, versão 4 do Dexie) com data/hora; a tela mostra o que está guardado e só busca de novo ao ser aberta, se os valores tiverem mais de 15 minutos. As contas do usuário (gasto essencial médio, reserva ideal, prazo, simulador) são puras em `src/lib/investir.ts`.

**Tech Stack:** React 19, Dexie 4 + `useLiveQuery`, Tailwind 4 (tokens Sálvia), Lucide, Vitest.

**Spec:** docs/decisoes.md, "Nova fase: Investir (Fase 8)" (inclui a exceção declarada à regra "sem rede"); PROMPT.md (centavos, pt-BR, sem alert/confirm/prompt, nada de dados do usuário fora do celular).

## Global Constraints

- Rede: só `api.bcb.gov.br`, `economia.awesomeapi.com.br`, `api.coingecko.com`; só `GET`, sem nenhum dado do usuário (URLs fixas, sem cookies, sem referrer); só quando a tela Investir é aberta (ou no botão "Atualizar" dessa tela). Nenhuma outra tela faz requisição.
- `fetch` só existe em `src/lib/mercado.ts` (um teste garante).
- Último valor guardado no IndexedDB com data/hora; sem conexão, a tela mostra esse valor e quando ele foi buscado.
- Centavos inteiros; datas `AAAA-MM-DD`; pt-BR; sem alert/confirm/prompt; nenhuma dependência nova.
- Aviso fixo na tela: "Educação financeira geral, não é recomendação personalizada de investimento."
- Visual Sálvia: listas agrupadas, um número grande por tela, `marca` só em ações e seleção.

## Review Focus

1. API fora do ar, resposta estranha (HTML, lista vazia, `"valor": ""`, número negativo ou NaN) ou só uma das fontes falhando: nada de NaN na tela; o valor guardado continua; as fontes que deram certo são atualizadas.
2. Primeira abertura sem internet (nada guardado): as seções dizem que ainda não há valores e o simulador explica que precisa do CDI; nenhuma espera infinita.
3. Meta de reserva excluída ou arquivada depois de escolhida → volta a "sem reserva"; guardado ≥ reserva ideal → estado "reserva completa"; quanto guardar por mês = 0 → sem divisão por zero, frase pedindo para definir.
4. Usuário novo: nenhum ciclo completo e nenhuma conta fixa essencial → "ainda não dá para calcular" com o porquê; categorias essenciais sem gasto contam zero.
5. Abrir outras telas ou iniciar o app não faz requisição; abrir Investir duas vezes em 15 minutos busca uma vez só; só as 5 URLs fixas.

---

### Task 1: Mercado — rede isolada e valores guardados
**Files:** `src/lib/mercado.ts`, `src/lib/mercado.test.ts`, `src/lib/rede.test.ts`, `src/db/tipos.ts`, `src/db/db.ts` (versão 4), `src/db/indicadores.ts`, `src/db/indicadores.test.ts`
- Tipos: `IdIndicador = 'selic' | 'cdi' | 'ipca' | 'dolar' | 'bitcoin'`; `Indicador { id; valor: number; variacao24h?: number; referencia: DataISO; buscadoEm: number }`. Taxas em centésimos de ponto percentual (13,75% → 1375); preços em centavos.
- URLs: SGS `https://api.bcb.gov.br/dados/serie/bcdata.sgs.{432|4389|13522}/dados/ultimos/1?formato=json`; `https://economia.awesomeapi.com.br/json/last/USD-BRL`; `https://api.coingecko.com/api/v3/simple/price?ids=bitcoin&vs_currencies=brl&include_24hr_change=true&include_last_updated_at=true`.
- Leitores puros (`unknown` → valor ou `undefined`): `lerSerieBCB` (`[{"data":"09/12/2026","valor":"13.75"}]` → `{ valor: 1375, referencia: '2026-12-09' }`), `lerDolar` (`bid` "5.7034" → 570, `pctChange`, `create_date` → referência), `lerBitcoin` (`brl` 246471 → 24647100, `brl_24h_change`, `last_updated_at` → referência no fuso de São Paulo). Rejeitam: não-lista, lista vazia, valor vazio, não numérico, ≤ 0 (preço) ou < −100 / > 1000 (taxa), data inválida.
- `buscarIndicadores(buscar = fetch, agora = Date.now()): Promise<{ indicadores: Indicador[]; falhas: IdIndicador[] }>` — 5 pedidos em paralelo com `{ method: 'GET', credentials: 'omit', referrerPolicy: 'no-referrer', cache: 'no-store' }` e tempo-limite de 8 s; cada fonte falha sozinha.
- `precisaAtualizar(guardados, agora, idadeMaxMs = 15 min): boolean` — falta algum ou o mais velho passou da idade.
- `rede.test.ts`: nenhum arquivo de `src/` além de `mercado.ts` usa `fetch(`, `XMLHttpRequest`, `sendBeacon`, `WebSocket` ou `EventSource`.
- Dexie versão 4: `indicadores: 'id'`. `src/db/indicadores.ts`: `guardarIndicadores(db, lista)` (`bulkPut`, só os que vieram) e `lerIndicadores(db)`.
- Testes: cada leitor com a resposta real de 12/2026 e com as respostas estranhas do Review Focus 1; busca com `fetch` falso (uma fonte falhando, todas OK, tempo-limite); só `GET` e as 5 URLs; `precisaAtualizar` com 0, 4 e 5 guardados e com 14/16 min; guardar mantém o valor antigo de quem falhou.

### Task 2: Investir — contas do usuário (puro)
**Files:** `src/lib/investir.ts`, `src/lib/investir.test.ts`
- `gastoEssencialMedio(categorias, ts, ciclos: Periodo[], recorrencias): { mediaCentavos; origem: 'ciclos' | 'contasFixas'; ciclos: number } | undefined` — com ciclos completos (os de `ciclosParaMedia`, até 3): média do gasto (pago + pendente por competência, sem transferências) em categorias essenciais, ciclo sem gasto conta zero, para baixo. Sem ciclos: contas fixas ativas de despesa em categoria essencial, por mês (semanal × 52 / 12, anual / 12, para cima). Nada → `undefined`.
- `reservaIdeal(mediaCentavos) = ceil(6 × média / R$ 100) × R$ 100`.
- `guardaPorMes(opcoes): { centavos; origem: 'meta' | 'metaEconomia' | 'sobra' } | undefined` — primeiro o plano do ciclo da meta de reserva, depois a meta de economia do ciclo, depois a média do que sobrou (receitas − despesas) nos ciclos completos; só valores > 0.
- `proximoPasso(...)`: `{ estado: 'semDados' }` | `{ estado: 'criarReserva' | 'guardando', idealCentavos, guardadoCentavos, faltaCentavos, essencial, guarda?, meses? }` | `{ estado: 'completa', idealCentavos, guardadoCentavos }`. `meses = ceil(falta / guarda)` (sem rendimento: conta conservadora).
- `textoMeses(n)`: "1 mês", "11 meses", "1 ano", "1 ano e 2 meses", "3 anos e 4 meses".
- `simularAportes(aporteCentavos, meses, cdiCentesimos): { aportadoCentavos, rendimentoCentavos, impostoCentavos, liquidoCentavos, brutoCentavos }` — 100% do CDI, aporte no começo de cada mês, taxa mensal `(1 + cdi)^(1/12) − 1`; IR regressivo por aporte pelo tempo aplicado (30 dias por mês): até 180 d 22,5%, até 360 d 20%, até 720 d 17,5%, depois 15%.
- `textoTaxa(centesimos)`: "13,75%".
- Testes: média de 3 ciclos com um ciclo sem gasto; transferência e categoria não essencial fora; fallback de contas fixas (mensal, semanal, anual, inativa e receita fora); `undefined` sem nada; reserva 3.050,00 → 18.300,00; guarda por mês nas 3 origens e com tudo zero; estados (sem meta, meta arquivada tratada fora, guardado ≥ ideal → completa, guarda 0 → sem meses); simulador com CDI 0 (= aportes, IR 0), R$ 500 × 12 a 13,65% (valor fechado à mão no teste) e IR nas 4 faixas.

### Task 3: Tela Investir
**Files:** `src/pages/Investir.tsx`; `src/components/investir/ProximoPasso.tsx`, `Mercado.tsx`, `Simulador.tsx`, `GuiaInvestir.tsx`, `EscolherReservaSheet.tsx`; `src/pages/Mais.tsx`, `src/App.tsx`, `src/pages/EditarMeta.tsx`, `src/db/tipos.ts` (`Config.metaReservaId?`)
- Rota `mais/investir` sob demanda; link "Investir" (ícone `TrendingUp`) em Mais.
- Título "Investir" com Voltar; logo abaixo o aviso fixo em `nota`.
- **Seu próximo passo** (número grande): reserva ideal ou quanto falta; "6 × R$ X de gastos essenciais por mês (média dos últimos N ciclos | pelas suas contas fixas essenciais)"; "Guardando R$ Y/mês (origem), você chega lá em Z." Sem reserva: botão "Criar meta de reserva" → `/mais/metas/nova` com `state.modelo` (nome "Reserva de emergência", alvo = ideal, aporte = Y, protegida) e `state.reserva: true`; ao salvar, `metaReservaId` = id novo. Link "Já tenho uma meta para isso" → sheet com as metas ativas e "Nenhuma". Com reserva: barra `Progresso` (variante meta) e "Trocar meta". Completa: frase do próximo passo do guia.
- **Taxas do dia** (lista): Selic "meta do Copom", CDI "referência da renda fixa", IPCA "inflação em 12 meses até <mês>"; valores "13,75% ao ano".
- **Cotações** (lista): Dólar "R$ 5,70", Bitcoin "R$ 246.471,00", variação em 24 h com seta e sinal (texto, não só cor); aviso de risco embaixo.
- Linha de estado: "Atualizado hoje às 14:32" / "Sem conexão · valores de 04/12 às 19:07" / "Não foi possível atualizar agora" + botão "Atualizar"; e "O app só consulta as cotações. Nenhum dado seu é enviado."
- **Simulador**: valor por mês (`CampoValorLinha`, começa em Y ou R$ 500), prazo segmentado 1/2/3/5 anos; resultado "R$ X" + guardado, rendeu, imposto estimado, líquido; "100% do CDI de hoje (13,65% ao ano), sem garantia de rendimento futuro". Sem CDI guardado: frase pedindo conexão.
- **Por onde começar**: 3 passos numerados (controlar gastos; reserva em Tesouro Selic ou CDB com liquidez diária e FGC; só então risco, com uma parte pequena).

### Task 4: Verificação
- `npx vitest run`, `npx tsc -b`, `npm run build` (sem aviso de 500 kB).
- E2E `fase8.mjs` (relógio fixo em 10/12/2026, APIs simuladas com `page.route`), claro e escuro: 0 requisições externas em Início/Extrato/Relatórios/Mais; abrir Investir → 5 `GET` nas URLs fixas; reabrir → 0; "Atualizar" → 5; sem conexão → valores guardados com a hora; próxima passo com histórico de 3 ciclos; criar meta de reserva pela tela → barra de progresso; simulador mudando valor e prazo; 0 erros no console.
- Regressão: fase1, fase3, fase3-escuro, fase4/5/6/7 (claro/escuro).
