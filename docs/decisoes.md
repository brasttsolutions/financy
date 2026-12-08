# Decisões do projeto (Fase 0, 04/12/2026)

Este documento complementa o [PROMPT.md](../PROMPT.md). Onde os dois conflitarem, **vale este documento**.

## Objetivo

PWA pessoal para iPhone, custo zero, dados só no aparelho, que responde a qualquer momento:
quanto posso gastar **hoje**, **nesta semana** e **neste mês**, registra tudo o que entra e sai,
acompanha os boletos fixos do mês e orienta os primeiros passos para começar a investir.

## Stack

Vite + React + TypeScript (strict), Dexie + `useLiveQuery`, vite-plugin-pwa (atualização "prompt"),
Tailwind CSS, Recharts, date-fns (`ptBR`), Vitest, React Router com `HashRouter`.

Decisões técnicas (minhas):

- `base: './'` (caminho relativo) + `HashRouter`: o mesmo build roda no GitHub Pages, Cloudflare Pages
  ou Netlify sem mudança. A escolha de repositório público/privado fica para a Fase 10.
- Recharts carregado sob demanda (só na tela Relatórios/Investir), para o Início abrir em < 1 s.
- Datas guardadas como texto `AAAA-MM-DD`; "hoje" calculado no fuso `America/Sao_Paulo` via `Intl`.
  Nenhum cálculo depende de conversão de fuso.
- Dinheiro em centavos inteiros. Divisões arredondam **para baixo** (o limite diário nunca promete
  um centavo a mais do que existe).

## Removido: cartão de crédito

O usuário não tem cartão de crédito; paga quase tudo com PIX ou boleto.

- Sem tabela `cartoes`, sem faturas, sem a linha "faturas de cartão" no motor de orçamento.
- `transacoes` não tem `cartaoId`. `formaPagamento`: `'pix' | 'boleto' | 'debito' | 'dinheiro' | 'outro'`.
- Critério de aceite "a fatura respeita fechamento e vencimento" removido.
- Se um dia houver cartão, entra numa nova versão do schema do Dexie, sem perder dados.
- **Parcelamento continua** (carnê, boleto parcelado, Pix parcelado): a 1ª parcela conta como gasto
  variável no dia da compra; da 2ª em diante, cada parcela é reservada no início do ciclo em que cai,
  como uma conta fixa.

## Contas fixas (boletos do mês)

- Cadastro: nome, valor, dia de vencimento, categoria, forma de pagamento.
- Contas de valor variável (luz, água): valor **previsto**, corrigido quando o boleto chega.
- A cada ciclo o app gera a conta do mês como **pendente**; o usuário toca em **Pago**
  (podendo ajustar valor, data e conta de pagamento).
- Início: contas que vencem nos próximos 7 dias; atrasadas em vermelho no topo.
- Vencimento em fim de semana ou feriado: a conta só fica "atrasada" depois do **próximo dia útil
  bancário** (boleto pode ser pago nesse dia sem multa).

## Ciclo financeiro: 5º dia útil

- Salário **sempre até o 5º dia útil**, e **o sábado conta como dia útil** (regra da CLT).
- O pagamento **pode cair antes** (ex.: 04/12/2026, sexta, 4º dia útil, salário já recebido).
- Regra (minha decisão): o ciclo começa no 5º dia útil do mês. Se o salário for marcado como
  recebido **até 7 dias antes** dessa data, o ciclo começa no dia do recebimento. Se o usuário não
  marcar, vale o 5º dia útil. O ciclo termina na véspera do início do ciclo seguinte.
- O config de ciclo fica genérico (`'calendario' | dia fixo | Nº dia útil`) para poder mudar depois.

### Calendários de dias úteis (calculados offline)

| Calendário | Dias úteis | Usado em |
|---|---|---|
| Salário (CLT) | segunda a **sábado**, menos feriados nacionais e locais | início do ciclo |
| Bancário | segunda a sexta, menos feriados nacionais, Carnaval (seg/ter), Corpus Christi e feriados locais | vencimento de boletos |

Feriados nacionais: 01/01, Sexta-feira Santa (Páscoa − 2), 21/04, 01/05, 07/09, 12/10, 02/11,
15/11, 20/11, 25/12. Páscoa calculada pelo algoritmo de Meeus/Butcher.
Feriados locais (da cidade/estado) são cadastrados pelo usuário em Configurações.

## Virada do ciclo (minha decisão; configurável depois)

- **Sobrou** dinheiro: o app sugere "Mandar R$ X para a Reserva?" (não é automático).
- **Estourou**: o próximo ciclo começa com esse valor a menos, distribuído pelos dias.

## Meta de economia (minha decisão)

- Valor fixo **ou** % da renda (escolha em Configurações).
- A meta **inclui** os aportes das metas protegidas: o motor reserva
  `max(metaEconomia, soma dos aportes mensais das metas protegidas)`, nunca a soma.

## Nova fase: Investir (Fase 8)

Tela educativa, alimentada pelos dados do próprio usuário e por cotações públicas gratuitas.

- **Seu próximo passo**: sem reserva → "Reserva ideal: R$ X (6 × gastos essenciais médios).
  Guardando R$ Y/mês, você chega lá em Z meses."
- **Taxas do dia**: Selic, CDI, IPCA (Banco Central, API SGS).
- **Cotações**: Bitcoin e dólar (CoinGecko, AwesomeAPI), com aviso de risco/volatilidade.
- **Simulador**: "R$ Y/mês a 100% do CDI por N meses".
- **Guia curto offline**: ordem sugerida (controlar gastos → reserva em Tesouro Selic ou CDB com
  liquidez diária e FGC → só então risco, com uma parte pequena). Aviso fixo: educação financeira
  geral, não recomendação personalizada.

Privacidade e rede (exceção declarada à regra "sem rede"):

- APIs sem chave e com CORS aberto (testadas em 04/12/2026):
  `api.coingecko.com`, `economia.awesomeapi.com.br`, `api.bcb.gov.br`.
- Somente `GET` de cotações, **sem nenhum dado do usuário**, e só quando a tela Investir é aberta.
- Todo o acesso à rede fica isolado em `src/lib/mercado.ts`.
- Último valor guardado no IndexedDB com data/hora; offline, o app mostra esse valor.

## Ícone

Fundo sálvia `#4A6B57` com "R$" branco (sistema visual "Sálvia", escolhido em 04/12/2026; ver docs/design/sistema-visual.md). Versões 180 (apple-touch-icon), 192, 512 e 512 maskable.

## Fases (renumeradas)

0. Plano ✔
1. Base: Vite + TS + Tailwind + PWA + Dexie, schema, categorias padrão, tab bar, tema claro/escuro
2. Motor de orçamento (`orcamento.ts`) + calendário de dias úteis, com testes
3. Lançamento rápido + Extrato (CRUD de transações)
4. Dashboard "Posso gastar" (hoje/semana/mês, semáforo)
5. Contas fixas/boletos, recorrências (salário no 5º dia útil) e parcelamentos
6. Orçamento por categoria + Metas
7. Relatórios e gráficos
8. **Investir** (novo)
9. Backup (JSON/CSV), PIN, onboarding e "Como instalar"
10. Deploy no GitHub Pages e checklist no iPhone

## Critérios de aceite (ajustes ao PROMPT.md)

- Removido: fatura do cartão.
- Novo: boletos fixos geram lançamentos pendentes no ciclo e posso marcá-los como pagos.
- Novo: o ciclo começa no 5º dia útil (sábado conta); se eu marcar o salário recebido antes, o ciclo antecipa.
- Novo: a tela Investir mostra taxas e cotações online e o último valor guardado offline,
  sem enviar nenhum dado meu.
