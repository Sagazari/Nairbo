# Nairbo 2.0

Finanças, rotina, salas, módulos de equipe e negócio e uma assistente com Gemini. Node 20.12 ou mais novo, sem dependências e sem build.

```bash
node server.js   # http://localhost:3000 (lê o arquivo .env, se existir)
npm test
```

## Ligar a IA

1. Crie as duas chaves em aistudio.google.com.
2. No Render, abra o serviço, vá em **Environment** e adicione `GEMINI_API_KEY` e `GEMINI_API_KEY_2`. Localmente, coloque no `.env`.
3. Publique de novo.

As chaves ficam só no servidor. Não as escreva no código, no navegador nem no GitHub. A segunda chave entra quando a primeira falha ou atinge o limite. Chaves do mesmo projeto do Google dividem o mesmo limite.

Modelo: o servidor tenta `gemini-3.8-flash`, `gemini-3.5-flash` e `gemini-2.5-flash`, nessa ordem. Para fixar um, use `GEMINI_MODEL`.

## O que funciona

- **IA**: conversa em fluxo, anexos (imagem, PDF, texto), criação de arquivos, e criação de salas, canais, publicações, tarefas, notas, lançamentos, metas, contas e registros. Não apaga nada.
- **Salas**: canais de chat, anúncios, imagens, arquivos e tarefas.
- **Módulos**: equipe, departamentos, projetos, calendário, aprovações, CRM, fornecedores, estoque, filiais, políticas, auditoria, análises, backup.
- **Setup** em cinco passos, usado pela IA como contexto.
- Finanças, rotina e 16 ferramentas.

## O que ainda não funciona

Precisa de mais construção no servidor, e a página de planos marca como "Em breve" ou avisa na própria tela:

- Várias pessoas na mesma sala, convites por e-mail e permissões por usuário.
- Execução de automações, entrega de webhooks e API pública.
- SSO, SCIM, verificação em duas etapas.
- Cobrança dos planos (escolher um plano só muda o menu).
- A IA não gera imagens, PDF, DOCX ou XLSX.

## Dados e hospedagem

No plano gratuito do Render o disco é apagado a cada reinício: contas, salas, imagens e conversas somem. Para uso real, use um plano com disco (veja `render.yaml`) e defina `DATA_DIR=/var/data`.

Login com Google (`GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`, `PUBLIC_URL`) e e-mails (`RESEND_API_KEY`, `MAIL_FROM`) são opcionais, veja `.env.example`.

## Antes de vender

Os textos de Termos, Privacidade e Cookies são modelos. Agora eles precisam citar o envio de dados ao Google (Gemini) e passar por revisão profissional.
