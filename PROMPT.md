# Prompt: App de controle financeiro pessoal (PWA para iPhone, custo zero)

## 1. Papel e objetivo

Você é um desenvolvedor front-end sênior especialista em PWAs para iOS. Construa comigo, passo a passo, um **aplicativo de controle financeiro pessoal** que eu vou usar **sozinho, no meu iPhone**, instalado pela opção "Adicionar à Tela de Início" do Safari.

O app precisa responder, a qualquer momento, a três perguntas:

1. **Quanto eu posso gastar hoje?**
2. **Quanto ainda posso gastar nesta semana?**
3. **Quanto ainda posso gastar neste mês?**

Também precisa registrar **tudo o que entra e tudo o que sai** e me mostrar para onde o dinheiro está indo.

## 2. Restrições obrigatórias (não negociáveis)

- **Custo zero.** Nada de Apple Developer Program, servidor pago, banco de dados na nuvem, API paga ou assinatura. Se alguma sugestão sua tiver custo, avise antes e proponha uma alternativa gratuita.
- **PWA (Progressive Web App)**, não app nativo. Não preciso de Mac nem de Xcode.
- **Sem backend e sem login.** Todos os dados ficam **somente no aparelho** (IndexedDB). Nenhum dado financeiro sai do celular.
- **Funciona 100% offline** depois da primeira abertura (service worker com cache do app).
- **Idioma pt-BR**, moeda **BRL (R$)**, formato de data **dd/mm/aaaa**, semana começando na **segunda-feira** (configurável), fuso `America/Sao_Paulo`.
- **Dinheiro em centavos inteiros** (`number` inteiro, nunca float) em todo cálculo e armazenamento. Formatação só na exibição, com `Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' })`.
- **Hospedagem gratuita com HTTPS** (GitHub Pages, Cloudflare Pages ou Netlify, no plano grátis).

## 3. Stack sugerida

- **Vite + React + TypeScript** (modo `strict`)
- **Dexie.js** para IndexedDB (com `dexie-react-hooks` / `useLiveQuery`)
- **vite-plugin-pwa** (Workbox) para manifest e service worker, com estratégia de atualização "prompt" (aparece o aviso "Nova versão disponível — atualizar")
- **Tailwind CSS** para o estilo
- **Recharts** (ou Chart.js) para os gráficos
- **date-fns** com locale `ptBR` para datas
- **Vitest** para os testes do motor de cálculo
- **React Router** em modo hash (`HashRouter`) para funcionar no GitHub Pages sem configurar o servidor

Se preferir algo mais simples e justificar, pode propor, desde que mantenha as restrições da seção 2.

## 4. Modelo de dados (IndexedDB)

Crie as tabelas abaixo com versionamento de schema do Dexie (para eu poder evoluir o app sem perder dados).

- **contas**: `id, nome, tipo ('corrente' | 'poupanca' | 'carteira' | 'investimento'), saldoInicialCentavos, cor, arquivada`
- **cartoes**: `id, nome, limiteCentavos, diaFechamento, diaVencimento, contaPagamentoId, cor, arquivado`
- **categorias**: `id, nome, tipo ('receita' | 'despesa'), icone, cor, orcamentoMensalCentavos?, essencial (boolean), ordem, arquivada`
  - Criar categorias padrão: Moradia, Alimentação/Mercado, Restaurantes/Delivery, Transporte, Saúde, Educação, Lazer, Assinaturas, Compras, Contas da casa (luz, água, internet, gás), Pets, Presentes, Impostos/Taxas, Outros. Para receitas: Salário, Freela/Extra, Rendimentos, Reembolso, Outros.
- **transacoes**: `id, tipo ('receita' | 'despesa' | 'transferencia'), valorCentavos, data (YYYY-MM-DD), descricao, categoriaId, contaId?, cartaoId?, contaDestinoId? (transferência), pago (boolean), formaPagamento ('pix' | 'debito' | 'credito' | 'dinheiro' | 'boleto' | 'outro'), parcelaAtual?, totalParcelas?, grupoParcelamentoId?, recorrenciaId?, tags[], observacao?, criadoEm, atualizadoEm`
- **recorrencias**: `id, tipo, valorCentavos, descricao, categoriaId, contaId?/cartaoId?, frequencia ('mensal' | 'semanal' | 'anual'), diaDoMes?, diaDaSemana?, inicio, fim?, ativa`. Exemplos: salário, aluguel, academia, streaming.
- **metas**: `id, nome, valorAlvoCentavos, valorGuardadoCentavos, prazo?, cor, protegida (boolean)`. Dinheiro de metas protegidas não entra no "posso gastar".
- **config**: `rendaMensalPrevistaCentavos, metaEconomiaMensal (valor fixo ou % da renda), diaInicioCiclo (1 = mês calendário; ou o dia do pagamento, ex.: 5), inicioSemana, reservaSegurancaCentavos, tema ('auto' | 'claro' | 'escuro'), pinAtivo, ultimoBackupEm`

## 5. O coração do app: motor de orçamento ("Posso gastar")

Implemente o cálculo como **funções puras** num módulo isolado (`src/lib/orcamento.ts`), **com testes unitários** cobrindo casos-limite (início e fim do ciclo, mês com 28/29/30/31 dias, gasto acima do limite, ciclo que começa no dia do pagamento).

**Ciclo:** o mês financeiro vai do `diaInicioCiclo` até o dia anterior a ele no mês seguinte (por padrão, do dia 1 ao último dia do mês).

**Cálculo mensal:**

```
disponivelParaGastarNoCiclo =
    receitas previstas do ciclo (recebidas + recorrentes ainda a receber)
  − despesas fixas do ciclo (recorrentes + contas já agendadas, pagas ou não)
  − faturas de cartão que vencem no ciclo (o que ainda não foi lançado como gasto do ciclo)
  − meta de economia do mês
  − aportes para metas protegidas
  − reserva de segurança

gastoVariavelNoCiclo = soma das despesas não fixas lançadas no ciclo

restanteNoMes = disponivelParaGastarNoCiclo − gastoVariavelNoCiclo
```

**Cálculo diário (com sobra acumulada, "rollover"):**

```
diasRestantes = dias do hoje até o fim do ciclo (incluindo hoje)
gastoHoje = despesas variáveis lançadas hoje
limiteHoje = (restanteNoMes + gastoHoje) / diasRestantes   // calculado no início do dia
podeGastarHoje = limiteHoje − gastoHoje
```

Se eu economizar hoje, o limite de amanhã sobe; se eu passar, ele cai. Mostre também o **limite diário "ideal"** (`disponivelParaGastarNoCiclo / diasDoCiclo`) para comparação.

**Cálculo semanal:**

```
diasRestantesNaSemana = dias de hoje até o fim da semana, sem passar do fim do ciclo
podeGastarNaSemana = (limiteHoje × diasRestantesNaSemana) − gastoHoje
gastoNaSemana = despesas variáveis desde o início da semana
```

**Regras importantes:**

- Fixas versus variáveis: despesas vindas de recorrência ou marcadas como "conta fixa" não consomem o limite diário (já foram reservadas no mensal).
- Compras no crédito: entram no gasto **do dia da compra** (para o controle diário refletir o comportamento real). Em paralelo, o app acompanha a **fatura** por cartão (fechamento e vencimento). Não desconte duas vezes: quando eu pagar a fatura, isso é um pagamento de algo já contabilizado, não um novo gasto.
- Parcelamentos: uma compra em N vezes gera N lançamentos, um por mês, ligados por `grupoParcelamentoId`. Para o orçamento, conta a parcela do ciclo. Mostre "3/10" na lista.
- Se `restanteNoMes` ficar negativo, mostre em vermelho quanto estourou e o novo limite diário necessário para compensar.
- **Cores do semáforo** do "Posso gastar hoje": verde (sobrando mais de 50% do limite do dia), amarelo (de 20% a 50%), laranja (até 20%), vermelho (estourado).

## 6. Telas e funcionalidades

### 6.1 Início (dashboard)
- **Número grande:** "Você pode gastar hoje: R$ X", com o semáforo de cores.
- Logo abaixo: "Nesta semana: R$ Y" e "Neste mês: R$ Z", cada um com uma barra de progresso (gasto / limite).
- Saldo total das contas e a fatura atual de cada cartão.
- **Próximas contas** a vencer nos próximos 7 dias, com destaque para as atrasadas.
- Mini-gráfico dos gastos dos últimos 7 dias comparados ao limite diário.
- **Botão flutuante "+"** grande, sempre visível, para lançar.

### 6.2 Lançamento rápido (prioridade máxima de UX)
- Registrar uma despesa em **até 3 toques**: valor → categoria → salvar.
- Teclado numérico (`inputmode="decimal"`) com máscara de moeda que digita da direita para a esquerda (digitar 1, 2, 5, 0 mostra R$ 12,50).
- Alternar Despesa / Receita / Transferência.
- Campos opcionais recolhidos: data (padrão hoje), conta ou cartão, forma de pagamento, descrição, parcelas, tags, observação, "repetir todo mês".
- Categorias mais usadas aparecem primeiro.
- Depois de salvar, mostrar por 2 segundos "Ainda pode gastar hoje: R$ X", com opção **Desfazer**.
- Duplicar um lançamento anterior com um toque.

### 6.3 Extrato (transações)
- Lista agrupada por dia, com total do dia.
- Filtros: período, tipo, categoria, conta/cartão, forma de pagamento, tag, pago/pendente.
- Busca por texto.
- Deslizar para editar ou excluir (com confirmação dentro do app; não usar `confirm()` nativo).
- Marcar como pago/pendente.

### 6.4 Orçamento por categoria
- Limite mensal opcional por categoria, com barra de progresso e alerta ao chegar a 80% e a 100%.
- Sugestão automática inicial baseada na média dos últimos 3 meses (quando houver histórico).
- Visão "50/30/20" opcional: essenciais / desejos / poupança.

### 6.5 Cartões de crédito
- Fatura atual e próximas faturas (calculadas pela data de fechamento).
- Limite usado versus disponível.
- Botão "Pagar fatura", que gera a transferência da conta para o cartão.

### 6.6 Contas fixas e recorrências
- Cadastro de salário, aluguel, assinaturas etc.
- Geração automática dos lançamentos previstos do ciclo (como "pendente") ao abrir o app.
- Lista "A pagar" e "A receber" do mês.

### 6.7 Metas (caixinhas)
- Criar metas (reserva de emergência, viagem, etc.), com valor-alvo e prazo.
- Mostrar quanto guardar por mês para cumprir o prazo.
- Metas "protegidas" saem do valor disponível para gastar.

### 6.8 Relatórios
- Gráfico de pizza ou rosca por categoria no mês.
- Barras de receitas × despesas dos últimos 6 a 12 meses.
- Linha do saldo ao longo do mês.
- Comparação com o mês anterior ("Você gastou 18% a mais em Delivery").
- Ranking das maiores despesas.
- Taxa de economia do mês (`(receitas − despesas) / receitas`).

### 6.9 Configurações
- Renda mensal prevista, meta de economia, dia de início do ciclo, início da semana, reserva de segurança.
- Gerenciar contas, cartões e categorias (criar, editar, arquivar, reordenar, cor e ícone).
- Tema claro / escuro / automático.
- Bloqueio com PIN de 4 a 6 dígitos (guardar só o hash com `crypto.subtle` SHA-256 + salt). Avisar que é uma proteção simples, não criptografia dos dados.
- **Backup** (ver seção 7).
- Apagar todos os dados (com dupla confirmação).

### 6.10 Primeiro uso (onboarding)
Um assistente de 4 passos: renda mensal → contas fixas principais → meta de economia → saldo atual das contas. No final, já mostrar o "Posso gastar hoje".

## 7. Segurança dos dados e backup (muito importante no iPhone)

- Chamar `navigator.storage.persist()` na primeira abertura e mostrar o status em Configurações.
- **Exportar backup em JSON** (todas as tabelas + versão do schema) e **importar** (com validação e prévia: "Isso vai substituir X lançamentos. Confirmar?").
- No iPhone, exportar com `navigator.share({ files: [...] })` quando disponível (assim posso salvar no app Arquivos/iCloud Drive). Se não houver suporte, baixar o arquivo via link.
- **Exportar CSV** das transações (separador `;`, decimal com vírgula, UTF-8 com BOM, para abrir certinho no Excel ou no Numbers).
- **Lembrete de backup:** se o último backup tiver mais de 7 dias, mostrar um aviso discreto no topo do Início.
- Avisar claramente: "Seus dados ficam só neste iPhone. Se apagar o app da Tela de Início ou limpar os dados do Safari, eles somem. Faça backups."
- Importante: os dados do app instalado na Tela de Início **são separados** dos dados do mesmo site aberto no Safari. Explique isso no onboarding e oriente a usar sempre pelo ícone.

## 8. Requisitos específicos de iPhone / iOS

- `manifest.webmanifest` com `display: "standalone"`, `name`, `short_name`, `lang: "pt-BR"`, `start_url` e `scope` corretos para o subcaminho do GitHub Pages, `theme_color`, `background_color` e ícones 192 e 512 (incluindo um `maskable`).
- No `<head>`: `apple-touch-icon` 180×180, `apple-mobile-web-app-capable`, `apple-mobile-web-app-status-bar-style`, `apple-mobile-web-app-title`, `viewport` com `viewport-fit=cover`.
- Respeitar **safe areas** (`env(safe-area-inset-*)`) no topo (notch/Dynamic Island) e embaixo (barra de gestos), principalmente na barra de navegação inferior e no botão "+".
- Navegação por **tab bar inferior** (Início, Extrato, +, Relatórios, Mais), no padrão de apps iOS.
- Alvos de toque de no mínimo 44×44 px; inputs com `font-size` de 16 px ou mais (para o Safari não dar zoom).
- Evitar `alert()`, `confirm()` e `prompt()`; usar modais/sheets próprios, no estilo "bottom sheet" do iOS.
- Feedback tátil não existe na web do iOS; use animações curtas no lugar (respeitando `prefers-reduced-motion`).
- Suporte a modo escuro automático (`prefers-color-scheme`).
- Fonte do sistema (`-apple-system, system-ui`) para parecer nativo.
- Tela de instruções "Como instalar no iPhone" exibida quando o app for aberto no Safari fora do modo standalone (detectar com `navigator.standalone` / `matchMedia('(display-mode: standalone)')`): Compartilhar → Adicionar à Tela de Início.
- **Não** implemente notificações push: no iOS elas exigem um servidor para enviar, o que foge do custo zero. Use alertas dentro do app (contas vencendo, orçamento estourado, lembrete de backup). Opcional: `navigator.setAppBadge()` com o número de contas vencidas, se suportado.
- Gerar os ícones (pode ser um SVG simples convertido em PNG por script). Peça minha opinião sobre cor e símbolo.

## 9. Qualidade

- TypeScript `strict`, sem `any`.
- Testes Vitest para todo o `src/lib/orcamento.ts` e para as funções de data, parcelamento, recorrência e fatura de cartão.
- Componentes pequenos, pastas organizadas (`src/lib`, `src/db`, `src/components`, `src/pages`, `src/hooks`).
- Acessibilidade: labels em todos os campos, contraste AA, navegação por VoiceOver nos fluxos principais.
- Performance: abrir em menos de 1 s depois do primeiro carregamento; listas grandes virtualizadas se passarem de ~500 itens.
- Nenhuma dependência que envie dados para fora (sem analytics, sem fontes ou CDNs externas em produção).

## 10. Publicação gratuita e instalação

1. Criar um repositório no GitHub.
2. Configurar o `base` do Vite para o subcaminho do repositório.
3. Criar um workflow de **GitHub Actions** que roda testes, faz o build e publica no **GitHub Pages** a cada push na `main`.
   - Observação: no plano gratuito o GitHub Pages exige repositório **público**. O código fica visível, mas **meus dados não**, porque ficam só no iPhone. Se eu preferir repositório privado, mostre a alternativa com **Cloudflare Pages** ou **Netlify** (também gratuitos).
4. Me dar o passo a passo para abrir o link no **Safari** do iPhone → Compartilhar → **Adicionar à Tela de Início**.
5. Explicar como publicar atualizações e como o app avisa que há uma versão nova.

## 11. Ordem de trabalho (faça uma fase por vez e espere meu OK)

1. **Fase 0. Plano:** confirme a stack, mostre a estrutura de pastas e tire minhas dúvidas sobre o ciclo (mês calendário ou dia do pagamento) e a meta de economia.
2. **Fase 1. Base:** projeto Vite + TS + Tailwind + PWA + Dexie, schema, categorias padrão, tab bar, tema claro/escuro.
3. **Fase 2. Motor de orçamento:** `orcamento.ts` com testes passando.
4. **Fase 3. Lançamento rápido + Extrato:** CRUD completo de transações.
5. **Fase 4. Dashboard "Posso gastar":** hoje / semana / mês com semáforo.
6. **Fase 5. Recorrências, contas fixas, cartões e parcelamentos.**
7. **Fase 6. Orçamento por categoria + Metas.**
8. **Fase 7. Relatórios e gráficos.**
9. **Fase 8. Backup (JSON/CSV), PIN, onboarding e tela "Como instalar".**
10. **Fase 9. Deploy no GitHub Pages** e checklist de teste no iPhone.

Ao final de cada fase: rode os testes e o build, diga o que foi feito, o que testar e quais comandos rodar.

## 12. Critérios de aceite

- [ ] Instalado na Tela de Início, abre em tela cheia, sem barra do Safari, e respeita o notch.
- [ ] Funciona em **modo avião** depois da primeira abertura.
- [ ] Lanço uma despesa em até 3 toques e o "Posso gastar hoje" atualiza na hora.
- [ ] Os valores de hoje, semana e mês batem com os testes do motor de orçamento.
- [ ] Gastar menos hoje aumenta o limite de amanhã; gastar mais diminui.
- [ ] Recorrências geram os lançamentos do mês automaticamente.
- [ ] Parcelamento em 10x aparece corretamente nos 10 meses.
- [ ] A fatura do cartão respeita os dias de fechamento e vencimento.
- [ ] Exporto um backup, apago tudo, importo e todos os dados voltam.
- [ ] O CSV abre corretamente no Excel/Numbers com acentos e valores em R$.
- [ ] Nenhuma requisição de rede com dados meus (conferir na aba Network).
- [ ] Custo total: R$ 0,00.

## 13. Ideias para depois (não implementar agora, só deixar a arquitetura preparada)

- Importar extrato OFX/CSV do banco.
- Sincronizar entre dois aparelhos via arquivo no iCloud Drive (manual).
- Desafio das 52 semanas, calculadora de juros e simulador de quitação de dívidas.
- Atalho do app Atalhos (Shortcuts) do iOS que abre direto a tela de lançamento via URL (`#/novo`).
- Divisão de despesas com outra pessoa.
