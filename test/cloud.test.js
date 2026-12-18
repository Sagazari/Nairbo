'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { createCloud } = require('../src/cloud');

test('Supabase restaura, sincroniza e remove arquivos da pasta de dados', async () => {
  const originalFetch = global.fetch;
  const rows = new Map();
  const seenHeaders = [];
  global.fetch = async (input, options = {}) => {
    const url = new URL(input);
    seenHeaders.push(options.headers || {});
    if (options.method === 'POST') {
      for (const row of JSON.parse(options.body)) rows.set(row.path, row);
      return new Response(null, { status: 201 });
    }
    if (options.method === 'DELETE') {
      const filter = url.searchParams.get('path') || '';
      if (filter.startsWith('eq.')) rows.delete(filter.slice(3));
      return new Response(null, { status: 204 });
    }
    const list = [...rows.values()].sort((a, b) => a.path.localeCompare(b.path));
    const offset = Number(url.searchParams.get('offset') || 0);
    const limit = Number(url.searchParams.get('limit') || 500);
    return new Response(JSON.stringify(list.slice(offset, offset + limit)), { status: 200, headers: { 'Content-Type': 'application/json' } });
  };

  const first = fs.mkdtempSync(path.join(os.tmpdir(), 'nairbo-cloud-a-'));
  const second = fs.mkdtempSync(path.join(os.tmpdir(), 'nairbo-cloud-b-'));
  try {
    fs.mkdirSync(path.join(first, 'users'));
    fs.writeFileSync(path.join(first, 'users', '1234567890abcdef.json'), JSON.stringify({ id: '1234567890abcdef', name: 'Teste' }));
    const cfg = (dataDir) => ({ dataDir, env: { SUPABASE_URL: 'https://example.supabase.co', SUPABASE_SERVICE_ROLE_KEY: 'server-secret' } });
    const a = createCloud(cfg(first));
    assert.equal(a.enabled, true);
    await a.restore();
    await a.sync();
    assert.equal(rows.size, 1);
    assert.equal(seenHeaders.some(h => h.Authorization === 'Bearer server-secret'), true);

    const b = createCloud(cfg(second));
    const restored = await b.restore();
    assert.equal(restored.restored, 1);
    const restoredFile = path.join(second, 'users', '1234567890abcdef.json');
    assert.deepEqual(JSON.parse(fs.readFileSync(restoredFile, 'utf8')), { id: '1234567890abcdef', name: 'Teste' });

    fs.unlinkSync(restoredFile);
    await b.sync();
    assert.equal(rows.size, 0);
  } finally {
    global.fetch = originalFetch;
    fs.rmSync(first, { recursive: true, force: true });
    fs.rmSync(second, { recursive: true, force: true });
  }
});


test('Supabase usa sb_secret_ somente em apikey e prioriza a variável nova', async () => {
  const originalFetch = global.fetch;
  const seen = [];
  global.fetch = async (_input, options = {}) => {
    seen.push(options.headers || {});
    return new Response('[]', { status: 200, headers: { 'Content-Type': 'application/json' } });
  };
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'nairbo-cloud-secret-'));
  try {
    const cloud = createCloud({
      dataDir: dir,
      env: {
        SUPABASE_URL: 'https://example.supabase.co',
        SUPABASE_SECRET_KEY: 'sb_secret_test_secret',
        SUPABASE_SERVICE_ROLE_KEY: 'legacy-service-role-jwt',
      },
    });
    assert.equal(cloud.enabled, true);
    await cloud.restore();
    assert.equal(seen.length, 1);
    assert.equal(seen[0].apikey, 'sb_secret_test_secret');
    assert.equal(Object.hasOwn(seen[0], 'Authorization'), false);
  } finally {
    global.fetch = originalFetch;
    fs.rmSync(dir, { recursive: true, force: true });
  }
});
