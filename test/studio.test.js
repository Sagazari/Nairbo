'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const studio = require('../src/studio');

test('toda ferramenta do Scup para o Rustudio é traduzida', () => {
  const args = { caminho: 'Workspace.A', caminhos: ['Workspace.A'], id: 5, pai: 'Workspace', classe: 'Part', codigo: 'print(1)', busca: 'tree', nome: 'x', texto: 'a', propriedades_json: '{}', peca: 'carro' };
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
