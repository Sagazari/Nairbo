'use strict';
const crypto = require('node:crypto');

function safeEqualHex(a, b) {
  if (!/^[a-f0-9]{40}$/i.test(String(a || '')) || !/^[a-f0-9]{40}$/i.test(String(b || ''))) return false;
  const left = Buffer.from(String(a), 'hex');
  const right = Buffer.from(String(b), 'hex');
  return left.length === right.length && crypto.timingSafeEqual(left, right);
}

function verifyKiwifySignature(rawBody, signature, token) {
  const secret = String(token || '').trim();
  if (!secret || !signature) return false;
  const expected = crypto.createHmac('sha1', secret).update(rawBody).digest('hex');
  return safeEqualHex(expected, signature);
}

function checkoutCode(value) {
  try {
    const url = new URL(String(value || '').trim());
    if (!['pay.kiwify.com.br', 'kiwify.app'].includes(url.hostname)) return '';
    return decodeURIComponent(url.pathname.replace(/\/+$/, '').split('/').pop() || '').trim().toLowerCase();
  } catch { return ''; }
}

function planFromCheckout(payload, env = process.env) {
  const received = String(payload && payload.checkout_link || '').trim().replace(/^https?:\/\/(?:pay\.kiwify\.com\.br|kiwify\.app)\//i, '').replace(/\/$/, '').toLowerCase();
  if (!received) return '';
  for (const [plan, key] of [['personal', 'PLANO_PERSONAL'], ['business', 'PLANO_BUSINESS'], ['enterprise', 'PLANO_ENTERPRISE']]) {
    const configured = checkoutCode(env[key]);
    if (configured && (received === configured || received.endsWith('/' + configured))) return plan;
  }
  return '';
}

function eventKind(payload) {
  const event = String(payload && payload.webhook_event_type || '').toLowerCase();
  const status = String(payload && payload.order_status || '').toLowerCase();
  if (['order_approved', 'compra_aprovada', 'subscription_renewed'].includes(event) || (status === 'paid' && !event)) return 'approved';
  if (['order_refunded', 'compra_reembolsada', 'chargeback'].includes(event) || ['refunded', 'chargedback', 'chargeback'].includes(status)) return 'revoked';
  if (['subscription_canceled', 'subscription_trial_canceled'].includes(event)) return 'canceled';
  if (['subscription_late'].includes(event) || status === 'refused') return 'late';
  return '';
}

module.exports = { verifyKiwifySignature, planFromCheckout, eventKind, checkoutCode };
