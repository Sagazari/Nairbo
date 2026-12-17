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

As chaves ficam só no servidor. Não as escreva no código, no navegador nem no GitHub. Uma única chave de reserva é testada quando a principal falha; chaves do mesmo projeto do Google dividem o mesmo limite. Erros de configuração e autenticação encerram a tentativa imediatamente, sem percorrer outros modelos.

Modelos Nairbo: **Atrium 1** usa Gemini 4 Hydrogen com raciocínio baixo para priorizar velocidade; **Moud 1** usa Gemini 3.8 Flash com raciocínio médio; **Fathic 0.1** usa Gemini 4 Carbon com raciocínio alto e alternativas automáticas caso o modelo principal não esteja disponível. Deixe `GEMINI_MODEL` vazio para manter os três perfis independentes; se preenchido, ele força o mesmo modelo nos três.

## O que funciona

- **Modelos Nairbo**: seletor Atrium 1, Moud 1 e Fathic 0.1, com níveis de raciocínio distintos.
- **Voz**: transcrição ElevenLabs com filtro adaptativo de ruído, turnos sem sobreposição e síntese ElevenLabs Flash otimizada para latência.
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

## App Android (APK)

As telas vão dentro do APK; contas, dados e IA continuam no servidor. O GitHub compila em **Actions > Build APK** e o arquivo fica em **Artifacts**.

1. Em **Settings > Secrets and variables > Actions > Variables**, crie `NAIRBO_API_URL` com o endereço do servidor (`https://...`).
2. Na aba **Secrets**, crie `ANDROID_KEYSTORE_BASE64` e `ANDROID_KEYSTORE_PASSWORD`. A chave usa o apelido `nairbo`. Guarde uma cópia: sem ela não dá para atualizar o app já instalado.
3. Login com Google: no Google Cloud, no mesmo projeto do cliente Web (`GOOGLE_CLIENT_ID` do servidor), crie um cliente OAuth do tipo **Android** com o pacote `com.nairbo.app` e o SHA-1 da chave.
4. Rode o **Build APK** de novo.

Precisa de Android 10 ou mais novo.

Atenção: enviar um `.zip` para o repositório faz o desempacotador **substituir o projeto inteiro** pelo conteúdo do ZIP, apagando o que não estiver nele (inclusive a pasta `android/`).
