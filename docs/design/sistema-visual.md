# Sistema visual do Financy — "Sálvia"

Escolhido em 04/12/2026 entre três direções (Grafite, **Sálvia**, Índigo).
Comparação visual: [canvas "Financy — opções visuais"](https://claude.ai/artifact/M5vZXUwX5tJTLxubhoDEbK).
Briefing: minimalista, moderno e limpo, no padrão do iPhone; sensação de **calma e controle**; evitar a "cara de IA"
(cartões com borda em tudo, emojis, botão flutuante saltado, paleta padrão).

## 1. Princípios

1. **Um número, uma decisão.** O Início responde uma pergunta, "quanto posso gastar hoje?", com um número grande e
   sozinho. Todo o resto é menor e vem depois.
2. **Silêncio visual.** A estrutura vem de espaço em branco e divisórias finas, não de caixas, bordas e sombras. A cor
   só aparece quando significa algo: uma ação ou um estado.
3. **Nativo antes de novo.** O app se comporta como o iPhone: título grande, listas agrupadas, painéis que sobem de
   baixo, deslizar para ações, chaves liga/desliga. Não há nada para aprender.

## 2. Cor

### Neutros e marca

| Token | Claro | Escuro | Uso |
|---|---|---|---|
| `fundo` | `#F4F4EF` | `#0E100F` | Fundo das telas; `theme-color` |
| `superficie` | `#FFFFFF` | `#1A1D1B` | Grupos de lista, painéis |
| `preenchimento` | `#ECEDE7` | `#262A27` | Poço dos ícones, busca, chips, trilhos (segmentado, progresso, chave desligada) |
| `segmento` | `#FFFFFF` | `#3A403B` | Opção escolhida no controle segmentado |
| `separador` | `#E4E5DF` | `#2E332F` | Divisórias de 1 px entre linhas |
| `texto` | `#1F2420` | `#F2F4F1` | Texto principal |
| `texto-suave` | `#676D68` | `#929A94` | Texto de apoio |
| `marca` | `#4A6B57` | `#8FB89D` | Ação principal, aba ativa, seleção, chave ligada |
| `sobre-marca` | `#FFFFFF` | `#0E100F` | Texto e ícone sobre `marca` |
| `marca-inversa` | `#8FB89D` | `#4A6B57` | Ação dentro do aviso (fundo invertido) |
| `vidro` | `rgb(255 255 255 / 0.78)` | `rgb(26 29 27 / 0.78)` | Barra de abas e cabeçalhos fixos, com desfoque de 24 px |

### Estados

Os indicadores (ponto, barra) usam a cor viva; o texto usa a versão escura, que passa no contraste.

| Estado | Indicador claro / escuro | Texto claro / escuro | Onde |
|---|---|---|---|
| `sucesso` | `#34C759` / `#30D158` | `#1F7A35` / `#30D158` | "No ritmo", receitas |
| `atencao` | `#FFCC00` / `#FFD60A` | `#8A5A00` / `#FFD60A` | "Mais devagar" |
| `aviso` | `#FF9500` / `#FF9F0A` | `#B24A00` / `#FF9F0A` | "No limite", "Pendente" |
| `perigo` | `#FF3B30` / `#FF453A` | `#C5221F` / `#FF6961` | "Passou do limite", excluir, erros |

Semáforo do dia: verde **No ritmo**, amarelo **Mais devagar**, laranja **No limite**, vermelho **Passou do limite**.
Sempre um ponto de 8 px seguido da palavra na cor de texto do estado; nunca uma área grande pintada.

### Contraste (WCAG 2.2 AA: 4,5:1 para texto)

| Par | Claro | Escuro |
|---|---|---|
| `texto` sobre `superficie` / `fundo` | 15,8 / 14,3 | 15,2 / 16,9 |
| `texto-suave` sobre `superficie` / `fundo` | 5,3 / 4,8 | 5,9 / 6,6 |
| `marca` (como texto) sobre `superficie` / `fundo` | 5,9 / 5,4 | 7,7 / 8,6 |
| `sobre-marca` sobre `marca` (botão) | 5,9 | 8,6 |
| `marca-inversa` sobre o aviso | 7,2 | 5,3 |
| `sucesso-texto` / `aviso-texto` / `perigo-texto` sobre `superficie` | 5,4 / 5,4 / 5,8 | 8,0 / 8,1 / 6,0 |

### Regras de uso

- `marca` só em: botão principal, aba ativa, chip ativo, categoria escolhida, chave ligada, links de texto
  ("Cancelar", "Salvar"). Nunca como fundo de seção ou de cartão.
- Valores de despesa em `texto`; receitas em `sucesso-texto` com "+". Transferências em `texto-suave`.
- Cores de estado não se distinguem só pelo tom: sempre há palavra ou forma junto.

### Gráficos (Relatórios)

| Token | Claro | Escuro | Uso |
|---|---|---|---|
| `serie-entradas` | `#3D8B5E` | `#5BB07F` | Entradas no gráfico de entradas × saídas |
| `serie-saidas` | `#5B6BC4` | `#8A97E6` | Saídas no mesmo gráfico |

Validadas com o `validate_palette.js` da skill de visualização (claro sobre `#FFFFFF`, escuro sobre `#1A1D1B`): todas as
checagens passam; separação para daltonismo ΔE 18,2 / 15,5 (alvo ≥ 8). Verde × terracota foi descartado (ΔE 5,5).

- Série única (categorias, saldo) usa `marca`. Cores de estado nunca viram série.
- Barras com até 24 px, ponta de 4 px arredondada e base reta, 2 px entre barras vizinhas; linha de 2 px; ponto de
  8 px com anel de 2 px da `superficie`; grade de 1 px sólida em `separador`.
- Texto nunca na cor da série: o quadradinho ao lado do valor é que identifica a série.
- O valor lido fica fixo no topo do cartão (o dedo cobriria um balão) e todo gráfico tem "Ver tabela".

## 3. Tipografia

Fonte do sistema (SF Pro no iPhone): `-apple-system, BlinkMacSystemFont, system-ui, sans-serif`. Nenhuma fonte baixada:
custo zero, funciona offline e não faz requisição externa. Números de dinheiro sempre com `tabular-nums`.

| Estilo | Tamanho / linha | Peso | Uso | Classe |
|---|---|---|---|---|
| Destaque | 64 / 68 px, −0,03 em | 600 | "Você pode gastar hoje" e o valor no lançamento | `text-destaque` |
| Título grande | 34 / 41 px, +0,01 em | 700 | Título das abas | `text-titulo-grande` |
| Título | 20 / 25 px | 600 | Títulos de seção e de painéis | `text-titulo` |
| Corpo | 17 / 22 px | 400, 600 | Linhas de lista, campos, botões | `text-corpo` |
| Subtítulo | 15 / 20 px | 500, 600 | Cabeçalho de dia, chips, estado | `text-subtitulo` |
| Nota | 13 / 18 px | 400 | Segunda linha, rótulos de resumo | `text-nota` |
| Legenda | 12 / 16 px | 400, 600 | Nomes das categorias na grade | `text-legenda` |
| Mini | 10 / 12 px | 600 | Rótulos da barra de abas (sempre com ícone) | `text-mini` |

Pesos usados: 400, 500, 600 e 700. Campos de digitação têm no mínimo 16 px (o Safari não dá zoom).
O "R$" do destaque vem menor (30 px) e em `texto-suave` no formulário.

## 4. Espaço, cantos e grade

- **Base de 4 px.** Escala: 4, 8, 12, 16, 20, 24, 28, 32, 48, 64.
- **Margens:** 20 px nas laterais das telas; 16 px de recuo dentro das linhas de lista.
- **Grade:** uma coluna, no máximo 512 px, centralizada (o app é de iPhone; no computador fica no meio).
  Grade de 12 colunas, tablet e desktop: não se aplica.
- **Áreas seguras:** `env(safe-area-inset-*)` nos quatro lados; a barra de abas fica acima do indicador de início.
- **Cantos:** grupo de lista 16; poço de ícone 9; busca 12; segmentado 10 (opção 8); painel 28 no topo;
  botões, chips e barra de abas em cápsula.
- **Alvos de toque:** no mínimo 44 × 44 px.
- **Elevação:** conteúdo não tem sombra. Só a barra de abas, o botão "+" e o aviso flutuam
  (sombra difusa `0 8px 24px` a 8–12%). Painéis usam o fundo escurecido, não sombra.

## 5. Ícones

[Lucide](https://lucide.dev) (licença ISC, gratuita), embutido no app: só os ícones usados entram no pacote.
Traço 1,75; tamanhos 18 px (linhas), 22–24 px (abas, categorias), 26 px ("+"). Sempre de uma cor (`currentColor`).
**Nunca emoji.**

| Categoria | Chave | Ícone Lucide |
|---|---|---|
| Moradia | `casa` | `House` |
| Alimentação/Mercado | `carrinho` | `ShoppingCart` |
| Restaurantes/Delivery | `talheres` | `Utensils` |
| Transporte | `onibus` | `Bus` |
| Saúde | `remedio` | `Pill` |
| Educação | `livro` | `BookOpen` |
| Lazer | `controle` | `Gamepad2` |
| Assinaturas | `tv` | `Tv` |
| Compras | `sacola` | `ShoppingBag` |
| Contas da casa | `lampada` | `Lightbulb` |
| Pets | `pata` | `PawPrint` |
| Presentes | `presente` | `Gift` |
| Impostos/Taxas | `recibo` | `Receipt` |
| Outros (despesa) | `caixa` | `Package` |
| Salário | `maleta` | `BriefcaseBusiness` |
| Freela/Extra | `notebook` | `Laptop` |
| Rendimentos | `grafico` | `TrendingUp` |
| Reembolso | `devolver` | `Undo2` |
| Outros (receita) | `moedas` | `Coins` |

Chave desconhecida mostra `CircleDashed`. Transferência usa `ArrowLeftRight`.

## 6. Componentes

Estados comuns: **pressionado** (fundo `preenchimento` ou opacidade 0,6), **desabilitado** (opacidade 0,4),
**foco visível** (anel de 2 px em `marca`, afastado 2 px). Sem telas de esqueleto: os dados são locais e chegam em
milissegundos.

| Componente | Anatomia e medidas | Acessibilidade |
|---|---|---|
| **Barra de abas** | Cápsula flutuante de `vidro`, 62 px de altura, 4 abas (ícone 24 + rótulo `mini`); aba ativa com fundo `preenchimento` e cor `marca`. Fica 16 px acima da área segura. | `nav` com rótulo; link ativo com `aria-current="page"` |
| **Botão "+"** | Círculo de 62 px em `marca`, ao lado da barra; ícone `sobre-marca`. Foca um campo invisível no toque para abrir o teclado. | `aria-label="Novo lançamento"` |
| **Título de tela** | `titulo-grande`, 20 px de margem; abaixo, conteúdo a 14–28 px. | Um `h1` por tela |
| **Barra de navegação** | "Cancelar" · título (`corpo` 600) · "Salvar" (`marca`, 600); fundo `vidro` fixo no topo. | Botões de texto com alvo de 44 px |
| **Lista agrupada** | Fundo `superficie`, canto 16; linhas de 60 px (48 px nas de formulário); divisória `separador` começando depois do ícone. | Cada linha é um botão ou rótulo real |
| **Linha de lançamento** | Poço de 32 px (canto 9) com ícone 18; título `corpo`; segunda linha `nota` (categoria · conta · parcela · **Pendente** em `aviso-texto`); valor à direita. Deslizar à esquerda revela Editar (cinza) e Excluir (`perigo`), 72 px cada. | Rótulo com título, valor, tipo e "pendente"; o toque abre as mesmas ações |
| **Busca** | 40 px, fundo `preenchimento`, canto 12, lupa 18 em `texto-suave`, sem borda. | Rótulo oculto "Buscar lançamentos" |
| **Chip** | Cápsula de 34 px, `subtitulo` 500, seta 14. Normal: `preenchimento`/`texto`. Ativo: `marca`/`sobre-marca`. | Botão com rótulo completo ("Filtros, 1 ativo") |
| **Segmentado** | Trilho `preenchimento` canto 10 e 2 px de folga; opção escolhida em `segmento` com sombra mínima. | Grupo de rádios |
| **Chave** | 51 × 31 px; desligada `preenchimento`, ligada `marca`; botão branco de 27 px com sombra. | `input type=checkbox` com `role="switch"` e rótulo |
| **Campo de valor** | "R$" 30 px em `texto-suave` + número em `destaque`, centralizados; digita da direita para a esquerda. | Rótulo oculto "Valor" |
| **Seletor de categoria** | Grade de 4 colunas; círculo de 56 px (`superficie`; escolhida em `marca`) com ícone 24 e nome em `legenda` embaixo. Mostra as 7 mais usadas + "Mais". | Botões com `aria-pressed` |
| **Botões** | Principal: cápsula de 54 px em `marca`. Secundário: cápsula `preenchimento`. Texto: `marca`, sem fundo. Destrutivo: texto `perigo-texto`; na confirmação, cápsula `perigo` a 12% com texto `perigo-texto`. | `button` real, nunca `div` |
| **Painel (folha)** | Sobe de baixo; canto 28; puxador de 36 × 5; título `titulo`; ações como lista agrupada. | `<dialog>` modal: prende o foco, fecha com Esc |
| **Aviso** | Cápsula de canto 16 em `texto` com texto `fundo`, acima da barra de abas, some em 2–4 s; ação ("Desfazer") em `marca-inversa`. | Região `role="status"` |
| **Ritmo do dia** | Ponto de 8 px + palavra na cor de texto do estado + detalhe em `texto-suave`. | O texto diz o estado; a cor só reforça |
| **Progresso** | Trilho de 4 px em `preenchimento`, preenchido em `marca`. | `role="img"` com o texto do gasto |
| **Vazio** | Uma frase em `texto-suave`, centralizada, 48 px acima e abaixo. Sem ilustração. | — |

Não se aplicam ao Financy: barra lateral, trilha de navegação, tabelas, players, avatares, controles deslizantes;
páginas de entrada, checkout, login e perfil.

## 7. Padrões

- **Início:** data em `subtitulo` suave → "Você pode gastar hoje" + destaque + ritmo + progresso → semana e ciclo num
  grupo de duas colunas → próximas contas → lançamentos de hoje.
- **Extrato:** título grande → busca → chips (período, filtros) → resumo (entradas, saídas, saldo) → dias com
  cabeçalho (rótulo + total) e lista agrupada por dia.
- **Lançamento:** barra de navegação → segmentado → valor → categorias → detalhes como lista agrupada (data, forma de
  pagamento, descrição, chaves) → "Mais opções" (conta, tags, observação) → botão principal.
- **Feedback:** sucesso e exclusão viram aviso com "Desfazer"; erro de formulário em `perigo-texto` logo abaixo do
  valor; confirmação destrutiva em painel, nunca `confirm()`.
- **Filtros:** chips abrem um painel com linhas no estilo Ajustes (rótulo à esquerda, valor e seta à direita).

## 8. Tokens

```json
{
  "cor": {
    "claro": {
      "fundo": "#F4F4EF", "superficie": "#FFFFFF", "preenchimento": "#ECEDE7", "segmento": "#FFFFFF",
      "separador": "#E4E5DF", "texto": "#1F2420", "texto-suave": "#676D68",
      "marca": "#4A6B57", "sobre-marca": "#FFFFFF", "marca-inversa": "#8FB89D", "vidro": "rgb(255 255 255 / 0.78)",
      "sucesso": "#34C759", "sucesso-texto": "#1F7A35", "atencao": "#FFCC00", "atencao-texto": "#8A5A00",
      "aviso": "#FF9500", "aviso-texto": "#B24A00", "perigo": "#FF3B30", "perigo-texto": "#C5221F"
    },
    "escuro": {
      "fundo": "#0E100F", "superficie": "#1A1D1B", "preenchimento": "#262A27", "segmento": "#3A403B",
      "separador": "#2E332F", "texto": "#F2F4F1", "texto-suave": "#929A94",
      "marca": "#8FB89D", "sobre-marca": "#0E100F", "marca-inversa": "#4A6B57", "vidro": "rgb(26 29 27 / 0.78)",
      "sucesso": "#30D158", "sucesso-texto": "#30D158", "atencao": "#FFD60A", "atencao-texto": "#FFD60A",
      "aviso": "#FF9F0A", "aviso-texto": "#FF9F0A", "perigo": "#FF453A", "perigo-texto": "#FF6961"
    }
  },
  "fonte": { "familia": "-apple-system, BlinkMacSystemFont, system-ui, sans-serif", "numeros": "tabular-nums" },
  "texto": {
    "destaque": [64, 68, 600], "titulo-grande": [34, 41, 700], "titulo": [20, 25, 600], "corpo": [17, 22, 400],
    "subtitulo": [15, 20, 500], "nota": [13, 18, 400], "legenda": [12, 16, 400], "mini": [10, 12, 600]
  },
  "espaco": [4, 8, 12, 16, 20, 24, 28, 32, 48, 64],
  "canto": { "grupo": 16, "poco": 9, "busca": 12, "segmentado": 10, "painel": 28, "capsula": 9999 },
  "alvoMinimo": 44,
  "icone": { "biblioteca": "lucide-react", "traco": 1.75, "tamanhos": [18, 24, 26] },
  "movimento": { "painel": "220ms ease-out", "aviso": "180ms ease-out", "deslizar": "200ms", "respeitaReduzirMovimento": true }
}
```

## 9. Faça e não faça

1. **Faça** listas agrupadas com divisórias. **Não** ponha cada item num cartão com borda.
2. **Faça** ícones de traço fino de uma cor. **Não** use emoji, nem ícones coloridos por categoria.
3. **Faça** o "+" como círculo ao lado da barra de abas. **Não** faça botão saltado para fora da barra.
4. **Faça** um único número grande por tela. **Não** dê o mesmo peso a três números.
5. **Faça** o estado com ponto e palavra. **Não** pinte o fundo inteiro de verde ou vermelho.
6. **Faça** sombra só no que flutua (barra, "+", aviso). **Não** ponha sombra em cartões e listas.
7. **Faça** `marca` só em ações e seleção. **Não** use a cor de marca como decoração.
8. **Faça** chaves liga/desliga para sim/não. **Não** use caixinhas de marcar.
9. **Faça** painéis que sobem de baixo para confirmar. **Não** use `alert()` ou `confirm()`.
10. **Faça** o vazio com uma frase simples. **Não** use ilustrações, gradientes ou mascotes.

## 10. Implementação

- Tokens como variáveis CSS em `src/index.css` (`:root` e `.dark`), expostas ao Tailwind por `@theme inline`
  (`bg-fundo`, `text-marca`, `text-texto-suave`, `bg-preenchimento`…). Tamanhos de texto como `--text-*`.
- Ícones com `lucide-react`; chaves das categorias em `src/db/icones.ts`, ícones em `src/components/IconeCategoria.tsx`.
  O banco guarda a chave (`Categoria.icone`); a versão 3 do banco troca os emojis antigos pelas chaves.
- `theme-color` (`index.html`) e `COR_FUNDO` (`src/lib/tema.ts`) iguais a `fundo`.
- Ícone do app: fundo `#4A6B57` com "R$" branco (`npm run icones`).
