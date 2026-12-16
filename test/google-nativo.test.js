'use strict';
const test = require('node:test');
const assert = require('node:assert');
const crypto = require('node:crypto');
const http = require('node:http');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { createServer, loadConfig } = require('../src/server');

const listen = (s) => new Promise((r) => s.listen(0, '127.0.0.1', () => r(`http://127.0.0.1:${s.address().port}`)));
const b64 = (o) => Buffer.from(JSON.stringify(o)).toString('base64url');

test('login Google do app: só aceita token assinado, do nosso cliente e com o nonce certo', async (t) => {
  const { publicKey, privateKey } = crypto.generateKeyPairSync('rsa', { modulusLength: 2048 });
  const other = crypto.generateKeyPairSync('rsa', { modulusLength: 2048 });
  const google = http.createServer((req, res) => res.end(JSON.stringify({ keys: [{ ...publicKey.export({ format: 'jwk' }), kid: 'k1' }] })));
  const dataDir = fs.mkdtempSync(path.join(os.tmpdir(), 'nb-'));
  const app = createServer(loadConfig({ NODE_ENV: 'test', DATA_DIR: dataDir, GOOGLE_CLIENT_ID: 'cliente-web', GOOGLE_JWKS_URL: await listen(google) }));
  const base = await listen(app);
  t.after(() => { app.closeAllConnections(); app.close(); google.closeAllConnections(); google.close(); fs.rmSync(dataDir, { recursive: true, force: true }); });

  async function login(claims = {}, key = privateKey) {
    const res = await fetch(`${base}/api/auth/google/nonce`);
    const cookie = res.headers.get('set-cookie').split(';')[0];
    const { nonce } = await res.json();
    const body = `${b64({ alg: 'RS256', kid: 'k1' })}.${b64({ iss: 'https://accounts.google.com', aud: 'cliente-web', sub: '123', email: 'ana@exemplo.com', email_verified: true, name: 'Ana', exp: Math.floor(Date.now() / 1000) + 600, nonce, ...claims })}`;
    const idToken = `${body}.${crypto.sign('RSA-SHA256', Buffer.from(body), key).toString('base64url')}`;
    return fetch(`${base}/api/auth/google/native`, { method: 'POST', headers: { cookie }, body: JSON.stringify({ idToken }) });
  }

  const ok = await login();
  assert.equal(ok.status, 200);
  assert.match(ok.headers.get('set-cookie'), /nb_session=v1\./);
  assert.equal((await login({}, other.privateKey)).status, 401);
  assert.equal((await login({ aud: 'outro-app' })).status, 401);
  assert.equal((await login({ nonce: 'repetido' })).status, 401);
  assert.equal((await login({ exp: 1 })).status, 401);
});
