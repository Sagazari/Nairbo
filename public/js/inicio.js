/* Página inicial: fita animada, menu, tema, contato e aviso de cookies. */
(function () {
  const $ = (s) => document.querySelector(s);
  const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const store = (k, v) => { try { if (v === undefined) return localStorage.getItem(k); localStorage.setItem(k, v); } catch { return null; } };
  $('#y').textContent = new Date().getFullYear();

  const root = document.documentElement;
  root.dataset.theme = store('nb.theme') || (matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light');

  const burger = $('#burger'), drawer = $('#drawer');
  const setMenu = (open) => { drawer.hidden = !open; burger.setAttribute('aria-expanded', String(open)); root.style.overflow = open ? 'hidden' : ''; };
  burger.onclick = () => setMenu(drawer.hidden);
  drawer.addEventListener('click', (e) => { if (e.target.closest('a')) setMenu(false); });
  addEventListener('keydown', (e) => { if (e.key === 'Escape') setMenu(false); });
  document.querySelectorAll('[data-tema]').forEach((b) => { b.onclick = () => { root.dataset.theme = root.dataset.theme === 'dark' ? 'light' : 'dark'; store('nb.theme', root.dataset.theme); setMenu(false); }; });

  // Fita dobrada atrás do título, em tons do laranja da marca.
  const cv = $('#fita'), g = cv.getContext('2d');
  let w = 0, h = 0, on = true;
  const size = () => { const r = Math.min(devicePixelRatio || 1, 2); w = cv.clientWidth; h = cv.clientHeight; cv.width = w * r; cv.height = h * r; g.setTransform(r, 0, 0, r, 0, 0); };
  const draw = (ms) => {
    const t = ms / 4200;
    g.clearRect(0, 0, w, h);
    const narrow = w < 700, n = 90;
    for (let i = 0; i < n; i++) {
      const u = i / n;
      // Cada fio vai do topo direito para baixo; a torção junta e abre o feixe.
      const twist = Math.sin(u * 3.1 + t) * 60;
      const x0 = w * (narrow ? 0.42 : 0.52) + u * w * 0.75;
      g.beginPath();
      g.moveTo(x0, -20);
      g.bezierCurveTo(x0 - w * 0.06 + twist, h * 0.28, w * (narrow ? 1.25 : 0.98) - u * w * 0.34 - twist, h * 0.42, w * (narrow ? 0.62 : 0.6) + u * w * 0.3 + Math.sin(t + u * 5) * 26, h + 20);
      g.strokeStyle = `hsla(${6 + u * 36 + Math.sin(t + u * 4) * 5}, 94%, ${56 + Math.sin(u * 9 - t * 2) * 12}%, ${(narrow ? 0.3 : 0.55) * Math.sin(Math.PI * (u * 0.86 + 0.07))})`;
      g.lineWidth = w * 0.012 + 7;
      g.stroke();
    }
  };
  const loop = (ms) => { if (on) draw(ms); requestAnimationFrame(loop); };
  size(); draw(0);
  addEventListener('resize', () => { size(); draw(performance.now()); });
  new IntersectionObserver((e) => { on = e[0].isIntersecting; }).observe(cv);
  if (!calm) requestAnimationFrame(loop);

  function route() {
    const hash = location.hash.slice(1), view = hash === 'fale-conosco' ? hash : 'home';
    document.querySelectorAll('[data-view]').forEach((m) => { m.hidden = m.dataset.view !== view; });
    const el = view === 'home' && hash && document.getElementById(hash);
    if (el) el.scrollIntoView(); else if (hash) scrollTo(0, 0);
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
