# Nairbo ↔ Roblox Studio (ponte local)

A ponte converte HTTP local em JSON-RPC (stdio) para o servidor MCP que já vem no Roblox Studio.
Ela roda no mesmo computador do Studio (Windows ou macOS).

## Configurar
1. No Roblox Studio: Assistant › … › Manage MCP Servers › ligue **Enable Studio as MCP server**.
2. Instale o Node.js 22 ou superior.
3. Na raiz do projeto: `node tools/roblox-bridge.cjs`
4. Na Nairbo (no navegador do mesmo computador): Conectores › Conectores manuais › Roblox Studio. Cole o token e teste.

Referência: https://create.roblox.com/docs/studio/mcp

Variáveis opcionais: `RUSTUDIO_BRIDGE_PORT` (47831), `RUSTUDIO_BRIDGE_TOKEN`, `RUSTUDIO_BIN` (outro executável MCP), `NAIRBO_ORIGIN` (padrão `https://nairboo.onrender.com`).

## Limite atual
A tela da Nairbo só testa a conexão. O Scup ainda não descobre nem chama as ferramentas do Studio.
O token dá acesso para ler e alterar seus lugares: não compartilhe e não exponha a porta na rede.

O app **Rustudio** (Android) não usa esta ponte: ele tem servidor MCP próprio, e a Nairbo fala direto com ele.
