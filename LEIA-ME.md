# Nairbo

Aplicativo de finanças pessoais, rotina e ferramentas do dia a dia, com página inicial institucional.
Sem dependências (só Node 20 ou mais novo) e sem etapa de build.

## Como rodar

```bash
node server.js          # abre em http://localhost:3000
npm test                # testes automatizados
```

## O que existe

- **Página inicial** (`/`): site institucional da Nairbo, com tema claro e escuro.
- **Entrar** (`/entrar`): Google, ou nome e senha. O e-mail só é pedido depois, em Configurações.
- **App** (`/app`):
  - Finanças: carteiras, lançamentos, orçamentos, metas, contas a pagar (repetem sozinhas), relatórios, exportação em CSV.
  - Rotina: tarefas, notas, hábitos, lista de compras, foco (pomodoro, cronômetro, temporizador).
  - 16 ferramentas: calculadora, juros compostos, quanto guardar por mês, financiamento (Price e SAC), porcentagem e desconto, dividir a conta, álcool ou gasolina, conversor de unidades, conversor de moeda (cotação manual), datas e idade, gerador de senhas, validar CPF e CNPJ, recibo, reserva de emergência, valor da hora e contador de texto.
  - Busca rápida (Ctrl+K), tema claro e escuro, ocultar valores, funcionamento no celular.
  - Configurações: nome, e-mail, tema, senha, sair de todos os aparelhos, backup (exportar e importar JSON) e excluir conta.
- **Compartilhamento**: prévia de link com título, descrição e banner 1200×630 para WhatsApp, Discord e outras plataformas (Open Graph/Twitter Cards). O endereço público é montado automaticamente a partir do domínio usado na requisição ou de `PUBLIC_URL`.
- **Carregamento**: círculo giratório laranja, no estilo do Google, em todo o site.

## Configuração (variáveis de ambiente)

Veja `.env.example`. Nenhuma é obrigatória para testar localmente.

| Variável | Para quê |
|---|---|
| `PUBLIC_URL` | Endereço público do site. Necessário para o login com o Google. |
| `SESSION_SECRET` | Segredo das sessões. Fixe um valor em produção. |
| `DATA_DIR` | Pasta de contas e dados. |
| `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET` | Ativam o botão do Google. |
| `RESEND_API_KEY`, `MAIL_FROM` | Ativam e-mails (confirmar e-mail, recuperar senha, resumo do mês). |

### Login com o Google
1. Em console.cloud.google.com, crie uma credencial "ID do cliente OAuth" (tipo aplicativo da Web).
2. Em "URIs de redirecionamento autorizados", adicione `https://SEU-DOMINIO/auth/google/callback`.
3. Coloque `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET` e `PUBLIC_URL` nas variáveis do Render.

Sem essas variáveis o botão aparece e avisa que o Google ainda não foi ativado.

### E-mails
Sem `RESEND_API_KEY` e `MAIL_FROM`, o e-mail informado fica salvo como "não confirmado" e as funções que dependem dele (recuperar senha, resumo por e-mail) avisam que o envio não está ativo. Nada é enviado de mentira.

## Hospedagem

Precisa de um servidor Node (Render, Railway, VPS). **Não funciona em Cloudflare Pages**, que só serve arquivos estáticos.
No Render, `render.yaml` já está pronto. Atenção: no plano gratuito o disco é apagado a cada reinício, e as contas e os dados somem. Para uso real, use um plano com disco persistente (veja os comentários no `render.yaml`) ou troque o armazenamento por um banco de dados.

## Segurança

- Senhas com scrypt e sal; sessão em cookie HttpOnly com renovação; "sair de todos os aparelhos".
- Limite de tentativas de login, cadastro e códigos; mesma resposta para conta inexistente ou senha errada.
- Política de segurança de conteúdo (CSP) restritiva, sem scripts ou estilos embutidos; bloqueio de pedidos vindos de outros sites; validação de todos os dados no servidor.
- Cada conta só lê e grava os próprios dados.

## Limitações conhecidas

- Armazenamento em arquivos JSON: bom para começar, não para milhares de contas.
- Sem cotação de moedas ao vivo (a cotação é digitada) e sem ligação com bancos.
- Os textos de Termos, Privacidade e Cookies são modelos e precisam de revisão profissional antes do uso comercial.
- Dois aparelhos editando o mesmo item ao mesmo tempo: vale a alteração mais recente.

## Atualização Nairbo — planos e organização

A interface agora inclui:
- Central de planos Personal, Business e Enterprise, com separação de escopo e preços de referência Personal (R$ 19,90/mês), Business (R$ 59,90/mês) e Enterprise sob consulta.
- Espaço de trabalho com telas para Equipe Team, Chats, Salas, Automações, Webhooks e Integrações.
- Configurações ampliadas para organização, telefone internacional, país, moeda, fuso horário, notificações por e-mail, políticas de acesso e preferências de trabalho.
- Manrope aplicada como tipografia geral, aproximando a interface da geometria do wordmark Nairbo.
- Wordmark e símbolo substituídos pela marca enviada na conversa, com versões para tema claro e escuro.

### Importante: estado funcional
Esta atualização é uma primeira camada de interface e estrutura. Seleção de plano, equipe e salas são demonstrações locais; não contratam nem cobram. Chat em tempo real, convites por e-mail, permissões efetivas no servidor, automações executáveis, webhooks assinados, integrações OAuth, SSO/SCIM, auditoria e políticas empresariais ainda exigem endpoints, banco de dados, filas, controles de segurança e serviços externos. As configurações locais deixam isso explícito para não aparentar que controles ainda não conectados já protegem dados.
