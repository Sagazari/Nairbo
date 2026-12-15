'use strict';
// Envio de e-mails pela API do Resend (https://resend.com), usada só para códigos de verificação e recuperação.
// Sem RESEND_API_KEY e MAIL_FROM o envio fica desligado e o app avisa isso em vez de fingir que enviou.
function createMailer(env = process.env, fetchImpl = fetch) {
  const key = env.RESEND_API_KEY || '', from = env.MAIL_FROM || '';
  const base = (env.RESEND_BASE_URL || 'https://api.resend.com').replace(/\/+$/, '');
  return {
    enabled: Boolean(key && from),
    async send({ to, subject, text }) {
      if (!key || !from) return false;
      const res = await fetchImpl(`${base}/emails`, {
        method: 'POST', headers: { Authorization: `Bearer ${key}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({ from, to: [to], subject, text }), signal: AbortSignal.timeout(15_000),
      });
      return res.ok;
    },
  };
}
module.exports = { createMailer };
