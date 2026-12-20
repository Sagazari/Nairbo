/* Perfil (banner, pronomes, bio, Premium) e avisos em tempo real: menções e chamadas tocando. */
(function () {
  const { h, icon, toast, modal } = UI;
  const NS = 'http://www.w3.org/2000/svg';
  const grad = (c1, c2) => (c1 && c2 ? `linear-gradient(135deg, ${c1}, ${c2})` : c1 || c2 || '');

  // Ícone de Premium: estrela dourada ao lado do nome/pronome.
  function premiumIcon() {
    const s = document.createElementNS(NS, 'svg'); s.setAttribute('viewBox', '0 0 24 24'); s.setAttribute('class', 'prem-ico'); s.setAttribute('role', 'img'); s.setAttribute('aria-label', 'Premium');
    const p = document.createElementNS(NS, 'path'); p.setAttribute('d', 'M12 2l2.9 6.3 6.9.8-5.1 4.7 1.4 6.8L12 17.3 5.9 20.6l1.4-6.8L2.2 9.1l6.9-.8z'); s.append(p); return s;
  }

  async function card(id) {
    let p; try { p = (await UI.api('GET', `/api/users/${id}/profile`)).profile; } catch (e) { return toast(e.message, { error: true }); }
    const bg = grad(p.color1, p.color2);
    const banner = h('div', { class: 'pf-banner' }); if (p.banner) banner.append(h('img', { src: p.banner, alt: '' })); else if (bg) banner.style.setProperty('background', bg);
    const ava = window.People.avatar(p, 'xl'); ava.classList.add('pf-ava');
    const body = h('div', { class: 'pf-body' }, ava,
      h('div', { class: 'pf-name' }, h('b', { text: p.name }), p.verified && window.NairboCalls ? window.NairboCalls.badge() : null, p.premium ? premiumIcon() : null),
      p.pronouns ? h('div', { class: 'muted pf-pron', text: p.pronouns }) : null,
      p.bio ? h('p', { class: 'pf-bio', text: p.bio }) : null,
      h('div', { class: 'muted pf-since', text: 'No Nairbo desde ' + new Date(p.createdAt).toLocaleDateString('pt-BR', { month: 'long', year: 'numeric' }) }));
    const box = h('div', { class: 'pf-card pf-full-card' }, banner, body);
    const screen = h('div',{class:'pf-screen',role:'dialog','aria-modal':'true','aria-label':'Perfil de '+p.name});
    const close = () => { screen.remove(); document.body.classList.remove('profile-screen-open'); document.removeEventListener('keydown',onKey); };
    const onKey = (event) => { if(event.key==='Escape') close(); };
    const closeButton = h('button',{type:'button',class:'pf-screen-close','aria-label':'Fechar perfil',onclick:close},icon('x'));
    screen.append(h('header',{class:'pf-screen-head'},h('span',{text:'Perfil'}),closeButton),box);
    if (bg && p.premium) { screen.style.background=bg; screen.style.setProperty('--pf-bg',bg); box.style.setProperty('--pf-bg',bg); box.classList.add('pf-tint'); }
    screen.addEventListener('click',(event)=>{if(event.target===screen)close();});
    document.body.classList.add('profile-screen-open'); document.body.append(screen); document.addEventListener('keydown',onKey); closeButton.focus();
  }

  // ---- avisos: menções (estilo Discord) e chamadas tocando ----
  const seen = new Set(); let stack = null; let firstLoad = true;
  const host = () => { if (!stack || !stack.isConnected) { stack = h('div', { class: 'nb-toasts', 'aria-live': 'polite' }); document.body.append(stack); } return stack; };
  const markSeen = (ids) => UI.api('POST', '/api/notifications/seen', { ids }).catch(() => {});
  const drop = (el, ms = 0) => setTimeout(() => { el.classList.add('out'); setTimeout(() => el.remove(), 250); }, ms);

  function mentionCard(n) {
    const el = h('div', { class: 'nb-toast', role: 'button', tabindex: '0' },
      window.People.avatar(n.from, 'md'),
      h('div', { class: 'nb-toast-main' }, h('b', { text: n.from.name }), h('span', { class: 'muted', text: ` em #${n.channelName} · ${n.roomName}` }), h('p', { text: n.text })));
    const go = () => { location.hash = `#/sala/${n.room}/${n.channel}`; el.remove(); };
    el.addEventListener('click', go); el.addEventListener('keydown', (e) => { if (e.key === 'Enter') go(); });
    host().append(el); drop(el, 7000);
    try { if (document.hidden && 'Notification' in window && Notification.permission === 'granted') new Notification(n.from.name + ' marcou você', { body: n.text, icon: n.from.avatar || '/assets/icon-192.png', tag: n.id }); } catch { /* sem notificação do sistema */ }
  }

  let ringEl = null, ringKey = '';
  function ringCard(c) {
    if (ringKey === c.key && ringEl && ringEl.isConnected) return;
    if (window.NairboCalls && window.NairboCalls.active && window.NairboCalls.active()) return;
    ringKey = c.key;
    const stop = () => { if (ringEl) ringEl.remove(); ringEl = null; };
    const accept = h('button', { type: 'button', class: 'nb-ring-btn ok', 'aria-label': 'Atender', onclick: () => { stop(); markSeen([]); window.NairboCalls && window.NairboCalls.open(c.key, c.title); } }, icon('phone'));
    const decline = h('button', { type: 'button', class: 'nb-ring-btn no', 'aria-label': 'Recusar', onclick: () => { stop(); UI.api('POST', '/api/calls/ring/dismiss', { key: c.key }).catch(() => {}); } }, icon('phone'));
    ringEl = h('div', { class: 'nb-toast nb-ring', role: 'alertdialog' }, window.People.avatar(c.from, 'md'), h('div', { class: 'nb-toast-main' }, h('b', { text: c.from.name }), h('span', { class: 'muted', text: 'está chamando · ' + c.title })), h('div', { class: 'nb-ring-actions' }, decline, accept));
    host().append(ringEl); setTimeout(stop, 40000);
    try { if (document.hidden && 'Notification' in window && Notification.permission === 'granted') new Notification(c.from.name + ' está ligando', { body: c.title, icon: c.from.avatar || '/assets/icon-192.png', tag: 'ring-' + c.key }); } catch { /* ok */ }
  }

  window.Notifier = {
    update(n) {
      const fresh = (n.mentions || []).filter((m) => !seen.has(m.id));
      for (const m of fresh) { seen.add(m.id); if (!firstLoad && Date.now() - m.ts < 60000) mentionCard(m); }
      if (fresh.length) markSeen(fresh.map((m) => m.id));
      firstLoad = false;
      const c = (n.calls || [])[0]; if (c) ringCard(c); else if (ringEl) { ringEl.remove(); ringEl = null; ringKey = ''; }
    },
  };
  window.Profile = { card, premiumIcon, grad };
})();

/* No APK: barra de status e de navegação do Android seguem a cor do tema (como Discord). */
(function () {
  if (!window.NairboNative) return;
  const hex = (c) => { const m = /rgba?\((\d+),\s*(\d+),\s*(\d+)/.exec(c); return m ? '#' + [m[1], m[2], m[3]].map((n) => Number(n).toString(16).padStart(2, '0')).join('') : '#0b0b0b'; };
  const sync = () => {
    try {
      const bg = hex(getComputedStyle(document.body).backgroundColor); const light = document.documentElement.getAttribute('data-theme') === 'light';
      window.NairboNative.postMessage(JSON.stringify({ type: 'theme', color: bg, light }));
    } catch { /* fora do app */ }
  };
  new MutationObserver(sync).observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });
  window.addEventListener('load', sync); document.addEventListener('visibilitychange', () => { if (!document.hidden) sync(); }); sync();
})();
