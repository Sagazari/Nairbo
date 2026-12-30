# Nairbo — plano de produto empresarial

> Documento de produto e arquitetura. Não representa funcionalidades já entregues. Cada módulo só pode ser anunciado como disponível depois de backend, interface, permissões, testes e monitoramento estarem concluídos.

## Objetivo

Evoluir a Nairbo de um conjunto de ferramentas para uma plataforma operacional empresarial integrada, útil tanto para MEIs e pequenas empresas quanto para operações com vários departamentos e filiais.

A proposta é resolver cinco dores recorrentes: falta de visibilidade de caixa, trabalho administrativo manual, processos sem responsáveis claros, ferramentas desconectadas e problemas descobertos tarde demais.

## Princípios obrigatórios

1. **Uma fonte de verdade:** módulos compartilham entidades e identificadores; não duplicam cadastros.
2. **Operação real:** botões executam operações persistidas. Nunca simular pagamento, envio, assinatura, integração ou automação.
3. **Permissões por empresa e função:** isolamento por tenant, departamento, filial e papel.
4. **Aprovação antes de ações críticas:** pagamentos, folha, exclusões em massa, exportações sensíveis e alterações de permissões exigem autorização.
5. **Rastreabilidade:** trilha de auditoria para quem fez, o quê, quando, de onde e qual foi o resultado.
6. **Segurança e privacidade:** menor privilégio, criptografia, gestão de segredos, retenção configurável, backups testados e LGPD.
7. **Escala progressiva:** experiência simples para MEI; governança, controles e multiunidade para empresas maiores.
8. **Transparência de disponibilidade:** cada integração e recurso mostra claramente se está disponível, em configuração, conectado, degradado ou indisponível.

## Pesquisa de necessidades

A pesquisa de produto deve continuar sendo atualizada. Evidências consultadas para esta versão:

- Sebrae: controle de caixa, entradas e saídas, capital de giro, estoque, custos e separação das finanças pessoais e empresariais.
- Pesquisa Sebrae/PR Hábitos Financeiros 2025: mistura de dinheiro pessoal e empresarial continua comum em pequenos negócios.
- Fiserv/Datos Insights SMB 2026: custos de transação, atrasos de clientes, trabalho manual, plataformas desconectadas e conciliação aparecem entre os principais pontos de fricção.
- U.S. Bank Small Business Survey 2026: processamento de pagamentos, contas a pagar/receber, folha e CRM aparecem entre as soluções utilizadas por pequenos negócios.
- Sebrae: proteção de dados, finalidade de coleta, segurança, controle de acesso e backups são necessidades também para pequenos negócios.

Links de referência:
- https://sebraepr.com.br/impulsiona/habitosfinanceiro2025/
- https://meuatendimento.sebrae.com.br/sites/PortalSebrae/artigos/como-fazer-a-gestao-financeira-do-pequeno-negocio
- https://www.fiserv.com/content/dam/fiserv-ent/final-files/digital-graphics/fiserv-com-graphics/fiserv-com-graphics/smb-2026-datos-survey-results.pdf
- https://www.usbank.com/business-banking/business-resource-center/small-business-survey.html
- https://agenciasebrae.com.br/cultura-empreendedora/protecao-de-dados-na-pratica-por-onde-o-pequeno-negocio-deve-comecar/

## Produto por porte

### Essencial — MEI e pequeno negócio

- Caixa diário, contas a pagar e receber, conciliação de extrato e previsão de caixa.
- Precificação, margem de contribuição, ponto de equilíbrio e fluxo de caixa projetado.
- Vendas, clientes, propostas, pedidos, catálogo, estoque simples e fornecedores.
- Emissão/organização de documentos fiscais por integração homologada; não prometer emissão fiscal sem provedor habilitado.
- Cobranças, links de pagamento e Pix via instituição/provedor contratado.
- Agenda, tarefas, atendimento e lembretes.
- Relatórios simples e exportação CSV/XLSX/PDF.
- Separação de caixa empresarial e retiradas/pró-labore.

### Business — equipes em crescimento

- Multiusuário, convite, funções e permissões por departamento.
- Centros de custo, orçamento por departamento e aprovação de despesas.
- Compras, cotações, ordens de compra, recebimento e estoque com movimentações.
- CRM com funil, atividades, previsão de vendas e histórico do cliente.
- Projetos, capacidade da equipe, SLA e gestão de atendimento.
- Contratos, documentos, versões, assinatura via provedor e alertas de vencimento.
- Folha e pessoas: cadastro, eventos variáveis, férias, ausências, recibos e integração com escritório contábil/provedor de folha.
- Painéis com metas, indicadores e comparações por período.

### Enterprise — múltiplas unidades e governança

- Empresas/filiais, consolidação e visão por unidade.
- SSO, MFA, SCIM, políticas de sessão e provisionamento.
- RBAC/ABAC, segregação de funções e alçadas de aprovação.
- Auditoria imutável ou protegida contra adulteração, exportação e retenção.
- Gestão de riscos, continuidade, incidentes e conformidade.
- Orçamento consolidado, centros de custo, rateios e fechamento por unidade.
- API versionada, webhooks assinados, ambientes de teste, limites e observabilidade.
- SLA, suporte prioritário, backups e restauração comprovada.

## Ferramentas próprias diferenciadoras

### Nairbo Predict
Previsão de caixa de 7/30/60/90 dias usando recebíveis, contas, folha, recorrências e sazonalidade. Deve mostrar premissas, confiança, cenários conservador/base/otimista e alertas explicáveis. Nunca apresentar previsão como saldo bancário real.

### Nairbo Command
Painel operacional que reúne pendências, aprovações, atrasos, riscos, metas e responsáveis. Cada cartão abre o registro original e oferece ação permitida.

### Nairbo Flow
Construtor de processos com gatilhos, condições, ações, aprovações humanas, agendamento, tentativas, logs e botão de pausa. Execução em fila durável, idempotência e limites para evitar loops.

### Nairbo Sentinel
Detecção explicável de anomalias: pagamentos duplicados, despesas fora do padrão, vencimentos, queda de margem, ruptura de estoque e tarefas/SLA em risco. Alertas precisam apontar os registros que os justificam.

### Nairbo Intelligence
Consultas e relatórios executivos sobre dados autorizados. Cada métrica deve ter definição, período, fonte, filtros e possibilidade de abrir os lançamentos de origem.

### Nairbo Capacity
Mapa de carga e capacidade por pessoa/equipe, com tarefas, prazos, dependências e sinais de sobrecarga. Não transformar métricas em vigilância individual invasiva.

## Scup — acesso às ferramentas

O Scup deve ser o operador assistivo da Nairbo, não um superusuário invisível.

### Escopo de acesso

- Leitura: consultar somente módulos aos quais o usuário atual tem acesso.
- Escrita: criar e editar registros somente quando a permissão do usuário permitir.
- Ações críticas: preparar a operação, mostrar resumo e solicitar confirmação humana.
- Dinheiro: nunca afirmar que transferiu/pagou salário sem integração bancária real e retorno confirmado do provedor.
- Folha: pode preparar cálculos e arquivos para revisão; pagamento, fechamento e obrigações legais precisam de aprovação e integração adequada.
- Conectores: só pode executar ações em provedores cujo status esteja conectado e cujo escopo tenha sido concedido.
- Dados sensíveis: aplicar permissões de RH, financeiro, documentos e dados pessoais; não expor salários a quem não tem autorização.

### Ferramentas que devem existir

- Consultar indicadores, caixa, DRE gerencial, contas, recebíveis, orçamento e conciliação.
- Consultar clientes, oportunidades, propostas, pedidos, estoque e fornecedores.
- Consultar projetos, tarefas, capacidade, aprovações e SLA.
- Consultar pessoas, ausências, férias e folha conforme permissão de RH.
- Criar rascunhos de orçamento, propostas, compras, tarefas, relatórios e fluxos.
- Executar automações e integrações somente depois de validar escopo, consentimento, idempotência e aprovação.
- Gerar relatórios com fonte dos dados e período analisado.

### Arquitetura de ferramentas

1. Registro central de ferramentas com schema, módulo, permissão necessária, nível de risco e política de confirmação.
2. Verificação de autorização no servidor em toda chamada; nunca confiar apenas no prompt ou na interface.
3. Contexto de tenant/empresa/filial derivado da sessão autenticada, não de argumentos livres do modelo.
4. Log de execução com input validado, ator, resultado, duração e correlation ID; mascarar segredos e dados pessoais.
5. Ferramentas de leitura separadas das ferramentas de escrita.
6. Ferramentas financeiras e destrutivas exigem confirmação explícita e idempotency key.
7. Resposta ao Scup deve distinguir sucesso, falha, pendência de aprovação e integração indisponível.

## Conectores normais — estado e UX

Estado atual: catálogo visual/informativo. As telas de provedores não implementam OAuth/credenciais e operações completas no backend. Abrir o portal do fornecedor não conecta a conta.

A interface deve exibir o aviso:
**“Conectores normais ainda não estão funcionando. O catálogo é informativo; a integração ainda precisa ser configurada e implementada. Abrir o portal externo não conecta sua conta nem habilita o Scup.”**

Estados futuros:
- Não configurado
- Aguardando autorização
- Conectado
- Atenção necessária
- Token expirado
- Desconectado
- Indisponível

Para cada provedor: OAuth ou autenticação segura, criptografia de tokens, refresh, escopos mínimos, revogação, health check, logs, limites, tratamento de erros e testes reais. Nunca pedir que usuário cole segredo de produção em chat.

## Webhooks e API

- Eventos versionados e documentados.
- HMAC SHA-256 com segredo por endpoint.
- Timestamp e proteção contra replay.
- Idempotência por event ID.
- Fila durável, retentativas exponenciais e dead-letter queue.
- Histórico de entrega com status HTTP, duração e resposta sanitizada.
- Teste de endpoint e reenvio manual.
- Rate limit, escopos de API, rotação/revogação de chaves e auditoria.
- SSRF protection: bloquear IPs privados, localhost e metadata endpoints em destinos de webhook, validar DNS e redirecionamentos.

## Folha, salários e pagamentos

- Cadastro de colaboradores e histórico contratual.
- Componentes de remuneração, eventos variáveis, descontos e benefícios.
- Calendário de competência, fechamento, aprovação e recibos.
- Integração com provedor de folha/contabilidade e exportações compatíveis.
- Pagamento em lote somente por provedor bancário autorizado, com dupla aprovação, limites, idempotência e conciliação.
- Não calcular tributos/encargos legais sem regras atualizadas e validação especializada.
- Tratar dados de remuneração como altamente restritos.

## Avaliações públicas

- Avaliações verificadas por conta e elegibilidade real de uso.
- Nota por categoria, comentário, data e resposta oficial.
- Denúncia, moderação, prevenção a fraude e histórico de alterações.
- Média e distribuição calculadas no servidor; nunca inventar avaliações ou estrelas.
- Consentimento para publicação e opção de denúncia/remoção conforme política.

## Segurança, confiabilidade e compliance

- Tenant isolation testada em todas as rotas e jobs.
- RBAC com princípio do menor privilégio.
- MFA para administradores e ações de risco.
- Criptografia em trânsito e em repouso; segredos fora do banco de dados de negócio.
- Backups automáticos, restauração testada e objetivos RPO/RTO.
- Logs de auditoria, monitoramento e alertas de incidentes.
- LGPD: finalidade, base legal, minimização, retenção, exportação e exclusão.
- Política de retenção para dados de RH, financeiros e documentos.
- Testes de segurança, dependências, abuso e carga.


### Primeira camada implementada para educação e creators

A primeira camada administrativa adiciona cadastros persistentes para cursos/produtos digitais, alunos/membros, turmas/trilhas, mentorias/sessões, eventos/ingressos e certificados. Esses registros ficam no armazenamento da conta e aparecem nos módulos de equipe/negócio.

Limites explícitos desta entrega: ainda não existe portal de aluno autenticado, controle de acesso a aulas, streaming de vídeo, emissão criptográfica de certificados, check-in por QR, checkout de infoproduto, gestão de pagamento de alunos ou publicação de aplicativo white-label. Os cadastros não devem ser anunciados como uma plataforma de cursos completa até esses serviços serem implementados e testados.

## Benchmark competitivo: TheMembers

A TheMembers posiciona-se como ecossistema para infoprodutores: área de membros white-label, aplicativo próprio, comunidade, checkout com múltiplos adquirentes, parcelamento, pagamentos internacionais, gestão de mentorias, ingressos, CRM, recuperação de vendas, hospedagem de vídeo, gamificação, copiloto de IA, upsell e suporte/implantação.

A Nairbo não deve tentar clonar esse produto. Deve oferecer uma camada empresarial mais ampla e, para competir nesse segmento, desenvolver um produto vertical de educação e creator economy conectado ao núcleo empresarial.

### Lacunas para competir em educação digital

- Área de membros white-label com cursos, módulos, aulas, trilhas, progresso e certificados.
- Aplicativo do cliente com marca própria, notificações e consumo offline (depende de publicação e manutenção nas lojas).
- Comunidade vinculada a cursos, turmas e eventos, com moderação e notificações.
- Checkout com ofertas, order bump, upsell/downsell, cupons, parcelamento e recuperação de pagamentos; exige adquirentes contratados e homologados.
- CRM de alunos e compradores ligado ao histórico de compra, acesso, suporte e renovação.
- Mentorias com agenda, disponibilidade, reservas, tarefas e registro de sessões.
- Eventos com lotes, capacidade, QR code e check-in.
- Player de vídeo com proteção, transcodificação, streaming e controles de acesso; não simular hospedagem própria.
- Gamificação com pontos, progresso, conquistas e ranking configurável.
- Agentes Scup de vendas e suporte treinados no conteúdo autorizado, com métricas de resolução e conversão.
- Migração assistida, onboarding, playbooks, modelos e suporte humano.

### Diferenciação proposta

A TheMembers concentra-se em vender e entregar conhecimento digital. A Nairbo deve conectar esse fluxo ao financeiro, contratos, equipe, folha assistida, compras, estoque, projetos, atendimento, indicadores e governança. Para creators e escolas, o mesmo cliente/aluno deve existir uma única vez e alimentar CRM, checkout, comunidade, suporte e relatórios.

Nenhuma taxa, aprovação, economia, aumento de conversão ou resultado comercial deve ser anunciado sem medição própria e dados verificáveis.

## Plano de entrega sugerido

### Fase 0 — Fundamentos
- Mapear rotas, schemas, coleções e telas já existentes.
- Corrigir isolamento por empresa, permissões e trilha de auditoria.
- Definir status verdadeiro de cada recurso.
- Instrumentar testes e health checks.

### Fase 1 — Valor imediato para pequenas empresas
- Financeiro empresarial, contas a pagar/receber, fluxo de caixa projetado.
- CRM, propostas, pedidos, estoque e fornecedores.
- Command e relatórios gerenciais.
- Scup com leitura e escrita segura dos módulos realmente existentes.

### Fase 2 — Operação de equipes
- Multiusuário, RBAC, aprovações, projetos, atendimento e documentos.
- Compras e estoque integrado ao financeiro.
- Webhooks/API com fila durável.

### Fase 3 — Pessoas e finanças avançadas
- RH, férias, folha assistida e integrações contábeis/bancárias.
- Pagamento em lote via provedor regulado, após homologação.
- Predict, Sentinel e Capacity.

### Fase 4 — Enterprise
- Multiempresa/filial, SSO/MFA/SCIM, controles, riscos, conformidade, SLA e recuperação.

## Critério de pronto para cada recurso

Um recurso só sai de “Em desenvolvimento” quando:
- Interface completa e responsiva.
- Backend real com persistência.
- Validação e autorização no servidor.
- Logs e auditoria.
- Tratamento de erro, vazio, limite e concorrência.
- Testes unitários e de integração.
- Teste de isolamento entre empresas.
- Documentação atualizada.
- Monitoramento e recuperação.
- Scup usa o recurso por ferramenta registrada e respeita as mesmas permissões.
