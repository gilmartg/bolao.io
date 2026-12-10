# Changelog

Todas as versões publicadas devem ter uma tag `vX.Y.Z` e uma entrada aqui.

## [1.5.2] - 2026-12-09

### Alterado

- Na revisão do cadastro, **Confirmar e gerar PIX** passa a ser o botão principal, com a quantidade de pessoas e o total no rótulo; **Cadastrar outra pessoa** vira o botão secundário abaixo.
- O rótulo mostra **Confirmar cadastro** (e **Ver pagamento** na barra do lote) quando não há PIX disponível para o total, por exemplo lote com mais de uma pessoa sem chave Pix configurada.
- O total previsto considera os centavos de identificação já atribuídos ao lote.

## [1.5.1] - 2026-12-09

### Alterado

- **Consulta pública recolhida:** o bloco “Consultar meu cadastro” agora abre ao clicar e abre automaticamente quando o link tem `?c=CODIGO`.
- Removido o botão **Compartilhar este bolão**; o organizador continua com **Copiar link público** no admin.
- Quando há grupo configurado, a consulta mostra o link **Peça no grupo** para o participante pedir o código ao organizador.

## [1.5.0] - 2026-12-09

### Adicionado

- **Códigos para enviar (admin):** lista os participantes com o código de consulta, com busca, “Copiar código”, “Copiar mensagem” e link direto para o WhatsApp. Serve para distribuir o código a quem já participava antes da consulta existir.
- Exportação CSV passa a incluir a coluna **Código**.
- Aviso na consulta pública: quem ainda não tem código deve pedir ao organizador.

### Corrigido

- **Sincronizar consulta** agora gera código novo para cadastro com código ausente, inválido ou duplicado (o primeiro cadastro mantém o código); a gravação continua atômica (se falhar, nenhum código fica pela metade).
- A busca de **Códigos para enviar** aceita nome ou código.
- Sincronizações simultâneas são bloqueadas, evitando códigos órfãos no nó `consulta`.

### Testes

- Estrutura inicial em `tests/`: unitários das funções puras (incluindo rateio, conciliação e códigos) e um e2e Playwright em modo demo para o fluxo de cadastro antigo.

## [1.4.0] - 2026-12-09

### Adicionado

- **Rateio por faixa:** o prêmio de cada faixa (Sena/Quina/Quadra) é dividido entre os jogos vencedores, em centavos (sem perder nem criar dinheiro). Considera só quem quitou (opção para incluir os demais), mostra faixa sem ganhador, sobra de arredondamento e quanto cada pessoa recebe. O modo igualitário continua disponível, agora só entre quitados.
- Ranking de acertos (top 10) na conferência; resumo do WhatsApp inclui o rateio.
- Busca do resultado oficial da Mega-Sena (API pública da comunidade; se falhar, digite manualmente).
- **Publicar resultado** na página do bolão (nó `resultado`, leitura pública, escrita admin), com "Despublicar".
- **Conciliação de PIX:** centavos de identificação por lote (opcional, exige chave Pix), lista de lotes aguardando pagamento com o valor exato esperado, e conciliação colando o extrato (casa valor com lote e quita o lote com um clique).
- **Código de consulta** (6 caracteres) por participante: "Consultar meu cadastro" mostra status do pagamento, jogos e acertos; link `?c=CODIGO`; status do pagamento ao vivo na tela do PIX. Nó `consulta/<codigo>` (leitura pública por código, criação pública restrita, alteração só admin).
- "Completar todos os jogos" (surpresinha) e "Compartilhar este bolão".
- Botão "Sincronizar consulta" (gera códigos para cadastros antigos e publica a consulta).
- **Modo demo local:** `index.html?demo=1` usa um Firebase falso (`demo-firebase.js`) com dados de exemplo; nada vai ao Firebase real.
- Backup passa a incluir `consulta` e `resultado`.

### Corrigido

- Logout também limpa `bolao_loteinfo_*` (identificação/centavos do lote), além de `bolao_lote_*` e do progresso.

### Atenção

- As regras do Firebase mudaram (`consulta` e `resultado`). **Publique `database.rules.json` antes de usar em produção**; sem isso o cadastro continua funcionando, mas a consulta pública e a publicação do resultado falham.
- `index.html` agora carrega o Firebase com `import()` dinâmico (necessário para o modo demo). `demo-firebase.js` não é publicado pelo workflow, de propósito.

## [1.3.0] - 2026-12-06

### Adicionado

- Modo lote: acumula vários participantes (`LOTE`, `sessionStorage bolao_lote_<BID>`) e gera um PIX único com o total (`LOTE.length × valorCota`), com barra de resumo no início, botão "Gerar PIX" na revisão e lista de participantes no PIX.
- QR Code do PIX gerado no navegador para qualquer valor (`qrcode-generator` via CDN), substituindo a imagem estática quando há código.
- `confirmarParticipante`: salva o participante no Firebase e volta ao formulário para o próximo.
- `mostrarPix`, `gerarPixLote`, `limparLote`, `atualizarBarraLote`, `salvarParticipante`, `notificar` (extraídos do fluxo antigo).
- `pixCodigo(valor)` aceita valor dinâmico; `copiarPix` copia o valor atual do PIX.

### Corrigido

- Botão "Salvando no servidor..." ficava travado no segundo participante (estado do botão não era restaurado).

## [1.2.1] - 2026-12-06

### Adicionado

- Botão "Cadastrar novo participante" na tela de PIX: com confirmação, limpa nome, jogos e progresso salvo (`sessionStorage`) e volta ao formulário inicial.

## [1.2.0] - 2026-12-06

### Adicionado

- Notificação push via ntfy.sh ao cadastrar jogos novos (`gerarPix`): título, prioridade, emoji, clique abre o site e corpo com nome do jogador, quantidade de jogos e valor da cota. Falha da notificação nunca interrompe o cadastro/PIX.

## [1.1.0] - Unreleased

### Adicionado

- Base `C:\chrome\autoloto-4.6\index.html` (autoloto-4.6) como nova versão candidata; produção `v1.0.0` permanece intacta na `dev-update`.
- Multi-bolão `bolao` + `boloes/<id>`, `BID`, `CFG`, link `?b=<id>`, `novoBolao`, `trocarBolao`, `copiarLink`.
- `bolao/config` e `boloes/<id>/config`; `padraoDe`, `normalizarConfig`.
- Pix dinâmico `montarPix` CRC16 + `pixChave/pixNome/pixCidade`, `cPix...`, `pixCodigo`, `pixPagar/pixSem`.
- Admin: `ADMIN_UID`, formulário `type=password`, `loginSubmit`, expiração por inatividade, `data-acao`, `data-pid`, `data-tab`, `data-id`, `renderizarRegistro`, `registroCarregado`, `alterado`, `migrarFinanceiro`, `bolaoAdmin/seguro`, `bolaoAdmin/registros`.
- `CFG.jogos/dezenas/max/valorCota`, `salvarConfig`, `cNome/cSub/cCota/cJogos/cDezenas/cMax/cDesc/cGrupo`, `nDez`, `maxlength`.
- Conferência/rateio mais robustos; `csvEscape` + injeção; `relatorioWhats`; `exportarExcel`; `exportarAutoLoto`; `registrar`; `voltarPendente`; `conta`; `alterados`; `repetidos`.
- Filtros `todos/devendo/quitados/duplicados/semjogos`, `duplicados`, `normNome`, `chaveJogos`, `chaveJogo`, paginação `LIM`, `botaoMais`, `ABERTOS`, `maisItens`, `toggle`, `verDuplicados`, `contagemPart`.
- Backup com `registro`, `config`, auto-backup, `CONFIRMAR`, `reader.onerror`, reset input.
- `CONFIG.versao=1.1.0`, `versaoApp`, `versaoAdmin`.
- Regras Firebase `boloes`, `boloes/$b`, `registros`, `seguro`, `numChildren`, etc. (**não publicadas automaticamente**).
- `URL.revokeObjectURL`, `clipboard.catch`, `Invalid Date`.

### Corrigido

- `isAdmin` não é só `!!user`; exige `user.uid===ADMIN_UID`.
- Removidos `senhaAdminHash` residual e `hashSenha` não usados.
- `prompt("Senha:")` substituído por `<input type="password">`.
- `onclick`/`ontoggle` inline com `p.id` substituídos por event delegation; `esc(g.id)`, `esc(g.id)`, `esc(n)`, `data-id`, `data-pid`, `data-tab`.
- `jogoValido`/`validarJogoCompleto` estritos: só números, `1..max`, `CFG.dezenas`, sem repetição; `numCanonico`; `canonicalJogo`; `chaveJogo` canônico.
- `conferir` valida sorteio completo, sem repetição, `1..max`, escapa `n`, canonicaliza `nums`; `nums` `esc`.
- `pago` normalizado em `quitar/estornar/excluir`; `p.pago===0` removido; `pagoAtual`; `falta`.
- `custoJogos` `Number`; `custo.toFixed` seguro; `renderizar` `Number(p.pago)||0`.
- `participantes/caixa/registro` `objetoPlano`; `jogos` `Array.isArray`; `CFG` `normalizarConfig`.
- `importarBackup` não apaga `config`; preserva `configAtual`; `hasOwnProperty('registro')`; valida `participantes/caixa`; `await` backup; `set` known keys; `registro`; `custoJogos`.
- `exportarBackup` async + `get`, `registroCarregado`, `caminho/regPath`, `config`, `registro`, `revoke`.
- `exportarExcel` `objetoPlano`, `Array.isArray`, `Invalid Date`, `revoke`; `exportarAutoLoto` `revoke`.
- `renderizar` `canonicalJogo`, `esc`, event listeners; `renderizarRegistro` `esc`.
- `relatorioWhats` `canonicalJogo`.
- `nome` `maxlength=80` público e admin; `nome` `trim`.
- `migrarFinanceiro` `isAdmin` + UID.
- `ouvirConfig` `normalizarConfig`; `CFG` `https`; Pix; `nome`; `num`.
- `trocarBolao` reset; `pararAdmin`; `pararDados/pararRegistro/pararBoloes/pararConfig`; `onAuthStateChanged` `isAdmin`.
- `logout` `pararAdmin`.
- `restaurarProgressoAdmin` `data-tab` + whitelist; `sessionStorage`.
- `csvEscape`, `esc`, `https`, `BID`.
- `caixa` `objetoPlano`, `new Date||0`, `esc`.

### Segurança

- `ADMIN_UID` + `isAdmin` no cliente; `migrarFinanceiro`; login `type=password`; `signOut` non-admin.
- XSS em `p.id`, `g.id`, `n`, `p.tab`, inline `onclick/ontoggle`; `APP.utils.esc`.
- Regras propostas: admin por UID; `config` público só leitura; participante só cria `pago=0/status=pendente`; `nome<=80`; `jogos 1..20`; `boloes`; `bolaoAdmin`.
- Ainda precisa publicar/testar regras, App Check, anti-spam; `CONFIG.pixCopiaCola` hardcoded.

## [1.0.0] - 2026-12-05

### Adicionado

- Consolidação da versão que estava em produção (`dev-update`) na `master`.
- Exportação para AutoLoto, registro de comprovante e relatório para o grupo do WhatsApp.
- Aviso de jogos coincidentes entre participantes.
- Deploy do GitHub Pages por tag (`v*`) via GitHub Actions, com deploy manual de uma tag para rollback.
- Regras do Firebase versionadas em `database.rules.json`.
- Versão visível no rodapé e no painel admin.

### Corrigido

- A leitura do banco agora acontece somente após o login do admin; visitantes não baixam mais a lista de participantes.
- A restauração de backup não apaga mais o nó `config` quando o arquivo não o contém.
- O backup agora inclui o `config`.
- IDs de participantes são escapados e os botões do painel não usam mais `onclick` inline com dados dinâmicos.
- Valores de pagamento são normalizados; registros malformados não quebram mais o painel nem a exportação CSV.
- Campo de nome limitado a 80 caracteres, alinhado às regras do Firebase.
- Removido `senhaAdminHash`, que não era utilizado.

### Segurança

- As regras propostas restringem a leitura de participantes/caixa/custo ao admin e permitem apenas a criação pública de um participante pendente.
- As regras ainda precisam ser publicadas no Firebase e testadas; veja o README.
