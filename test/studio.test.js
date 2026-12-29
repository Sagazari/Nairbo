'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const studio = require('../src/studio');

test('toda ferramenta do Scup para o Rustudio é traduzida', () => {
  const args = { caminho: 'Workspace.A', caminhos: ['Workspace.A'], id: 5, pai: 'Workspace', classe: 'Part', codigo: 'print(1)', busca: 'tree', nome: 'x', texto: 'a', propriedades_json: '{}', peca: 'carro', substituir: 'Workspace.Blockout', modo: 'bytecode' };
  for (const t of studio.STUDIO_TOOLS) {
    if (t.name === 'studio_buscar_modelos') continue;
    assert.ok(!studio.plan(t.name, args).erro, t.name);
  }
});

test('o que apaga ou roda código pede permissão; leitura não', () => {
  assert.ok(studio.plan('studio_apagar', { caminhos: ['Workspace.A'] }).confirm);
  assert.ok(studio.plan('studio_rodar_luau', { codigo: 'x()' }).confirm);
  assert.ok(studio.plan('studio_escrever_script', { caminho: 'A', codigo: '' }).confirm);
  assert.equal(studio.plan('studio_ver_arvore', {}).confirm, undefined);
  assert.equal(studio.plan('studio_usar_ferramenta', { nome: 'undo' }).check, true);
});

test('inserir modelo remove scripts por padrão e não deixa o nome escapar do texto', () => {
  const safe = studio.plan('studio_inserir_modelo', { id: 123, pai: 'Workspace") os.exit() --' });
  assert.match(safe.arguments.code, /LuaSourceContainer/);
  assert.equal(safe.confirm, undefined);
  assert.ok(safe.arguments.code.includes('"Workspace\\") os.exit() --"'));
  const keep = studio.plan('studio_inserir_modelo', { id: 123, manter_scripts: true });
  assert.doesNotMatch(keep.arguments.code, /Destroy\(\) removed/);
  assert.ok(keep.confirm);
  assert.ok(studio.plan('studio_inserir_modelo', { id: '1; x()' }).erro);
});

test('busca de modelos resume a resposta da loja', async () => {
  const fetchImpl = async (url) => ({ ok: true, json: async () => (url.includes('thumbnails')
    ? { data: [{ targetId: 7, imageUrl: 'https://tr.rbxcdn.com/a.png' }] }
    : { creatorStoreAssets: [{ asset: { id: 7, name: 'Tree', hasScripts: true }, creator: { name: 'Ana', verified: true }, voting: { upVotePercent: 90 } }] }) });
  const out = await studio.searchModels({ busca: 'tree' }, { fetchImpl });
  assert.deepEqual(out.modelos[0], { id: 7, nome: 'Tree', criador: 'Ana', verificado: true, aprovacao: 90, tem_scripts: true, foto: 'https://tr.rbxcdn.com/a.png' });
});

test('teste de carro e revisão de tela viram Luau seguro', () => {
  const car = studio.plan('studio_testar_carro', { caminho: 'Workspace.Carro") os.exit() --' });
  assert.equal(car.tool, 'run_luau');
  assert.ok(car.confirm);
  assert.ok(car.arguments.code.includes('"Workspace.Carro\\") os.exit() --"'));
  assert.ok(studio.plan('studio_testar_carro', {}).erro);
  assert.equal(car.arguments.target, 'server');
  assert.doesNotMatch(car.arguments.code, /ThrottleFloat|SteerFloat/);
  const ui = studio.plan('studio_revisar_tela', {});
  assert.equal(ui.confirm, undefined);
  assert.match(ui.arguments.code, /UITextSizeConstraint/);
});

test('peças prontas e revisão do mapa', () => {
  for (const peca of ['carro', 'entregas']) {
    const plan = studio.plan('studio_montar_pronto', { peca, x: '1; os.exit()', z: 9 });
    assert.ok(plan.confirm);
    assert.doesNotMatch(plan.arguments.code, /os\.exit/);
  }
  assert.ok(studio.plan('studio_montar_pronto', { peca: '__proto__' }).erro);
  assert.equal(studio.plan('studio_revisar_mapa', {}).confirm, undefined);
});

test('ferramentas novas medem modelos, validam rigs, auditam cena e compilam scripts', () => {
  const model = studio.plan('studio_avaliar_modelo', { caminho: 'Workspace.Building' });
  assert.equal(model.tool, 'run_luau');
  assert.match(model.arguments.code, /GetBoundingBox/);
  assert.match(model.arguments.code, /mesh_parts/);
  const rig = studio.plan('studio_validar_rig', { caminho: 'Workspace.NPC' });
  assert.match(rig.arguments.code, /HumanoidRootPart/);
  assert.match(rig.arguments.code, /Motor6D/);
  assert.match(rig.arguments.code, /Animator/);
  const scene = studio.plan('studio_auditar_cena', {});
  assert.match(scene.arguments.code, /primitivas_cinza/);
  assert.match(scene.arguments.code, /rigs_incompletos/);
  const compiled = studio.plan('studio_compilar_script', { caminho: 'ServerScriptService.Main', modo: 'remarks' });
  assert.equal(compiled.tool, 'get_bytecode');
  assert.equal(compiled.arguments.mode, 'remarks');
});

test('substituição importa e valida o novo modelo antes de apagar o placeholder', () => {
  const plan = studio.plan('studio_substituir_modelo', { id: 123, substituir: 'Workspace.Blockout' });
  assert.equal(plan.tool, 'run_luau');
  assert.ok(plan.confirm);
  const code = plan.arguments.code;
  assert.match(code, /LoadAsset\(123\)/);
  assert.match(code, /ScaleTo/);
  assert.doesNotMatch(code, /target:Destroy\(\)/);
  assert.ok(code.indexOf('LoadAsset') < code.indexOf('trash(target)'));
  assert.ok(code.indexOf('assert(count > 0') < code.indexOf('trash(target)'));
  assert.match(code, /preservado/);
  assert.match(code, /LuaSourceContainer/);
  assert.ok(studio.plan('studio_substituir_modelo', { id: 123 }).erro);
  assert.ok(studio.plan('studio_substituir_modelo', { id: 'x', substituir: 'Workspace.Blockout' }).erro);
});

test('substituição escapa o caminho e auditorias não fazem alterações destrutivas', () => {
  const plan = studio.plan('studio_substituir_modelo', { id: 123, substituir: 'Workspace.Blockout") print(1) --' });
  assert.ok(plan.arguments.code.includes('Workspace.Blockout\\") print(1) --'));
  assert.doesNotMatch(studio.plan('studio_avaliar_modelo', { caminho: 'Workspace.A' }).arguments.code, /:Destroy\(\)/);
  assert.doesNotMatch(studio.plan('studio_validar_rig', { caminho: 'Workspace.NPC' }).arguments.code, /:Destroy\(\)/);
});

test('Creator Store ordena primeiro modelos confiáveis, sem scripts e bem avaliados', async () => {
  const fetchImpl = async (url) => ({ ok: true, json: async () => (url.includes('thumbnails')
    ? { data: [] }
    : { creatorStoreAssets: [
      { asset: { id: 1, name: 'Blocky model', hasScripts: true }, creator: { name: 'Unverified', verified: false }, voting: { upVotePercent: 99 } },
      { asset: { id: 2, name: 'Clean model', hasScripts: false }, creator: { name: 'Verified', verified: true }, voting: { upVotePercent: 88 } },
      { asset: { id: 3, name: 'Verified scripted', hasScripts: true }, creator: { name: 'Verified', verified: true }, voting: { upVotePercent: 90 } },
    ] }) });
  const out = await studio.searchModels({ busca: 'model', incluir_nao_verificados: true }, { fetchImpl });
  assert.deepEqual(out.modelos.map((m) => m.id), [2, 3, 1]);
});

test('apagar vai para a lixeira, recusa o jogo inteiro e sempre pergunta', () => {
  const del = studio.plan('studio_apagar', { caminhos: ['Workspace.PredioAntigo'] });
  assert.equal(del.tool, 'run_luau');
  assert.ok(del.always && del.confirm);
  assert.match(del.arguments.code, /LixeiraDoScup/);
  assert.match(del.arguments.code, /removing > total \/ 2/);
  assert.match(del.arguments.code, /target\.Parent ~= game/);
  assert.ok(studio.plan('studio_apagar', { caminhos: [] }).erro);
  for (const codigo of ['workspace:ClearAllChildren()', 'for _, v in workspace:GetChildren() do v:Destroy() end', 'x.Parent = nil', 'game:GetService("Debris"):AddItem(x, 0)', 'workspace.Terrain:Clear()']) {
    assert.ok(studio.plan('studio_rodar_luau', { codigo }).erro, codigo);
  }
  assert.ok(!studio.plan('studio_rodar_luau', { codigo: 'table.remove(t) table.clear(t) print(1)' }).erro);
  for (const nome of ['delete_instances', 'run_luau']) assert.ok(studio.plan('studio_usar_ferramenta', { nome }).erro, nome);
});

test('provedor alternativo recebe a foto do jogo', () => {
  const { geminiToMessages } = require('../src/ai-providers');
  const out = geminiToMessages({ contents: [{ role: 'user', parts: [{ functionResponse: { name: 'studio_foto', id: 'a', response: {} } }, { inlineData: { mimeType: 'image/jpeg', data: 'AAAA' } }] }] });
  assert.deepEqual(out.map((m) => m.role), ['tool', 'user']);
  assert.equal(out[1].content[1].type, 'image_url');
});
