# Nairbo ↔ Rustudio (bridge local)

A bridge converte HTTP local em JSON-RPC sobre stdio para o processo oficial `rustudio mcp`. Ela deve rodar no mesmo computador em que o Rustudio está instalado.

## Requisitos
- Node.js 22 ou superior
- Rustudio instalado e disponível no PATH (`rustudio --version`)
- Rustudio MCP habilitado pela CLI (`rustudio mcp`)

## Iniciar
Na raiz do repositório:

```bash
node tools/rustudio-bridge.cjs
```

A bridge escuta somente em `127.0.0.1:47831`. Ela imprime um `RUSTUDIO_BRIDGE_TOKEN` aleatório no terminal a cada inicialização. Não compartilhe esse token nem exponha a porta na rede.

Variáveis opcionais:
- `RUSTUDIO_BRIDGE_PORT` (padrão `47831`)
- `RUSTUDIO_BRIDGE_TOKEN` (se definido, substitui o token aleatório)
- `RUSTUDIO_BIN` (caminho do executável Rustudio, se não estiver no PATH)
- `NAIRBO_ORIGIN` (origem permitida; padrão `https://nairboo.onrender.com`)

## Rotas
- `GET /health` — status sem autenticação.
- `POST /mcp` — encaminha uma mensagem JSON-RPC ao processo `rustudio mcp`; exige `Authorization: Bearer <token>`.

A bridge é um adaptador local de transporte, não um túnel para o Render. O navegador precisa estar no mesmo computador e chamar `127.0.0.1`. Em celular Android, não é possível acessar uma instância desktop do Rustudio por localhost. A tela de conectores da Nairbo consegue testar o health check; o Scup ainda precisa de uma camada cliente que descubra ferramentas e encaminhe `tools/call` para a bridge antes de executar ações no projeto.
