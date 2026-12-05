# Changelog

Todas as versões publicadas devem ter uma tag `vX.Y.Z` e uma entrada aqui.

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
