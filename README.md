# Bolão da Virada — Família Torquato's

Página única (HTML/CSS/JS) para cadastro de jogos do bolão, pagamento via PIX e painel administrativo com Firebase Realtime Database + Authentication.

## Estado atual da produção

- O GitHub Pages está configurado para publicar a branch **`dev-update`**.
- A `master` está sendo consolidada como branch de release, mas **ainda não publica**.
- O snapshot exato da produção anterior ao processo de versionamento está na tag **`producao-2026-12-05`** e no arquivo `backups/bolao-producao-2026-12-05.zip` (fora do repositório).
- Enquanto o Pages continuar na `dev-update`, nada que for enviado para a `master` ou para uma tag vai ao ar.

## Estrutura

```
index.html                  Página pública + painel admin
QRCODE_Mercado Pago.jpg     QR Code PIX
database.rules.json         Regras do Firebase (propostas; precisam ser publicadas)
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

- **Authentication:** e-mail/senha. O painel admin exige login.
- **Realtime Database:** nós `bolao` (público) e `bolaoAdmin` (protegido).
- **Regras:** `database.rules.json`.

### Publicar as regras

As regras do arquivo são uma proposta e **não foram publicadas automaticamente**. Antes de publicar:

1. Confirme o UID do admin em Firebase Console → Authentication → Usuários.
2. Troque o UID nas regras se ele não for `rGJbVzuhLnYfuEgdToE1UYOFHpo1`.
3. Teste no simulador do Firebase ou em um projeto de teste.

```bash
npm install -g firebase-tools
firebase login
firebase deploy --only database --project bolao-2a310
```

Com as regras publicadas:

- visitantes podem **criar** um participante novo, mas somente com `pago = 0`, `status = "pendente"`, nome de até 80 caracteres e 3 jogos;
- leitura de participantes, caixa e custo, e qualquer alteração, ficam restritas ao admin;
- `bolao/config` continua legível publicamente;
- `bolaoAdmin` fica restrito ao admin.

> Enquanto as regras não forem publicadas, o nó `bolao` continua público. O código novo já evita baixar esses dados para visitantes, mas a proteção real depende das regras.

## Versionamento e release

Fluxo recomendado:

1. Desenvolva em uma branch curta (`feat/...`) e abra PR para `master`.
2. Atualize `CONFIG.versao` no `index.html` e o `CHANGELOG.md`.
3. Faça merge na `master`.
4. Crie uma tag anotada e envie:

```bash
git tag -a v1.0.0 -m "Bolão v1.0.0"
git push origin master
git push origin v1.0.0
```

5. A tag dispara o workflow e publica o site (é necessário configurar o Pages para **GitHub Actions**).
6. Confira a versão no rodapé da página.

### Ativar o deploy por tag

No GitHub: **Settings → Pages → Build and deployment → Source: GitHub Actions**.

Depois disso, a `dev-update` deixa de publicar. Mantenha a branch congelada como referência de rollback.

### Rollback

- **Código (versões novas):** Actions → workflow da tag anterior → **Re-run all jobs**. A tag é imutável e o deploy usa exatamente aquele commit.
- **Código (volta para a produção antiga):** Actions → **Deploy produção (tag)** → **Run workflow** → informe `producao-2026-12-05`. Esse deploy manual funciona mesmo que o commit antigo não tenha o workflow.
- **Código (enquanto o Pages ainda estiver na `dev-update`):** restaure a branch para o commit `0c4f0f1` (tag `producao-2026-12-05`).
- **Dados:** use o backup JSON exportado antes da release. O backup não volta sozinho com o código.

Não use force-push em `master` nem mova tags. O rollback é um novo deploy do mesmo commit antigo.

Nunca mova nem apague tags de release. Se precisar de uma correção, crie uma nova versão (`v1.0.1`).

## Backup e restauração

- Painel admin → **Exportar Backup**. O arquivo inclui participantes, caixa, custo, registro e config.
- A restauração preserva o `config` atual quando o backup é antigo e não o contém.
- Faça backup antes de cada release e guarde fora do repositório. **Nunca commite backups**: eles contêm nomes e dados de pagamento.

## Limitações conhecidas / próximos passos

- Login do admin ainda usa `prompt()`; o ideal é um formulário com campo de senha.
- Não há App Check nem limite de requisições; o cadastro público pode receber spam.
- Não há testes automatizados.
- Preço, PIX e textos estão hardcoded no `index.html`; ao mudar o valor, atualize também o payload PIX e o QR Code.
