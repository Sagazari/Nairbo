# Protocolo de qualidade do Scup para Rustudio

Este documento descreve os critérios que o Scup deve aplicar ao editar jogos no Rustudio. O protocolo também está incorporado em `src/studio.js` e nas instruções específicas do Fathic em `src/ai.js`.

## Regra principal

Não confundir um blockout com uma entrega final. Parts primitivas podem ser usadas temporariamente para proporções, colisores, piso e estruturas simples. Quando o pedido exige NPCs, carros, prédios ou objetos 3D detalhados, usar rigs e assets apropriados. Ao substituir um blockout, remover o objeto antigo; nunca deixar o asset novo sobre os blocos.

## Fluxo obrigatório

1. **Inspecionar:** consultar `session_info`, `get_tree`, propriedades e scripts existentes. Não duplicar nem destruir trabalho válido.
2. **Planejar:** definir escala em studs, dimensões, hierarquia, orçamento de geometria, arquitetura de scripts e critérios de aceitação.
3. **Selecionar assets:** procurar na Creator Store, priorizar criadores verificados, boa aprovação e ausência de scripts. Não afirmar dimensões ou custo de malha a partir da miniatura.
4. **Medir após inserir:** usar `studio_avaliar_modelo` para bounding box, quantidade de peças, MeshParts, unions, scripts, ancoragem e colisões; usar MCP `mesh_cost` para custo de triângulos e níveis de detalhe.
5. **Substituir corretamente:** quando o pedido for trocar, usar `studio_substituir_modelo` com o caminho exato do placeholder. A ferramenta importa e verifica a geometria antes de remover o alvo. A substituição aceita Model ou BasePart; agrupar placeholders compostos em Model. Conferir orientação visualmente depois, pois a escala uniforme não corrige automaticamente a rotação do asset.
6. **Validar rigs:** NPCs precisam de Model com Humanoid, HumanoidRootPart, Animator e articulações Motor6D válidas. Usar `studio_validar_rig`; para animações, descobrir e usar `bee_inspect`, `bee_open`, `bee_edit`, `bee_sample` e `bee_clip`.
7. **Validar física:** verificar Anchored, assemblies, WeldConstraint/Motor6D/constraints, attachments, massa, atrito, colisões, ownership e comportamento em Play. Não simular movimento físico teletransportando CFrame a cada frame.
8. **Validar scripts:** ler o código anterior, preservar arquitetura, compilar com `get_bytecode`/ `studio_compilar_script`, executar no contexto correto e ler `read_output`. Corrigir todos os erros novos.
9. **Testar visual e desempenho:** iniciar Play, executar ações reais com `send_input`, capturar `screenshot`/`frame_shot`, gravar animações com `record_view`, medir com `capture_profile` e `mesh_cost`; repetir após cada correção.
10. **Auditoria final:** executar `studio_auditar_cena`, validar rigs e modelos críticos, confirmar que placeholders e duplicatas foram removidos e comparar o resultado com cada requisito original.

## Critérios para considerar concluído

- Cada requisito explícito foi implementado ou marcado como pendente com motivo.
- NPCs são rigs articulados, não figuras feitas de blocos.
- Modelos têm dimensões e escala medidas, orientação conferida e custo de geometria avaliado quando possível.
- Substituições não deixam o objeto antigo escondido por baixo.
- Física e colisões foram verificadas em Play.
- Scripts foram compilados e o Output foi inspecionado.
- Há evidência visual do resultado; testes não executados são declarados como não executados.
- A conclusão separa claramente o que foi implementado, o que foi testado e o que ainda falta.

## Segurança e limitações

- Remover scripts de assets importados por padrão. Só manter scripts se a pessoa pedir explicitamente e depois de revisão.
- `studio_substituir_modelo` exige confirmação porque destrói o alvo indicado. Se a importação, a geometria ou o ajuste de escala falhar, preservar o original.
- A busca da Creator Store fornece metadados de descoberta, não dimensões confiáveis nem contagem de triângulos. Medir depois da inserção.
- Não inventar suporte a ferramentas MCP: descobrir o schema atual com `tools/list` via `studio_listar_ferramentas` e chamar somente nomes e argumentos retornados.
- Nunca afirmar que um jogo está pronto apenas porque o código foi escrito ou porque o primeiro screenshot parece aceitável.
