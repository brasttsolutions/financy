# Fase 7 — Relatórios e gráficos Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Aba Relatórios que responde "para onde foi meu dinheiro" no ciclo escolhido: taxa de economia, gastos por categoria, saldo ao longo do ciclo, comparação com o ciclo anterior, maiores despesas e entradas × saídas dos últimos 12 ciclos.

**Architecture:** Contas puras em `src/lib/relatorios.ts` (períodos, totais, comparação, histórico, saldo por dia) e `src/lib/graficos.ts` (escala e rótulos de eixo). Gráficos feitos à mão em HTML/SVG, sem biblioteca, em `src/components/relatorios/`. A página lê o ciclo escolhido de `?ciclo=AAAA-MM-DD` e é carregada sob demanda.

**Tech Stack:** React 19, Dexie 4 + `useLiveQuery`, Tailwind 4 (tokens Sálvia), Lucide, Vitest.

**Spec:** PROMPT.md §6.8 (rosca por categoria, barras receitas × despesas de 6 a 12 meses, linha do saldo, comparação "Você gastou 18% a mais em Delivery", ranking das maiores despesas, taxa de economia `(receitas − despesas) / receitas`); docs/decisoes.md (ciclo do 5º dia útil; gráficos fora do Início); skill dataviz (forma, cor validada, marcas, tabela equivalente).

## Global Constraints

- Centavos inteiros; datas `AAAA-MM-DD`; pt-BR; nenhuma rede; sem alert/confirm/prompt; nenhuma dependência nova.
- "Mês" = ciclo financeiro. Nome do ciclo = mês com mais dias dentro dele ("Dezembro de 2026"; curto "dez").
- Receitas e despesas de um período = pagas + pendentes com competência (`vencimento ?? data`) no período; transferências ficam fora.
- Saldo = dinheiro nas contas (só pagos, pela `data`), a mesma regra de `saldosDasContas` do Início.
- Cores de série (validadas com `validate_palette.js`, todas PASS): entradas `#3D8B5E` / `#5BB07F`, saídas `#5B6BC4` / `#8A97E6` (claro / escuro). Série única usa `marca`.
- Marcas: barra ≤ 24 px com ponta de 4 px arredondada e base reta, 2 px entre barras vizinhas; linha de 2 px; ponto ≥ 8 px com anel de 2 px da superfície; grade de 1 px sólida em `separador`; texto nunca na cor da série.
- Todo gráfico tem rótulo acessível e tabela equivalente; a leitura do valor fica no topo do cartão (valor primeiro, depois o nome).
- Número grande com algarismos proporcionais; colunas e eixos com `tabular-nums`.

## Review Focus

1. Ciclo sem receitas: taxa "—" sem dividir por zero; despesas maiores que receitas: taxa negativa e frase clara.
2. Ciclo em andamento: a comparação usa os mesmos primeiros N dias dos dois ciclos, nunca ciclo parcial contra ciclo inteiro.
3. O primeiro ciclo de uso (incompleto) não serve de "ciclo anterior" na comparação.
4. Tudo zero, um só ciclo, saldo constante ou negativo: escala sem NaN e sem barra de altura negativa.
5. Navegação entre ciclos não passa do ciclo atual nem de antes do primeiro lançamento; `?ciclo=` inválido cai no ciclo atual.

---

### Task 1: Relatórios — contas do ciclo (puro)
**Files:** `src/lib/relatorios.ts`, `src/lib/relatorios.test.ts`
- `mesDoCiclo(p: Periodo): { ano, mes }` (mês com mais dias; empate fica com o primeiro); `rotuloCiclo(p)` → "Dezembro de 2026"; `rotuloCicloCurto(p)` → "dez".
- `totaisDoPeriodo(ts, periodo, ate?: DataISO): { receitasCentavos, despesasCentavos }` (competência no período e ≤ `ate`).
- `taxaDeEconomia(t): number | undefined` — `trunc((r − d) × 100 / r)`; `undefined` com receitas ≤ 0.
- `gastosPorCategoriaNoPeriodo(categorias, ts, periodo): FatiaCategoria[]` com `{ categoria?: Categoria, nome, totalCentavos, percentual (do total, para baixo), fracaoDoMaior }`, maior primeiro; sem categoria vira "Sem categoria"; categoria arquivada continua.
- `maioresDespesas(ts, periodo, n = 5): Transacao[]` (valor desc, depois data desc).
- Testes: 05/12/2026–06/01/2027 = "Dezembro de 2026"; 30/11–06/01 = dezembro; taxa 3000/2305 → 23, receitas 0 → undefined, 1000/1200 → −20; pendente com vencimento no ciclo conta; transferência não conta; `ate` corta; percentuais e "Sem categoria".

### Task 2: Comparação, histórico, saldo e escala (puro)
**Files:** `src/lib/relatorios.ts` (+ teste), `src/lib/graficos.ts`, `src/lib/graficos.test.ts`
- `compararComAnterior(categorias, ts, ciclo, anterior, hoje, primeiraData): Comparacao | undefined` — `undefined` se `anterior.inicio < primeiraData` ou sem lançamentos. Ciclo com hoje dentro: corte atual = hoje e corte anterior = `min(anterior.inicio + (hoje − ciclo.inicio), anterior.fim)`, `parcial: true`, `dias`. `Comparacao = { parcial, dias, totalAtualCentavos, totalAnteriorCentavos, variacaoTotal?: number, destaques: DestaqueCategoria[] }`; destaque `{ nome, atualCentavos, anteriorCentavos, texto }`: entra se `max ≥ R$ 20`, `|Δ| ≥ R$ 20` e (anterior 0 ou `|Δ| ≥ 10%` do anterior); até 3, maior `|Δ|` primeiro. Textos: "Você gastou 18% a mais em X" / "a menos" (`round`), "Você gastou R$ 141,60 em X" (anterior 0), "Você não gastou nada em X" (parcial: "Ainda não gastou nada em X").
- `historicoDeCiclos(ts, ciclo, primeiraData, cicloDe, max = 12): ResumoCiclo[]` `{ periodo, rotulo, receitasCentavos, despesasCentavos }`, do mais antigo ao escolhido, começando no ciclo que contém o primeiro lançamento.
- `saldoPorDia(contas, ts, periodo, ate): PontoSaldo[]` `{ data, saldoCentavos }` do início até `min(fim, ate)`; vazio se `ate < inicio`.
- `graficos.ts`: `escalaBonita(min, max, alvo = 4): { min, max, ticks }` (passos 1, 2, 2,5, 5 × 10ⁿ; tudo zero → 0..1000; min = max → abre em volta) e `rotulosDoEixo(ticks): string[]` ("R$ 0", "R$ 2.000"; com o maior ≥ R$ 10.000: "R$ 10 mil", "R$ 2,5 mil"; negativos com "−").
- Testes: corte do anterior no dia 6; parcial vs ciclo passado inteiro; primeiro ciclo incompleto → undefined; limiares de destaque; histórico com 2 ciclos e com 14 (corta em 12); saldo com transferência entre contas (total não muda) e pendente (não muda); escala 0..0, 0..2305,00, −500..1200, 5000..5000.

### Task 3: Tela Relatórios — período, números e listas
**Files:** `src/pages/Relatorios.tsx`; `src/components/relatorios/SeletorCiclo.tsx`, `TaxaEconomia.tsx`, `ParaOndeFoi.tsx`, `Comparacao.tsx`, `MaioresDespesas.tsx`; `src/pages/Extrato.tsx`; `src/App.tsx`
- `?ciclo=` → `cicloDe(param)`; inválido ou depois do ciclo atual → ciclo atual. Setas "Ciclo anterior"/"Próximo ciclo" (44 px) desligadas nos limites (Review Focus 5). Subtítulo "05/12 a 06/01 · em andamento".
- Número grande: "Taxa de economia", "23%", "Entrou R$ X · saiu R$ Y"; sem receitas "—" e "Sem receitas neste ciclo"; negativa com "Saiu mais do que entrou".
- "Para onde foi": lista agrupada; cada linha com ícone, nome, valor, barra fina de uma cor (`marca`) proporcional ao maior e "N%" ("<1%" acima de zero). Toque abre o Extrato filtrado (categoria + período do ciclo) via `navigate('/extrato', { state: { filtros } })`; o Extrato aceita `location.state.filtros` como filtro inicial.
- "Comparado ao ciclo anterior": total + até 3 destaques, cada um com "R$ antes → R$ agora"; parcial explica "nos primeiros N dias de cada ciclo"; sem anterior completo: frase explicando.
- "Maiores despesas": até 5 linhas → `/editar/:id`; pendente marcado.
- Sem nenhum lançamento: frase + botão "Lançar".
- Rota `relatorios` carregada sob demanda (`SobDemanda`).

### Task 4: Gráficos — entradas × saídas e saldo no ciclo
**Files:** `src/components/relatorios/EntradasSaidas.tsx`, `SaldoNoCiclo.tsx`, `LeituraGrafico.tsx`; `src/index.css` (tokens `serie-entradas`, `serie-saidas`)
- Entradas × saídas: legenda (quadrado + nome), eixo com `escalaBonita` e `rotulosDoEixo`, colunas agrupadas por ciclo (2 px entre as duas), rótulo curto embaixo (o ciclo escolhido em negrito). Toque/arrasto/setas escolhem o ciclo; a leitura no topo mostra "Dezembro de 2026", entradas, saídas e saldo, com traço da cor de cada série. Botão "Ver tabela" troca por tabela (Ciclo · Entradas · Saídas · Saldo).
- Saldo no ciclo: linha de 2 px em `marca` com área a 10%, ponto final de 8 px com anel, linha do zero se o domínio cruzar 0. Arrastar mostra a linha vertical e o ponto do dia; leitura no topo ("Hoje" ou "Ter, 08/12" + saldo). "Ver tabela": dias em que o saldo mudou, mais o primeiro e o último.
- Rótulo acessível resumido em cada gráfico; leitura em `aria-live="polite"`.

### Task 5: Verificação
- `npx vitest run`, `npx tsc -b`, `npm run build` (sem aviso de 500 kB).
- E2E `fase7.mjs` (relógio fixo em 10/12/2026), claro e escuro: histórico de 3 ciclos lançado pela tela; taxa de economia; categoria → Extrato filtrado; comparação parcial; maiores despesas → editar; navegar ciclos e limites; tabela de cada gráfico; leitura ao tocar numa coluna; 0 requisições externas, 0 erros no console.
- Regressão: fase1, fase3, fase3-escuro, fase4 e fase5 (claro/escuro), fase6 (claro/escuro).
