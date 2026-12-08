# Publicar, instalar e atualizar o Financy

Tudo aqui é de graça. O app é um site estático: o GitHub guarda o código e serve os arquivos; seus dados
ficam só no iPhone (IndexedDB) e nunca passam por lá.

## 1. Publicar no GitHub Pages

No plano gratuito, o GitHub Pages exige repositório **público**. O código fica visível; seus dados, não.
Se preferir privado, veja a seção 2.

1. Em <https://github.com/new>: nome `financy`, **Public**, sem README, sem .gitignore e sem licença
   (o repositório precisa nascer vazio). **Create repository**.
2. **E-mail nos commits.** Em repositório público, o e-mail configurado no Git aparece em cada commit.
   Para esconder: GitHub → Settings → Emails → marque **Keep my email addresses private** e copie o
   endereço `…@users.noreply.github.com` que aparece ali. Na pasta do projeto:
   ```
   git config user.email "COLE-AQUI@users.noreply.github.com"
   ```
3. Na pasta do projeto (troque `SEU-USUARIO`):
   ```
   git add -A
   git commit -m "Financy: primeira versão"
   git remote add origin https://github.com/SEU-USUARIO/financy.git
   git push -u origin main
   ```
   Na primeira vez, o Git abre o navegador para você entrar no GitHub.
4. No repositório: **Settings → Pages → Build and deployment → Source: GitHub Actions**.
5. Em **Actions → Publicar**: se a primeira execução rodou antes do passo 4 e falhou, abra-a e toque em
   **Re-run all jobs**. Leva uns 2 minutos.
6. O app fica em `https://SEU-USUARIO.github.io/financy/`.

O workflow ([.github/workflows/deploy.yml](../.github/workflows/deploy.yml)) roda os testes, checa os tipos,
faz o build e só então publica. Se algo falhar, nada é publicado e o site continua na versão anterior
(o GitHub avisa por e-mail).

## 2. Alternativa: repositório privado

Use o **Cloudflare Pages** (grátis, com HTTPS):

1. Crie o repositório como **Private** e faça os passos 2 e 3 da seção 1.
2. Em <https://dash.cloudflare.com>: **Workers & Pages → Create → Pages → Connect to Git** e escolha o repositório.
3. Configuração do build: Framework preset **None**, Build command `npm run build`,
   Build output directory `dist`, variável de ambiente `NODE_VERSION` = `24`.
4. O app fica em `https://financy-….pages.dev`. Cada push na `main` publica de novo.
5. O deploy do GitHub Pages não funciona em repositório privado no plano grátis: no arquivo
   `.github/workflows/deploy.yml`, apague o job `deploy` e o passo `upload-pages-artifact`
   (os testes continuam rodando a cada push).

O **Netlify** também serve: Add new project → Import from Git → build `npm run build`, publicar `dist`.

O build usa caminhos relativos, então o mesmo código funciona nos três sem mudança.

## 3. Instalar no iPhone

1. Abra o link no **Safari**. Aparece a tela “Instale o Financy”.
2. Toque em **Compartilhar** (o quadrado com a seta para cima; se não estiver na barra do Safari, toque antes em **•••**).
3. Role a lista e toque em **Adicionar à Tela de Início**. Se aparecer **Abrir como App Web**, deixe ligado.
4. Toque em **Adicionar**.
5. Abra pelo ícone na Tela de Início e faça o assistente.

Use sempre pelo ícone: o app instalado guarda os dados separado do Safari. O que for digitado no Safari
não aparece no app instalado.

## 4. Atualizações

**Publicar uma versão nova:** depois de mudar o código,
```
git add -A
git commit -m "o que mudou"
git push
```
Em uns 2 minutos o GitHub testa e publica.

**Como o app avisa:** ao abrir, e ao voltar para ele depois de um tempo (no máximo de hora em hora, só com
internet), o app procura versão nova. Quando acha, mostra **Nova versão disponível**:

- **Atualizar** recarrega na hora com a versão nova.
- **Depois** continua na versão atual; a nova entra quando você fechar o app de vez e abrir de novo.

Atualizar não apaga nada: os dados ficam no aparelho e mudanças no formato do banco são migradas sozinhas.

## 5. Checklist de teste no iPhone

- [ ] Instalado, abre em tela cheia, sem a barra do Safari; o topo respeita o notch/Dynamic Island e a barra de abas fica acima da barra de gestos.
- [ ] **Modo avião:** feche o app de vez, ligue o modo avião e abra pelo ícone. Ele abre e deixa lançar uma despesa. O Investir mostra os últimos valores guardados.
- [ ] Lançar uma despesa em até 3 toques (**+**, valor, categoria, Salvar); “Você pode gastar hoje” muda na hora.
- [ ] Hoje, semana e ciclo fazem sentido com a renda e as contas fixas do assistente.
- [ ] Gastar menos que o limite hoje aumenta o de amanhã; gastar mais diminui.
- [ ] As contas fixas aparecem como pendentes no ciclo e dá para marcar como pagas.
- [ ] Uma compra parcelada em 10x aparece nos 10 ciclos.
- [ ] O ciclo começa no 5º dia útil (sábado conta); marcar o salário recebido antes antecipa o ciclo.
- [ ] **Backup:** Mais → Backup e dados → Exportar backup → salvar no app Arquivos (iCloud Drive). Apagar todos os dados. Importar o arquivo: tudo volta.
- [ ] A planilha CSV abre no Numbers com acentos e valores em R$.
- [ ] **PIN:** ligar, fechar o app de vez e abrir: pede o PIN. Ir para outro app por mais de 1 minuto e voltar: pede de novo.
- [ ] Com internet, o Investir mostra Selic, CDI, IPCA, dólar e bitcoin.
- [ ] Modo escuro: com Aparência em Automático, o app acompanha o iPhone.
- [ ] **Nenhum dado sai** (no computador): abra o link no Chrome ou Edge, F12 → Network. Só há pedidos ao próprio site, e às 3 APIs de cotação só na tela Investir.
- [ ] Custo total: R$ 0,00.
