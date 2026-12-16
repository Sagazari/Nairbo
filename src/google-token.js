'use strict';
// Confere o ID token que o app Android recebe do Google. O token vem do aparelho, então a assinatura é verificada aqui.
const crypto = require('node:crypto');

function createGoogleVerifier({ clientId, jwksUrl }) {
  let keys = new Map(), fetchedAt = 0;
  async function keyFor(kid) {
    const age = Date.now() - fetchedAt;
    if (age > 3_600_000 || (!keys.has(kid) && age > 60_000)) {
      const res = await fetch(jwksUrl, { signal: AbortSignal.timeout(10_000) });
      if (!res.ok) throw new Error('chaves do Google indisponíveis');
      keys = new Map((await res.json()).keys.map((k) => [k.kid, crypto.createPublicKey({ key: k, format: 'jwk' })]));
      fetchedAt = Date.now();
    }
    return keys.get(kid);
  }
  return async function verify(token, nonce, now = Date.now()) {
    const [h, p, sig, extra] = String(token || '').split('.');
    if (!h || !p || !sig || extra !== undefined) throw new Error('formato');
    const head = JSON.parse(Buffer.from(h, 'base64url').toString('utf8'));
    const key = head.alg === 'RS256' && await keyFor(head.kid);
    if (!key || !crypto.verify('RSA-SHA256', Buffer.from(`${h}.${p}`), key, Buffer.from(sig, 'base64url'))) throw new Error('assinatura');
    const c = JSON.parse(Buffer.from(p, 'base64url').toString('utf8'));
    if (c.aud !== clientId || !/^(https:\/\/)?accounts\.google\.com$/.test(c.iss) || !(c.exp * 1000 > now) || c.email_verified !== true || !c.sub || !nonce || c.nonce !== nonce) throw new Error('inválido');
    return c;
  };
}

module.exports = { createGoogleVerifier };
