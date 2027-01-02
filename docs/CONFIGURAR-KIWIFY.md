# Configuração comercial e Kiwify — Nairbo

Este guia descreve a configuração necessária para ativar os três checkouts e a liberação automática de planos.

## Preços publicados no site

| Plano | Preço mensal |
|---|---:|
| Personal | R$ 39,90 |
| Business | R$ 199,90 |
| Enterprise | R$ 499,90 |

Os três planos têm preço fixo, público e contratação direta. Enterprise não usa fluxo de proposta nem contato comercial.

## 1. Criar os produtos/planos na Kiwify

No painel da Kiwify:

1. Crie um produto para **Nairbo Personal**.
2. Configure a cobrança como assinatura recorrente mensal e valor de **R$ 39,90**.
3. Crie outro produto para **Nairbo Business**, recorrência mensal de **R$ 199,90**.
4. Crie outro produto para **Nairbo Enterprise**, recorrência mensal de **R$ 499,90**.
5. Configure nome, descrição, suporte e política de reembolso de cada produto.
6. Publique cada checkout e copie o link de pagamento de cada plano.

Não use o mesmo checkout para planos diferentes: o servidor identifica o plano pelo link configurado em cada variável.

## 2. Cadastrar as variáveis no Render

Abra o serviço da Nairbo no Render, entre em **Environment** e adicione/atualize:

- `PLANO_PERSONAL` = link completo do checkout Personal.
- `PLANO_BUSINESS` = link completo do checkout Business.
- `PLANO_ENTERPRISE` = link completo do checkout Enterprise.
- `KIWIFY_WEBHOOK_TOKEN` = token secreto definido no webhook da Kiwify.

Use links HTTPS dos domínios oficiais `pay.kiwify.com.br` ou `kiwify.app`. Não coloque esses valores no código do navegador nem publique o token.

## 3. Criar o webhook na Kiwify

1. No painel Kiwify, abra **Apps → Webhooks → Criar Webhook**.
2. Nome: `Nairbo — Liberação de planos`.
3. URL: `https://nairboo.onrender.com/api/webhooks/kiwify`.
4. Selecione os três produtos Nairbo (Personal, Business e Enterprise).
5. Selecione os eventos: **Compra aprovada**, **Reembolso**, **Chargeback**, **Assinatura cancelada**, **Assinatura atrasada** e **Assinatura renovada**.
6. Defina um token secreto forte no campo de token do webhook.
7. Copie exatamente esse token para `KIWIFY_WEBHOOK_TOKEN` no Render.
8. Salve o webhook. A Kiwify acrescenta o parâmetro `signature` à URL de entrega; não o digite manualmente na URL cadastrada.

O endpoint valida o HMAC-SHA1 do corpo bruto com o token do webhook antes de processar o JSON.

## 4. Como a compra é vinculada à conta

A liberação procura uma conta Nairbo pelo e-mail enviado no payload da compra. O cadastro com nome e senha não exige e-mail. Portanto, antes de comprar, o cliente precisa entrar na Nairbo, abrir Configurações, cadastrar e confirmar um e-mail. Depois, deve usar exatamente esse mesmo endereço no checkout da Kiwify. Se a compra chegar com e-mail sem conta correspondente, a Kiwify receberá uma resposta de erro e o plano não será ativado automaticamente.

## 5. Testar antes de divulgar

1. Configure os três links e o webhook no ambiente de produção.
2. Use um produto de teste ou uma compra controlada, respeitando as regras e taxas da Kiwify.
3. Faça uma compra de teste para cada plano com uma conta Nairbo cujo e-mail corresponda ao checkout.
4. Confira no painel Kiwify os **logs do webhook** e confirme resposta HTTP 200.
5. Confira na Nairbo se o plano correto foi ativado.
6. Teste reembolso/chargeback e cancelamento de assinatura em ambiente controlado e confira a revogação/expiração do acesso.
7. Teste renovação de assinatura e confirme que o acesso continua válido.
8. Se um webhook falhar, consulte os logs da Kiwify e reenvie o evento depois de corrigir a causa.

## Observações importantes

- O endpoint público de checkout só devolve links previamente configurados no Render e valida o domínio HTTPS antes de responder. A página também exige sessão ativa e e-mail confirmado antes de redirecionar o comprador.
- O servidor não aceita uma URL de checkout enviada pelo navegador; ele usa apenas as variáveis configuradas.
- O webhook atual exige que o e-mail do comprador já corresponda a uma conta Nairbo.
- Não considere a integração pronta até validar compra aprovada, duplicidade de evento, reembolso, cancelamento, atraso e renovação.
- A configuração de webhook é a integração de eventos de venda da Kiwify; não confundir com a API da Conta Digital da Kiwify.

## Referências

- Central de ajuda Kiwify — [Como funcionam os webhooks](https://ajuda.kiwify.com.br/pt-br/article/como-funcionam-os-webhooks-2ydtgl/).
- Kiwify — [Cadastrar um produto](https://ajuda.kiwify.com.br/pt-br/article/como-cadastrar-o-seu-produto-1lxh5g7/).
