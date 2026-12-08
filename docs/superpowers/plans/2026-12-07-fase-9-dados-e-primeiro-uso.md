# Fase 9 — Backup, PIN, primeiro uso, "Como instalar" e Ajustes Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Os dados do usuário ficam seguros e o app fica pronto para o primeiro uso: backup JSON (exportar/importar com prévia), planilha CSV, lembrete de backup, bloqueio com PIN, assistente de primeiro uso em 4 passos, tela "Como instalar no iPhone" e os ajustes que faltavam (renda, reserva de segurança, início da semana, contas, categorias, feriados locais, apagar tudo).

**Architecture:** Formato, validação e CSV do backup são puros em `src/lib/backup.ts`; leitura/gravação atômica no Dexie em `src/db/backup.ts`. PIN em `src/lib/pin.ts` (Web Crypto) com o bloqueio na raiz do app. Assistente e "Como instalar" são rotas de tela cheia, decididas na raiz por funções puras (`src/lib/instalacao.ts`). Os ajustes viram telas em Mais. Renda prevista e reserva de segurança ganham histórico (como a meta de economia) para mudar um valor não refazer ciclos passados.

**Tech Stack:** React 19, Dexie 4, Web Crypto (`crypto.subtle`), Web Share API, Tailwind 4 (Sálvia), Vitest + fake-indexeddb.

**Spec:** PROMPT.md §6.9 (Configurações), §6.10 (primeiro uso), §7 (backup), §8 (iOS: "Como instalar", sem alert/confirm/prompt), §12 ("exporto, apago tudo, importo e tudo volta"; "CSV abre no Excel/Numbers"); docs/decisoes.md (sem cartão; ciclo do 5º dia útil; feriados locais em Configurações; meta de economia).

## Global Constraints

- Nenhum dado sai do celular: backup e CSV só por arquivo (compartilhar ou baixar); nenhuma rede nova (o teste `rede.test.ts` continua valendo).
- Backup JSON = todas as tabelas do usuário + versão do banco; **sem** `indicadores` (dados públicos) e **sem** o PIN (trava do aparelho).
- Importar: valida tudo antes de gravar, mostra a prévia ("Isso vai substituir 123 lançamentos…") e grava numa transação só (tudo ou nada).
- CSV: separador `;`, decimal com vírgula, UTF-8 com BOM, quebra de linha CRLF; texto que começa com `= + - @` ganha `'` na frente (sem fórmula no Excel).
- PIN de 4 a 6 dígitos; guarda só SHA-256(salt + PIN) e o salt; aviso: "proteção simples, não criptografa os dados".
- "Apagar todos os dados" com dupla confirmação; sem alert/confirm/prompt.
- Lembrete de backup discreto no topo do Início quando o último backup tem mais de 7 dias.
- Centavos inteiros; datas `AAAA-MM-DD`; pt-BR; visual Sálvia.

## Review Focus

1. Backup adulterado ou de outro app (JSON inválido, versão futura, tabela faltando, id repetido, valor quebrado, data inválida): recusa com frase clara e não toca nos dados atuais.
2. Importar substitui tudo de forma atômica: se falhar no meio, os dados de antes continuam; ids preservados (meta de reserva, recorrências e parcelas continuam ligadas).
3. PIN: erros seguidos dão espera crescente que sobrevive a recarregar a página; "Esqueci o PIN" só oferece apagar tudo; trocar/desligar pede o PIN atual.
4. Mudar renda prevista ou reserva de segurança não muda o estouro de ciclos passados.
5. Primeiro uso: pular funciona; concluir grava tudo junto; o Início mostra o "Posso gastar hoje" com a renda informada; no Safari do iPhone fora do app instalado aparece "Como instalar" antes do assistente.

---

### Task 1: Backup puro — formato, validação, prévia e CSV
**Files:** `src/lib/backup.ts`, `src/lib/backup.test.ts`
- `VERSAO_BACKUP = 1`. `Backup { app: 'financy'; versaoBackup: 1; versaoBanco: number; exportadoEm: string (ISO); tabelas: { contas, categorias, transacoes, recorrencias, metas, feriados, config: ConfigBackup[] } }`; `ConfigBackup = Omit<Config, 'pinAtivo' | 'pinHash' | 'pinSalt' | 'pinDigitos'>`.
- `montarBackup(tabelas, versaoBanco, agora): Backup` (tira o PIN da config).
- `lerBackup(json: unknown, versaoBancoAtual): { ok: true; backup; resumo: ResumoBackup } | { ok: false; erro: string }` — confere `app`, versão (≤ atual), cada tabela como lista, cada registro com os campos obrigatórios e tipos (id inteiro > 0 e único; centavos inteiros seguros; datas `AAAA-MM-DD` válidas; enums de tipo/forma/frequência), exatamente uma config com id 1.
- `ResumoBackup { exportadoEm; lancamentos; contas; categorias; contasFixas; metas; feriados; primeiraData?; ultimaData? }`; `textoPrevia(atual: ResumoBackup-like counts, novo): string` → "Isso vai substituir 12 lançamentos, 2 contas e 1 meta pelos 340 lançamentos do backup de 07/12/2026."
- `nomeArquivo(prefixo, agora, ext)` → `financy-backup-2026-12-07.json`, `financy-lancamentos-2026-12-07.csv`.
- `gerarCSV(transacoes, contas, categorias): string` — colunas `Data;Tipo;Descrição;Categoria;Conta;Valor;Situação;Vencimento;Forma de pagamento;Tags`; data dd/mm/aaaa; valor `-1234,56` para despesa, `1234,56` para receita, transferência com "Conta A → Conta B"; aspas quando há `;`, `"` ou quebra; proteção contra fórmula; BOM + CRLF; ordem por data.
- Testes: ida e volta `montarBackup` → `JSON.parse(JSON.stringify)` → `lerBackup` igual; PIN fora; cada caso do Review Focus 1; prévia no singular/plural; CSV com acentos, `;` na descrição, aspas, fórmula, transferência, pendente, BOM e CRLF.

### Task 2: Backup no banco — exportar, importar, apagar tudo
**Files:** `src/db/backup.ts`, `src/db/backup.test.ts`, `src/db/db.ts` (exportar `VERSAO_BANCO` e `semear`)
- `exportarBackup(db, agora): Promise<Backup>`; `marcarBackupFeito(db, agora)` grava `ultimoBackupEm`.
- `importarBackup(db, backup): Promise<void>` — uma transação `rw` nas 7 tabelas: limpa e `bulkAdd` com os ids do arquivo; a config do arquivo entra mantendo o PIN do aparelho, `onboardingConcluido: true` e `ultimoBackupEm` = data do arquivo.
- `apagarTudo(db): Promise<void>` — limpa todas as tabelas (indicadores também) e semeia de novo (categorias, conta e config padrão, como num banco novo).
- `contarDados(db): Promise<ResumoBackup>` para a prévia.
- Testes: **exporto, apago tudo, importo e tudo volta** (todas as tabelas iguais, PIN do aparelho mantido); importar com id repetido que passou da validação (forçado) desfaz tudo; apagar tudo volta ao estado de banco novo.

### Task 3: Histórico de renda prevista e reserva de segurança
**Files:** `src/db/tipos.ts`, `src/lib/orcamento.ts` (+ teste), `src/db/orcamentoAtual.ts` (+ teste), `src/db/ajustes.ts`, `src/db/ajustes.test.ts`
- `VigenciaCentavos { desde: DataISO; centavos: Centavos }`; `Config.rendaPrevistaHistorico?`, `Config.reservaSegurancaHistorico?`.
- `centavosDoCiclo(historico, atual, ciclo): Centavos` — mesma regra de `metaEconomiaDoCiclo` (vale a última vigência com `desde ≤ ciclo.fim`; antes da primeira, 0; sem histórico, o atual).
- `carregarOrcamento` usa `centavosDoCiclo` para renda prevista e reserva de segurança em cada ciclo.
- `src/db/ajustes.ts`: `definirRendaPrevista(db, centavos, agora)`, `definirReservaSeguranca(db, centavos, agora)` (mesma mecânica de `definirMetaEconomia`, devolvem o estado anterior), `restaurarAjustes(db, anterior)`, `definirInicioSemana(db, dia)`.
- Testes: mudar a renda prevista hoje não muda o estouro do ciclo passado (integração em `orcamentoAtual.test.ts`); idem reserva de segurança.

### Task 4: PIN e bloqueio
**Files:** `src/lib/pin.ts`, `src/lib/pin.test.ts`, `src/db/pin.ts`, `src/db/pin.test.ts`, `src/components/pin/TecladoPin.tsx`, `src/components/pin/Bloqueio.tsx`, `src/App.tsx`, `src/db/tipos.ts` (`pinDigitos?`)
- `pinValido(pin)` (4–6 dígitos); `gerarSalt()` (16 bytes, hex); `hashDoPin(pin, salt): Promise<string>` (SHA-256 hex de `salt:pin`); `conferirPin(pin, config)`.
- Tentativas: `esperaMs(erros)` — 0 até 4 erros; depois 30 s, 1 min, 2 min… até 15 min; guardadas em `localStorage` (`financy-pin-tentativas`: `{ erros, bloqueadoAte }`) para sobreviver a recarregar.
- `precisaBloquear(escondidoDesde, agora)`: volta a pedir o PIN depois de 1 minuto com o app em segundo plano.
- `definirPin(db, pin)`, `removerPin(db)`.
- `Bloqueio` na raiz: com `pinAtivo`, cobre tudo até acertar; teclado numérico próprio (botões ≥ 64 px, aceita teclado físico), pontos do tamanho do PIN (envia sozinho ao completar), "Esqueci o PIN" → explica e oferece apagar tudo (dupla confirmação).
- Testes: hash determinístico com o mesmo salt e diferente com outro; PIN inválido; espera crescente; `precisaBloquear`.

### Task 5: Ajustes em Mais
**Files:** `src/pages/Mais.tsx`; `src/pages/ajustes/RendaOrcamento.tsx`, `Contas.tsx`, `Categorias.tsx`, `EditarCategoria.tsx`, `Feriados.tsx`, `Pin.tsx`, `Backup.tsx`; `src/db/contas.ts` (+ teste), `src/db/categorias.ts` (+ teste), `src/db/feriados.ts` (+ teste); `src/lib/contas.ts` (+ teste)
- Mais em grupos: (Planejamento) Contas fixas, Orçamento, Metas, Investir; (Ajustes) Renda e orçamento, Contas, Categorias, Feriados locais; (Segurança e dados) Bloqueio com PIN, Backup e dados; Aparência; "Como instalar no iPhone".
- Renda e orçamento: renda mensal prevista, reserva de segurança (com explicação), início da semana; salvar com aviso + Desfazer.
- Contas: lista com saldo atual; nova/editar (nome, tipo, "saldo atual hoje" → `saldoInicialParaSaldo(conta, ts, desejado)`); arquivar (nunca a última ativa) e reativar; mover para cima/baixo.
- Categorias: Despesas/Receitas; nova/editar (nome, ícone de `CHAVES_ICONE`, essencial, salário); arquivar/reativar; mover para cima/baixo. Nome repetido no mesmo tipo é recusado.
- Feriados locais: lista; novo (nome + data, "repete todo ano" → `mesDia`); excluir com Desfazer.
- Bloqueio com PIN: ligar (digitar 2×), trocar e desligar (pedem o atual); aviso de proteção simples.
- Backup e dados: aviso "Seus dados ficam só neste iPhone…"; último backup; armazenamento persistente (ativado / não garantido, com explicação); Exportar backup (Web Share com arquivo, senão download) → marca o backup; Exportar planilha (CSV); Importar (arquivo → prévia em sheet → confirmar); Apagar todos os dados (dupla confirmação).
- Testes (db/lib): saldo para saldo desejado com transferências e pendentes; arquivar a última conta ativa recusado; reordenar; categoria com nome repetido recusada; feriado anual vs de um ano.

### Task 6: Lembrete de backup, primeiro uso e "Como instalar"
**Files:** `src/lib/instalacao.ts` (+ teste), `src/lib/lembretes.ts` (+ teste), `src/db/boasVindas.ts` (+ teste), `src/pages/BoasVindas.tsx`, `src/pages/ComoInstalar.tsx`, `src/components/inicio/LembreteBackup.tsx`, `src/pages/Inicio.tsx`, `src/App.tsx`
- `ehIOS(ua, toques)`, `estaInstalado(standalone, displayModeStandalone)`, `telaInicial({ ios, instalado, dispensouInstalar, onboardingConcluido }): 'instalar' | 'boasVindas' | undefined`.
- `precisaLembrarBackup(ultimoBackupEm, primeiroLancamentoEm, agora)`: com lançamentos e último backup (ou o primeiro lançamento, se nunca houve backup) há mais de 7 dias.
- `concluirBoasVindas(db, dados, agora)` numa transação: renda prevista (com histórico), contas fixas (recorrências mensais), meta de economia, saldos das contas (conta principal + novas), `onboardingConcluido: true`. `pularBoasVindas(db)`.
- Assistente (tela cheia): boas-vindas (dados só no aparelho; usar sempre pelo ícone; backups) → 1 renda → 2 contas fixas (atalhos Aluguel, Condomínio, Luz, Água, Internet, Celular, Escola, Plano de saúde + nome livre; valor e dia) → 3 meta de economia (valor ou %, ou agora não) → 4 saldo das contas → Início. "Pular" em todos os passos.
- Como instalar: passos com ícones (Compartilhar → Adicionar à Tela de Início → Adicionar), dados do Safari × app instalado, "Continuar no Safari" (vale para a sessão). Também em Mais.
- Testes: detecção iPhone/iPad (inclusive iPad que se diz Mac), instalado; ordem instalar → boas-vindas; lembrete com 6/8 dias e sem lançamentos; concluir grava tudo e pular só marca.

### Task 7: Verificação
- `npx vitest run`, `npx tsc -b`, `npm run build` (sem aviso de 500 kB).
- E2E `fase9.mjs` (claro e escuro): assistente completo → Início com o "Posso gastar"; ajustes de renda/contas/categorias/feriados; PIN (ligar, recarregar, errar, acertar, espera após 5 erros); backup: exportar (share simulado capturando o arquivo) → CSV conferido (BOM, `;`, vírgula, acentos) → apagar tudo (2 confirmações) → assistente volta → pular → importar o arquivo → prévia → tudo volta; backup inválido recusado; lembrete após 8 dias; "Como instalar" com user agent de iPhone Safari; 0 requisições externas; 0 erros no console.
- Regressão: fase1, 3, 3-escuro, 4–8 (claro/escuro), com o passo "Pular" do assistente onde a tela abrir nele.
