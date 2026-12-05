# Bolão da Virada — Família Torquato's

Página única (HTML/CSS/JS) para cadastro de jogos do bolão, pagamento via PIX e painel administrativo com Firebase Realtime Database + Authentication.

## Estado atual da produção

- O GitHub Pages está configurado para publicar a branch **`dev-update`**.
- A produção atual é **`v1.0.0`**. Esta branch **`feat/autoloto-4.6`** prepara **`v1.1.0`** e **não publica nada**.
- O snapshot exato da produção anterior ao processo de versionamento está na tag **`producao-2026-12-05`** e no arquivo `backups/bolao-producao-2026-12-05.zip` (fora do repositório).
- Enquanto o Pages continuar na `dev-update`, nada que for enviado para `master`, `feat/autoloto-4.6` ou uma tag vai ao ar.

## Estrutura

```
index.html                  Página pública + painel admin (base autoloto-4.6 + correções)
QRCODE_Mercado Pago.jpg     QR Code PIX
database.rules.json         Regras do Firebase (propostas; precisam ser conferidas/publicadas)
firebase.json               Configuração do Firebase CLI
.github/workflows/deploy.yml Deploy do Pages somente por tag
CHANGELOG.md                Histórico de versões
```

## Rodar localmente

```bash
python -m http.server 8080
# abra http://localhost:8080
```

O site usa o Firebase de produção. Para testar sem gravar dados reais, use um projeto Firebase separado ou o emulador.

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

### Publicar as regras

As regras do arquivo são uma proposta e **não são publicadas automaticamente**. Esta branch adiciona `boloes`, `registros`, `seguro`, etc.; mesmo que a produção `v1.0.0` já tenha regras, **confirme antes do merge**.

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
- `bolaoAdmin` fica restrito ao admin.

> O código novo já evita baixar participantes para visitantes, mas a proteção real depende das regras publicadas.

## Versionamento e release

Fluxo recomendado:

1. Desenvolva em uma branch curta (`feat/...`) e abra PR para `master`.
2. Atualize `CONFIG.versao` no `index.html` e o `CHANGELOG.md`.
3. Faça merge na `master`.
4. Crie uma tag anotada e envie:

```bash
git tag -a v1.1.0 -m "Bolão v1.1.0"
git push origin master
git push origin v1.1.0
```

5. A tag dispara o workflow e publica o site (é necessário configurar o Pages para **GitHub Actions**).
6. Confira a versão no rodapé da página e no painel admin.

### Ativar o deploy por tag

No GitHub: **Settings → Pages → Build and deployment → Source: GitHub Actions**.

Depois disso, a `dev-update` deixa de publicar. Mantenha a branch congelada como referência de rollback.

### Rollback

- **Código (versões novas):** Actions → workflow da tag anterior → **Re-run all jobs**. A tag é imutável e o deploy usa exatamente aquele commit.
- **Código (volta para a produção antiga):** Actions → **Deploy produção (tag)** → **Run workflow** → informe `producao-2026-12-05`. Esse deploy manual funciona mesmo que o commit antigo não tenha o workflow.
- **Código (enquanto o Pages ainda estiver na `dev-update`):** restaure a branch para o commit `0c4f0f1` (tag `producao-2026-12-05`). Se a produção atual for `v1.0.0`, restaure `a563070` (`v1.0.0`).
- **Dados:** use o backup JSON exportado antes da release. O backup não volta sozinho com o código.

Não use force-push em `master` nem mova tags. O rollback é um novo deploy do mesmo commit antigo.

Nunca mova nem apague tags de release. Se precisar de uma correção, crie uma nova versão (`v1.1.1`).

## Backup e restauração

- Painel admin → **Exportar Backup**. O arquivo inclui participantes, caixa, custo, registro e config.
- A restauração preserva o `config` atual quando o backup é antigo e não o contém; preserva `registro` quando ausente; pede `CONFIRMAR` e baixa backup automático.
- Faça backup antes de cada release e guarde fora do repositório. **Nunca commite backups**: eles contêm nomes e dados de pagamento.

## Limitações conhecidas / próximos passos

- Login do admin usa formulário `type=password`, mas **não há App Check** nem limite de requisições; o cadastro público pode receber spam.
- Não há testes automatizados nem emulação Firebase nesta branch.
- Preço e `CONFIG.pixCopiaCola` (PIX copia-cola `R$20`) ainda têm fallback hardcoded no `index.html`; ao mudar o valor, atualize também payload PIX e QR Code. `pixChave/pixNome/pixCidade` permitem Pix dinâmico.
- Regras `numChildren`, publicação, `boloes` e multi-bolão precisam ser testadas no Firebase antes do merge.
