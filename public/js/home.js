/* Página inicial: linhas líquidas, cartões, contato e tema de Natal. */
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
  const drawer = $('#drawer'), menu = $('#menu'), page = $('#page'), tryBox = $('#try');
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
  addEventListener('keydown', (e) => { if (e.key === 'Escape') { tryBox.open = false; if (!drawer.hidden) setMenu(false); } });
  document.addEventListener('click', (e) => { if (!tryBox.contains(e.target) || e.target.closest('#try a')) tryBox.open = false; });

  // A frase de abertura aparece palavra por palavra.
  if (!calm) {
    let i = 0;
    const split = (node) => [...node.childNodes].forEach((child) => {
      if (child.nodeType !== 3) return split(child);
      child.replaceWith(...child.textContent.split(/(\s+)/).map((part) => {
        if (!part.trim()) return document.createTextNode(part);
        const w = document.createElement('span'); w.className = 'w'; w.textContent = part; w.style.animationDelay = (i++ * 45) + 'ms'; return w;
      }));
    });
    split($('#lead'));
  }

  // Carrossel "Saiba mais".
  const track = $('#track'), slides = [...track.children];
  const step = () => slides[1].offsetLeft - slides[0].offsetLeft;
  const index = () => Math.min(slides.length - 1, Math.round(track.scrollLeft / step()));
  const count = () => { const end = track.scrollLeft >= track.scrollWidth - track.clientWidth - 4; const n = end ? slides.length - 1 : index(); $('#count').textContent = `0${n + 1} / 0${slides.length}`; $('#prev').disabled = track.scrollLeft < 4; $('#next').disabled = end; };
  $('#prev').onclick = () => track.scrollBy({ left: -step(), behavior: 'smooth' });
  $('#next').onclick = () => track.scrollBy({ left: step(), behavior: 'smooth' });
  track.addEventListener('scroll', count, { passive: true }); count();

  // Natal: de 1º de dezembro até o Dia de Reis (6 de janeiro).
  const now = new Date();
  if (now.getMonth() === 11 || (now.getMonth() === 0 && now.getDate() <= 6)) {
    const colors = ['#ff3b30', '#ffcc00', '#34c759', '#2f9bff', '#ff7a1a'];
    const box = $('#natal');
    const hang = () => box.replaceChildren(...Array.from({ length: Math.ceil(innerWidth / 48) }, (_, i) => { const b = document.createElement('span'); b.style.setProperty('--c', colors[i % colors.length]); b.style.setProperty('--d', -(i % 3) * 0.53 + 's'); return b; }));
    hang(); addEventListener('resize', hang);
    box.hidden = false; $('#selo').textContent = '🎄 Feliz Natal!'; document.body.classList.add('has-natal');
  }

  // Cartões aparecem ao rolar e acendem sob o ponteiro.
  const seen = new IntersectionObserver((list) => list.forEach((e) => { if (e.isIntersecting) { e.target.classList.add('in'); seen.unobserve(e.target); } }), { threshold: 0.15 });
  $$('.rv, .slide').forEach((el) => seen.observe(el));

  // Início e contato
  function route() {
    const hash = location.hash.slice(1), view = hash === 'fale-conosco' ? hash : 'home';
    $$('[data-view]').forEach((m) => { m.hidden = m.dataset.view !== view; });
    const el = view === 'home' && hash && document.getElementById(hash);
    if (el) el.scrollIntoView(); else scrollTo(0, 0);
  }
  addEventListener('hashchange', route); if (location.hash) route();

  if (!store('ck')) setTimeout(() => { $('#ckb').hidden = false; }, 2500);
  $('#ckok').onclick = () => { $('#ckb').hidden = true; store('ck', '1'); };
  $('#csend').onclick = () => {
    const n = $('#cn').value.trim(), e = $('#ce').value.trim(), m = $('#cm').value.trim(), s = $('#cs').value, st = $('#cst');
    if (!n || !/\S+@\S+\.\S+/.test(e) || !m) { st.textContent = 'Preencha o nome, um e-mail válido e a mensagem.'; return; }
    location.href = `mailto:nairboinc@gmail.com?subject=${encodeURIComponent('Contato pelo site: ' + s)}&body=${encodeURIComponent(`Nome: ${n}\nE-mail: ${e}\nAssunto: ${s}\n\n${m}`)}`;
    st.textContent = 'Abrindo o seu app de e-mail.';
  };
})();
