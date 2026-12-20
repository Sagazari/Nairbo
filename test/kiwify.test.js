'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const crypto = require('node:crypto');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { createUsers } = require('../src/users');
const { createAdminStore } = require('../src/admin');
const { verifyKiwifySignature, planFromCheckout, eventKind } = require('../src/kiwify');

test('Kiwify: valida assinatura HMAC-SHA1 do corpo bruto', () => {
  const body = Buffer.from('{"order_id":"123"}');
  const token = 'segredo-de-teste';
  const signature = crypto.createHmac('sha1', token).update(body).digest('hex');
  assert.equal(verifyKiwifySignature(body, signature, token), true);
  assert.equal(verifyKiwifySignature(body, signature, 'outro-segredo'), false);
  assert.equal(verifyKiwifySignature(body, 'invalida', token), false);
  assert.equal(verifyKiwifySignature(body, signature, ''), false);
});

test('Kiwify: identifica o plano pelo checkout configurado, não pelo texto do cliente', () => {
  const env = {
    PLANO_PERSONAL: 'https://pay.kiwify.com.br/PersonalABC',
    PLANO_BUSINESS: 'https://pay.kiwify.com.br/BusinessXYZ',
    PLANO_ENTERPRISE: 'https://pay.kiwify.com.br/Enterprise123'
  };
  assert.equal(planFromCheckout({ checkout_link: 'PersonalABC' }, env), 'personal');
  assert.equal(planFromCheckout({ checkout_link: 'https://pay.kiwify.com.br/BusinessXYZ' }, env), 'business');
  assert.equal(planFromCheckout({ checkout_link: 'Enterprise123' }, env), 'enterprise');
  assert.equal(planFromCheckout({ checkout_link: 'unknown' }, env), '');
});

test('Kiwify: ativa plano apenas após aprovação, ignora duplicados e revoga reembolso correspondente', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'nairbo-kiwify-'));
  try {
    const users = createUsers(dir);
    const buyer = users.create({ name: 'Comprador', email: 'buyer@example.com', emailVerified: true });
    const admin = createAdminStore(dir, users);
    const approved = {
      order_id: 'order-123', webhook_event_type: 'order_approved', order_status: 'paid',
      Customer: { email: 'buyer@example.com' }, subscription_id: 'sub-123',
      Subscription: { customer_access: { access_until: '2099-01-01T00:00:00.000Z' } }
    };
    assert.equal(admin.applyKiwifyEvent(approved, 'business', eventKind(approved)).status, 200);
    assert.equal(admin.planInfo(buyer).plan, 'business');
    assert.equal(admin.isPremium(buyer), true);
    assert.equal(admin.applyKiwifyEvent(approved, 'business', eventKind(approved)).duplicate, true);
    const refunded = { ...approved, webhook_event_type: 'order_refunded', order_status: 'refunded' };
    assert.equal(admin.applyKiwifyEvent(refunded, 'business', eventKind(refunded)).status, 200);
    assert.equal(admin.planInfo(buyer).plan, 'free');
    assert.equal(admin.isPremium(buyer), false);
  } finally { fs.rmSync(dir, { recursive: true, force: true }); }
});
