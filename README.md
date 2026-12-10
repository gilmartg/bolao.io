# Bolão da Virada — Família Torquato's

Página única (HTML/CSS/JS) para cadastro de jogos do bolão, pagamento via PIX e painel administrativo com Firebase Realtime Database + Authentication.

## Estado atual da produção

- O GitHub Pages publica a branch **`master`** (modo "Deploy from a branch").
- A produção atual é a **`v1.4.0`**.
- O workflow por tag continua pronto em `.github/workflows/deploy.yml`; ele só passa a publicar quando o Pages for migrado para **GitHub Actions**.
- O snapshot anterior ao processo de versionamento está na tag **`producao-2026-12-05`**.
- Enquanto o Pages estiver na `master`, todo push na `master` vai ao ar.

## Estrutura

```
index.html                  Página pública + painel admin (base autoloto-4.6 + correções)
demo-firebase.js            Firebase falso do modo demo local (não copiado pelo workflow por tag)
QRCODE_Mercado Pago.jpg     QR Code PIX
database.rules.json         Regras do Firebase (propostas; precisam ser conferidas/publicadas)
firebase.json               Configuração do Firebase CLI
.github/workflows/deploy.yml Deploy do Pages somente por tag
CHANGELOG.md                Histórico de versões
```

## Testar localmente sem tocar na produção (modo demo)

```bash
python -m http.server 8080
# abra http://localhost:8080/index.html?demo=1
```

- Usa um Firebase falso em memória (`demo-firebase.js`) com participantes de exemplo; os dados ficam no `localStorage` do navegador.
- Login do admin no demo: qualquer e-mail e senha. Para reiniciar os dados: `?demo=reset`.
- As regras de segurança do Firebase **não** são simuladas no demo. Sem `?demo`, o app usa o Firebase de produção.
- Roteiro de teste sugerido: Caixa → configurar chave Pix e marcar centavos → Conciliar PIX; Conferir → sorteio `01 02 03 04 05 06` → prêmios por faixa → Publicar resultado; sair e consultar o código `MAR234`.

## Rodar localmente

```bash
python -m http.server 8080
# abra http://localhost:8080
```

O site usa o Firebase de produção. Para testar sem gravar dados reais, use um projeto Firebase separado ou o emulador.

## Testes

```bash
cd tests
npm install
npm run test:unit
npm run test:stress
npm run test:e2e
```

- `pure.mjs` carrega o bloco `PURE` do `index.html` para os testes em Node.
- `unit.mjs` cobre as funções puras de dinheiro e códigos.
- `stress.mjs` roda volume e propriedades: 10 mil cadastros na lista de códigos, rateios aleatórios (soma fechada em centavos), 5 mil cadastros em 500 lotes e 1.000 lotes conciliados.
- `e2e.js` e `exploratorio.js` sobem um servidor local e abrem `?demo=1` no Playwright; não tocam no Firebase real. O exploratório cobre 200 cadastros legados, duplicidade, XSS, CSV, concorrência e multi-bolão.
- Para simular um bolão maior: `$env:STRESS_N='996'; npm run test:e2e` (PowerShell) ou `STRESS_N=996 npm run test:e2e`.
- Para procurar instabilidade: `npx playwright test --repeat-each=3`.
- Se necessário, instale o navegador: `npx playwright install chromium`. Para usar o Chrome já instalado: `PW_CHANNEL=chrome npm run test:e2e` (no PowerShell, defina `$env:PW_CHANNEL='chrome'` antes).

## Firebase

Projeto: `bolao-2a310`.

- **Authentication:** e-mail/senha. O painel admin exige login **e** UID admin `rGJbVzuhLnYfuEgdToE1UYOFHpo1`.
- **Realtime Database:** `bolao`, `boloes/<id>`, `bolaoAdmin`.
- **Regras:** `database.rules.json`.

### Multi-bolão

- Bolão principal continua em `bolao`; nada precisa ser migrado.
- Novos bolões vão em `boloes/<id>`, selecionados por `?b=<id>`; `BID` aceita `[\w-]{1,40}`.
- `bolao/config` e `boloes/<id>/config` são públicos para leitura; escrita é admin.
- `bolaoAdmin/registro` + `bolaoAdmin/registros/<id>`; `bolaoAdmin/seguro` + `bolaoAdmin/seguro/<id>`; `bolaoAdmin/boloes`.
- **Não migrar dados cegamente.** Fazer backup antes.

### Cadastros antigos (sem código)

Quem já participava antes da consulta existir não tem código. O admin resolve em três passos:

1. Painel admin → aba **Caixa** → **Sincronizar consulta**. Isso gera um código novo para cada cadastro sem código (ou com código inválido) e publica `consulta/<codigo>`.
2. Clique em **Códigos para enviar**, busque a pessoa e use **Copiar mensagem** ou **WhatsApp**. A mensagem já traz o link `?c=CODIGO`.
3. A **Baixar Planilha (.CSV)** também inclui a coluna `Código`, para quem preferir distribuir por outro canal.

A consulta pública continua sendo só por código; não existe busca por nome, para não expor os cadastros. O bloco **Consultar meu cadastro** fica recolhido na página e abre sozinho quando o link traz `?c=CODIGO`; sem grupo configurado, o texto orienta a pedir o código ao organizador.

### Publicar as regras

As regras do arquivo **não são publicadas automaticamente**. As regras incluem os nós `consulta` e `resultado` (desde a v1.4.0); publique-as antes de usar a consulta pública e a publicação do resultado. As regras também restringem a leitura de participantes, caixa e custo ao admin — confira o que está publicado no console do Firebase.

1. Confirme o UID do admin em Firebase Console → Authentication → Usuários.
2. Troque o UID nas regras se ele não for `rGJbVzuhLnYfuEgdToE1UYOFHpo1`.
3. Teste no simulador do Firebase ou em um projeto de teste.

```bash
npm install -g firebase-tools
firebase login
firebase deploy --only database --project bolao-2a310
```

Com as regras publicadas:

- visitantes podem **criar** um participante novo, mas somente com `pago = 0`, `status = "pendente"`, nome de até 80 caracteres e `1..20` jogos; `jogos.0` é string;
- leitura de participantes, caixa e custo, e qualquer alteração, ficam restritas ao admin;
- `config` continua legível publicamente; escrita admin;
- `consulta/<codigo>` é legível publicamente apenas por código (6 caracteres), com criação pública restrita a `pago = 0`/`pendente`;
- `resultado` é legível publicamente e escrito só pelo admin;
- `bolaoAdmin` fica restrito ao admin.

> O código novo já evita baixar participantes para visitantes, mas a proteção real depende das regras publicadas.

## Versionamento e release

Fluxo recomendado:

1. Desenvolva em uma branch curta (`feat/...`) e abra PR para `master`.
2. Atualize `CONFIG.versao` no `index.html` e o `CHANGELOG.md`.
3. Faça merge na `master`.
4. Crie uma tag anotada e envie:

```bash
git tag -a v1.4.0 -m "Bolão v1.4.0"
git push origin master
git push origin v1.4.0
```

5. A tag dispara o workflow e publica o site (é necessário configurar o Pages para **GitHub Actions**).
6. Confira a versão no rodapé da página e no painel admin.

### Ativar o deploy por tag

No GitHub: **Settings → Pages → Build and deployment → Source: GitHub Actions**.

Depois disso, a `master` deixa de publicar diretamente. Mantenha a branch congelada como referência de rollback.

### Rollback

- **Código (versões novas):** Actions → workflow da tag anterior → **Re-run all jobs**. A tag é imutável e o deploy usa exatamente aquele commit.
- **Código (volta para a produção antiga):** Actions → **Deploy produção (tag)** → **Run workflow** → informe `producao-2026-12-05`. Esse deploy manual funciona mesmo que o commit antigo não tenha o workflow.
- **Código (enquanto o Pages estiver no modo branch `master`):** faça um novo commit revertendo a versão anterior e envie para a `master`; ou, se preferir, publique a tag anterior pelo workflow manual (depois de migrar para Actions).
- **Dados:** use o backup JSON exportado antes da release. O backup não volta sozinho com o código.

Não use force-push em `master` nem mova tags. O rollback é um novo deploy do mesmo commit antigo.

Nunca mova nem apague tags de release. Se precisar de uma correção, crie uma nova versão (`v1.4.1`).

## Backup e restauração

- Painel admin → **Exportar Backup**. O arquivo inclui participantes, caixa, custo, registro, config, `consulta` e `resultado`.
- A restauração preserva o `config` atual quando o backup é antigo e não o contém; preserva `registro` quando ausente; pede `CONFIRMAR` e baixa backup automático.
- Faça backup antes de cada release e guarde fora do repositório. **Nunca commite backups**: eles contêm nomes e dados de pagamento.

## Limitações conhecidas / próximos passos

- Login do admin usa formulário `type=password`, mas **não há App Check** nem limite de requisições; o cadastro público pode receber spam.
- A cobertura de testes ainda é pequena (funções puras + fluxo de códigos); os demais fluxos são testados manualmente no demo. O demo não simula as regras do Firebase.
- Preço e `CONFIG.pixCopiaCola` (PIX copia-cola `R$20`) ainda têm fallback hardcoded no `index.html`; ao mudar o valor, atualize também payload PIX e QR Code. `pixChave/pixNome/pixCidade` permitem Pix dinâmico.
- Regras `numChildren`, publicação, `boloes` e multi-bolão precisam ser testadas no Firebase antes de publicar.
