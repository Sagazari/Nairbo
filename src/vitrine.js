'use strict';
// Vitrine pública: a página que o cliente do cliente vê (/v/<nome>). O conteúdo é uma cópia publicada
// dos itens marcados como "na vitrine" e do perfil do negócio; quem edita continua sendo o dono, no app.
// Também guarda a caixa de entrada de contatos que chegam pelo formulário da vitrine.
const fs = require('node:fs');
const path = require('node:path');
const { newId, writeJsonAtomic, readJsonFile, ensureDir, createLimiter } = require('./util');
const { KITS, validSlug, waLink, waDigits } = require('../public/js/kits');

const MAX_INBOX = 300;
const esc = (v) => String(v ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const money = (c) => (Number(c) / 100).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
const clip = (v, n) => String(v || '').replace(/[\u0000-\u001f\u007f]+/g, ' ').replace(/\s+/g, ' ').trim().slice(0, n);

function createVitrine({ dataDir, files, store }) {
  const root = path.join(dataDir, 'vitrines');
  const dPub = path.join(root, 'pub'), dOwn = path.join(root, 'owner'), dIn = path.join(root, 'inbox');
  [dPub, dOwn, dIn].forEach(ensureDir);
  const fSlug = (slug) => { if (!validSlug(slug)) throw new Error('nome inválido'); return path.join(dPub, `${slug}.json`); };
  const fUid = (dir, uid) => { if (!/^[a-f0-9]{16}$/.test(uid)) throw new Error('id inválido'); return path.join(dir, `${uid}.json`); };
  const leadLimiter = createLimiter({ max: 5, windowMs: 10 * 60_000 });
  const views = new Map(); // visitas contadas em memória; gravadas junto com a próxima alteração

  const ownerOf = (uid) => readJsonFile(fUid(dOwn, uid), null);
  const read = (slug) => (validSlug(slug) ? readJsonFile(fSlug(slug), null) : null);
  const takenBy = (slug) => { const v = read(slug); return v ? v.uid : null; };

  function snapshot(uid) {
    const { data } = store.read(uid);
    const set = data.setup || {};
    const kit = KITS[set.kit];
    if (!kit) return { error: 'Escolha o tipo do seu negócio antes de publicar.' };
    const slug = String(set.slug || '');
    if (!validSlug(slug)) return { error: 'Escolha um endereço com 3 a 40 letras minúsculas, números ou hífens.' };
    if (!clip(set.org, 80)) return { error: 'Informe o nome do negócio.' };
    if (!waDigits(set.wa)) return { error: 'Informe o WhatsApp para receber os contatos.' };
    const taken = takenBy(slug);
    if (taken && taken !== uid) return { error: 'Esse endereço já está em uso. Escolha outro.' };
    const items = data.catalog.filter((i) => i.pub).slice(0, 200).map((i) => ({ id: i.id, name: i.name, cat: clip(i.cat, 40), kind: clip(i.kind, 30), desc: String(i.desc || '').slice(0, 1500), cents: i.cents, old: i.old, imgs: i.imgs || [], f1: i.f1 || '', f2: i.f2 || '', f3: i.f3 || '' }));
    if (!items.length) return { error: `Marque ao menos um item para aparecer na vitrine (${kit.plural}).` };
    return { slug, snap: { uid, slug, kit: kit.id, name: clip(set.org, 80), about: String(set.about || '').slice(0, 600), city: clip(set.city, 60), wa: String(set.wa).slice(0, 30), ig: clip(String(set.ig || '').replace(/^@/, ''), 40).replace(/[^\w.]/g, ''), addr: clip(set.addr, 120), accent: set.accent || 'orange', items, updated: Date.now() } };
  }

  const api = {
    status(uid) {
      const own = ownerOf(uid); if (!own) return { published: false, leads: api.inbox(uid).length };
      const v = read(own.slug); if (!v) return { published: false, leads: api.inbox(uid).length };
      return { published: true, slug: v.slug, items: v.items.length, updated: v.updated, views: (v.views || 0) + (views.get(v.slug) || 0), leads: api.inbox(uid).length };
    },
    slugFree(uid, slug) { if (!validSlug(slug)) return { ok: false, reason: 'invalid' }; const t = takenBy(slug); return { ok: !t || t === uid, reason: t && t !== uid ? 'taken' : '' }; },
    publish(uid) {
      const r = snapshot(uid); if (r.error) return { ok: false, error: r.error };
      const old = ownerOf(uid);
      if (old && old.slug !== r.slug) { try { fs.unlinkSync(fSlug(old.slug)); } catch { /* já removida */ } }
      const prev = read(r.slug);
      r.snap.views = ((prev && prev.views) || 0) + (views.get(r.slug) || 0); views.delete(r.slug);
      writeJsonAtomic(fSlug(r.slug), r.snap); writeJsonAtomic(fUid(dOwn, uid), { slug: r.slug });
      return { ok: true, slug: r.slug, items: r.snap.items.length };
    },
    unpublish(uid) { const own = ownerOf(uid); if (own) { try { fs.unlinkSync(fSlug(own.slug)); } catch { /* já removida */ } try { fs.unlinkSync(fUid(dOwn, uid)); } catch { /* idem */ } } return { ok: true }; },
    removeUser(uid) { api.unpublish(uid); try { fs.unlinkSync(fUid(dIn, uid)); } catch { /* sem caixa */ } },

    // ----- contatos recebidos -----
    inbox: (uid) => readJsonFile(fUid(dIn, uid), []),
    ack(uid, ids) { const set = new Set(ids); writeJsonAtomic(fUid(dIn, uid), api.inbox(uid).filter((l) => !set.has(l.id))); return { ok: true }; },
    addLead(slug, ip, body) {
      const v = read(slug); if (!v) return { status: 404, error: 'Vitrine não encontrada.' };
      if (body && body.site) return { status: 200, ok: true }; // campo-isca: robôs preenchem, pessoas não
      if (!leadLimiter.take(`${ip}|${slug}`).ok) return { status: 429, error: 'Muitos envios. Tente de novo em alguns minutos.' };
      const name = clip(body && body.name, 80), phone = clip(body && body.phone, 30), msg = String((body && body.msg) || '').replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g, '').slice(0, 600).trim();
      if (name.length < 2) return { status: 400, error: 'Informe seu nome.' };
      if (waDigits(phone).length < 10) return { status: 400, error: 'Informe um WhatsApp com DDD.' };
      const item = v.items.find((i) => i.id === (body && body.item));
      const box = api.inbox(v.uid); if (box.length >= MAX_INBOX) return { status: 429, error: 'Esta vitrine não está recebendo contatos agora.' };
      box.push({ id: newId(8), name, phone, msg, item: item ? item.id : '', itemName: item ? item.name : '', ts: Date.now() });
      writeJsonAtomic(fUid(dIn, v.uid), box);
      return { status: 200, ok: true };
    },

    // ----- público -----
    image(slug, id) {
      const v = read(slug); if (!v || !/^[a-f0-9]{24}$/.test(id) || !v.items.some((i) => (i.imgs || []).includes(id))) return null;
      const f = files.get(v.uid, id); return f && /^image\/(png|jpeg|webp|gif)$/.test(f.mime) ? f : null;
    },
    hit(slug) { views.set(slug, (views.get(slug) || 0) + 1); },
    page(slug, origin) { const v = read(slug); return v ? render(v, origin) : null; },
  };
  return api;
}

function render(v, origin) {
  const kit = KITS[v.kit] || KITS.empresas;
  const base = `/v/${v.slug}`;
  const img = (id) => `${base}/img/${id}`;
  const cats = [...new Set(v.items.map((i) => i.cat).filter(Boolean))];
  const hello = `Olá! Vi a vitrine de ${v.name} e quero saber mais.`;
  const wa = waLink(v.wa, hello);
  const card = (i) => {
    const specs = [i.f1 && `${kit.fields[0]}: ${i.f1}`, i.f2 && `${kit.fields[1]}: ${i.f2}`, i.f3 && `${kit.fields[2]}: ${i.f3}`].filter(Boolean);
    const link = waLink(v.wa, `Olá! Tenho interesse em: ${i.name}${i.cents ? ' (' + money(i.cents) + ')' : ''}. Podemos conversar?`);
    return `<article class="v-card" data-cat="${esc(i.cat)}" id="i-${esc(i.id)}">
  ${i.imgs[0] ? `<div class="v-media"><img src="${img(i.imgs[0])}" alt="${esc(i.name)}" loading="lazy" width="640" height="480">${i.imgs.length > 1 ? `<span class="v-count">${i.imgs.length} fotos</span>` : ''}</div>` : '<div class="v-media v-empty" aria-hidden="true"></div>'}
  <div class="v-body">
    <div class="v-meta">${i.kind ? `<span class="v-pill">${esc(i.kind)}</span>` : ''}${i.cat ? `<span>${esc(i.cat)}</span>` : ''}</div>
    <h3>${esc(i.name)}</h3>
    ${i.cents ? `<p class="v-price">${i.old && i.old > i.cents ? `<s>${money(i.old)}</s> ` : ''}<b>${money(i.cents)}</b></p>` : ''}
    ${i.desc ? `<p class="v-desc">${esc(i.desc)}</p>` : ''}
    ${specs.length ? `<ul class="v-specs">${specs.map((s) => `<li>${esc(s)}</li>`).join('')}</ul>` : ''}
    <div class="v-actions"><a class="v-btn v-btn-main" href="${esc(link)}" rel="noopener" target="_blank" data-ask="${esc(i.id)}">${esc(kit.cta)}</a>${i.imgs.length > 1 ? `<a class="v-btn" href="${img(i.imgs[1])}" target="_blank" rel="noopener">Mais fotos</a>` : ''}</div>
  </div>
</article>`;
  };
  const cover = v.items.find((i) => i.imgs[0]);
  const title = `${v.name} · ${kit.plural}`;
  const desc = (v.about || `${kit.plural} de ${v.name}${v.city ? ' em ' + v.city : ''}. Fale direto pelo WhatsApp.`).slice(0, 180);
  return `<!doctype html>
<html lang="pt-BR">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(title)}</title>
<meta name="description" content="${esc(desc)}">
<meta property="og:type" content="website"><meta property="og:title" content="${esc(title)}"><meta property="og:description" content="${esc(desc)}">
${cover ? `<meta property="og:image" content="${esc(origin + img(cover.imgs[0]))}">` : ''}
<meta name="theme-color" content="#f3ecdc">
<link rel="icon" href="/assets/favicon.png">
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Playfair+Display:wght@700;800&display=swap">
<link rel="stylesheet" href="/css/vitrine.css?v=2">
</head>
<body class="ac-${esc(v.accent)}">
<header class="v-top"><div class="v-wrap v-top-in"><a class="v-brand" href="${base}"><span class="v-logo" aria-hidden="true">${esc(v.name.trim().charAt(0).toUpperCase())}</span><b>${esc(v.name)}</b></a><a class="v-btn v-btn-main v-top-cta" href="${esc(wa)}" target="_blank" rel="noopener">WhatsApp</a></div></header>
<main>
<section class="v-hero"><div class="v-wrap">
  <p class="v-kicker">${esc(kit.name)}${v.city ? ' · ' + esc(v.city) : ''}</p>
  <h1>${esc(v.about ? v.about.split(/(?<=[.!?])\s/)[0].slice(0, 120) : `${kit.plural} de ${v.name}`)}</h1>
  <div class="v-hero-actions"><a class="v-btn v-btn-main v-btn-lg" href="${esc(wa)}" target="_blank" rel="noopener">Falar no WhatsApp</a><a class="v-btn v-btn-lg" href="#contato">Receber retorno</a></div>
  ${v.addr || v.ig ? `<p class="v-sub">${v.addr ? esc(v.addr) : ''}${v.addr && v.ig ? ' · ' : ''}${v.ig ? `<a href="https://instagram.com/${esc(v.ig)}" target="_blank" rel="noopener">@${esc(v.ig)}</a>` : ''}</p>` : ''}
</div></section>
<section class="v-wrap v-list" id="itens">
  <div class="v-head"><h2>${esc(kit.plural)}</h2><p>${v.items.length} ${v.items.length === 1 ? 'item' : 'itens'}</p></div>
  ${cats.length > 1 ? `<div class="v-chips" role="tablist" aria-label="Categorias"><button type="button" class="v-chip on" data-filter="">Tudo</button>${cats.map((c) => `<button type="button" class="v-chip" data-filter="${esc(c)}">${esc(c)}</button>`).join('')}</div>` : ''}
  <div class="v-grid">${v.items.map(card).join('')}</div>
</section>
<section class="v-wrap v-contact" id="contato">
  <div class="v-panel">
    <div><h2>Prefere que a gente te chame?</h2><p>Deixe seu WhatsApp e ${esc(v.name)} retorna o quanto antes.</p></div>
    <form class="v-form" data-slug="${esc(v.slug)}" novalidate>
      <label>Seu nome<input name="name" autocomplete="name" maxlength="80" required></label>
      <label>WhatsApp com DDD<input name="phone" type="tel" inputmode="tel" autocomplete="tel" maxlength="30" required placeholder="(85) 99999-9999"></label>
      <label>Mensagem <span>(opcional)</span><textarea name="msg" rows="3" maxlength="600"></textarea></label>
      <label class="v-trap" aria-hidden="true">Site<input name="site" tabindex="-1" autocomplete="off"></label>
      <input type="hidden" name="item" value="">
      <button class="v-btn v-btn-main v-btn-lg" type="submit">Enviar contato</button>
      <p class="v-status" role="status" aria-live="polite"></p>
    </form>
  </div>
</section>
</main>
<footer class="v-foot"><div class="v-wrap"><span>${esc(v.name)}${v.city ? ' · ' + esc(v.city) : ''}</span><a href="/?ref=vitrine">Vitrine criada com o Nairbo</a></div></footer>
<script src="/js/vitrine.js?v=1" defer></script>
</body>
</html>`;
}

module.exports = { createVitrine, render, esc };
