/* Página inicial: vitrine do produto, menu e contato. */
(function () {
  const $ = (s) => document.querySelector(s), $$ = (s) => [...document.querySelectorAll(s)];
  const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const store = (k, v) => { try { if (v === undefined) return localStorage.getItem(k); localStorage.setItem(k, v); } catch { return null; } };
  $('#y').textContent = new Date().getFullYear();
  // A política de segurança do site bloqueia style="" no HTML; por isso as variáveis vêm em data-css.
  $$('[data-css]').forEach((el) => { el.style.cssText = el.dataset.css; });

  // Tema: segue o aparelho; respeita a escolha já feita.
  const root = document.documentElement, saved = store('nb.theme');
  root.dataset.theme = saved || (matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light');
  $('#tg').onclick = () => { const n = root.dataset.theme === 'dark' ? 'light' : 'dark'; store('nb.theme', n); const apply = () => { root.dataset.theme = n; }; window.nbInfect ? window.nbInfect(apply) : apply(); };

  // Menu em tela cheia.
  const drawer = $('#drawer'), menu = $('#menu'), page = $('#page');
  const setMenu = (open) => {
    drawer.hidden = !open; page.inert = open; document.documentElement.classList.toggle('menu-open', open);
    menu.setAttribute('aria-expanded', String(open)); (open ? $('#close') : menu).focus({ preventScroll: true });
  };
  menu.onclick = () => setMenu(true);
  $('#close').onclick = () => setMenu(false);
  drawer.addEventListener('click', (e) => {
    const a = e.target.closest('a'); if (!a) return;
    const href = a.getAttribute('href');
    setMenu(false);
    if (href.startsWith('#')) { e.preventDefault(); if (location.hash === href) route(); else location.hash = href; }
  });
  addEventListener('keydown', (e) => { if (e.key === 'Escape' && !drawer.hidden) setMenu(false); });

  // Vitrine: abas que passam sozinhas até a pessoa escolher uma.
  const tabs = $$('[role="tab"]'), bar = $('.tabs');
  let current = 0, auto = !calm, onScreen = false;
  const show = (n) => {
    current = n;
    tabs.forEach((t, i) => { t.setAttribute('aria-selected', String(i === n)); t.tabIndex = i === n ? 0 : -1; $('#' + t.getAttribute('aria-controls')).hidden = i !== n; });
    $$('.bg img').forEach((img, i) => { img.loading = 'eager'; img.classList.toggle('on', i === n); });
    bar.scrollTo({ left: tabs[n].offsetLeft - (bar.clientWidth - tabs[n].offsetWidth) / 2, behavior: calm ? 'auto' : 'smooth' });
  };
  tabs.forEach((t, i) => {
    t.tabIndex = i ? -1 : 0;
    t.addEventListener('click', () => { auto = false; bar.classList.remove('auto'); show(i); });
    t.addEventListener('keydown', (e) => { const d = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0; if (d) { auto = false; bar.classList.remove('auto'); show((i + d + tabs.length) % tabs.length); tabs[current].focus(); } });
  });
  new IntersectionObserver((e) => { onScreen = e[0].isIntersecting; bar.classList.toggle('auto', auto && onScreen); }, { threshold: 0.3 }).observe($('#scene'));
  bar.addEventListener('animationend', () => { if (auto && onScreen) show((current + 1) % tabs.length); });

  // Blocos aparecem ao rolar.
  const seen = new IntersectionObserver((list) => list.forEach((e) => { if (e.isIntersecting) { e.target.classList.add('in'); seen.unobserve(e.target); } }), { threshold: 0.15 });
  $$('.rv').forEach((el) => seen.observe(el));

  // Botão flutuante: aparece depois da abertura e sai perto do rodapé.
  const dock = $('#dock'), off = new Set();
  const watch = new IntersectionObserver((list) => { list.forEach((e) => { off[e.isIntersecting ? 'add' : 'delete'](e.target); }); dock.hidden = off.size > 0 || !$('#ckb').hidden; });
  [$('.hero'), $('#stage'), $('.end')].forEach((el) => watch.observe(el));

  // Início e contato
  function route() {
    const hash = location.hash.slice(1), view = hash === 'fale-conosco' ? hash : 'home';
    $$('[data-view]').forEach((m) => { m.hidden = m.dataset.view !== view; });
    const el = view === 'home' && hash && document.getElementById(hash);
    if (el) el.scrollIntoView(); else scrollTo(0, 0);
  }
  addEventListener('hashchange', route); if (location.hash) route();

  if (!store('ck')) setTimeout(() => { $('#ckb').hidden = false; $('#dock').hidden = true; }, 2500);
  $('#ckok').onclick = () => { $('#ckb').hidden = true; store('ck', '1'); dock.hidden = off.size > 0; };
  $('#csend').onclick = () => {
    const n = $('#cn').value.trim(), e = $('#ce').value.trim(), m = $('#cm').value.trim(), s = $('#cs').value, st = $('#cst');
    if (!n || !/\S+@\S+\.\S+/.test(e) || !m) { st.textContent = 'Preencha o nome, um e-mail válido e a mensagem.'; return; }
    location.href = `mailto:nairboinc@gmail.com?subject=${encodeURIComponent('Contato pelo site: ' + s)}&body=${encodeURIComponent(`Nome: ${n}\nE-mail: ${e}\nAssunto: ${s}\n\n${m}`)}`;
    st.textContent = 'Abrindo o seu app de e-mail.';
  };
})();
