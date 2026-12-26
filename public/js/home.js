/* Página inicial: linhas líquidas, cartões, contato e tema de Natal. */
(function () {
  const $ = (s) => document.querySelector(s), $$ = (s) => [...document.querySelectorAll(s)];
  const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const store = (k, v) => { try { if (v === undefined) return localStorage.getItem(k); localStorage.setItem(k, v); } catch { return null; } };
  $('#y').textContent = new Date().getFullYear();
  // A política de segurança do site bloqueia style="" no HTML; por isso as variáveis vêm em data-css.
  $$('[data-css]').forEach((el) => { el.style.cssText = el.dataset.css; });

  // Tema: escuro por padrão; respeita a escolha já feita.
  document.documentElement.dataset.theme = store('nb.theme') === 'light' ? 'light' : 'dark';
  $('#tg').onclick = () => { const n = document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark'; store('nb.theme', n); const apply = () => { document.documentElement.dataset.theme = n; }; window.nbInfect ? window.nbInfect(apply) : apply(); };

  // Menu do celular: abre por cima, sem empurrar a página.
  const menu = $('#menu'), sheet = $('#sheet'), nav = $('#nav');
  const setMenu = (open) => { sheet.hidden = !open; sheet.classList.toggle('high', !nav.classList.contains('stuck')); menu.setAttribute('aria-expanded', String(open)); };
  menu.onclick = () => setMenu(sheet.hidden);
  addEventListener('keydown', (e) => { if (e.key === 'Escape') setMenu(false); });
  document.addEventListener('click', (e) => { if (!sheet.hidden && !e.target.closest('#menu') && (!e.target.closest('#sheet') || e.target.closest('a'))) setMenu(false); });
  addEventListener('scroll', () => nav.classList.toggle('stuck', scrollY > 30), { passive: true });

  // Natal: de 1º de dezembro até o Dia de Reis (6 de janeiro).
  const now = new Date();
  if (now.getMonth() === 11 || (now.getMonth() === 0 && now.getDate() <= 6)) {
    const colors = ['#ff3b30', '#ffcc00', '#34c759', '#2f9bff', '#ff7a1a'];
    const box = $('#natal');
    const hang = () => box.replaceChildren(...Array.from({ length: Math.ceil(innerWidth / 48) }, (_, i) => { const b = document.createElement('span'); b.style.setProperty('--c', colors[i % colors.length]); b.style.setProperty('--d', -(i % 3) * 0.53 + 's'); return b; }));
    hang(); addEventListener('resize', hang);
    box.hidden = false; $('#selo').textContent = '🎄 Feliz Natal!'; document.body.classList.add('has-natal');
  }

  // Linhas líquidas: várias ondas que respiram e desviam do ponteiro.
  const cv = $('#liquid'), g = cv.getContext('2d');
  let w = 0, hgt = 0, mx = -999, my = -999, visible = true;
  function size() { const d = Math.min(2, devicePixelRatio || 1); w = cv.clientWidth; hgt = cv.clientHeight; cv.width = w * d; cv.height = hgt * d; g.setTransform(d, 0, 0, d, 0, 0); if (calm) draw(0); }
  function draw(t) {
    g.clearRect(0, 0, w, hgt);
    const grad = g.createLinearGradient(0, 0, w, 0);
    grad.addColorStop(0, '#2f6bff'); grad.addColorStop(0.45, '#7b55f0'); grad.addColorStop(0.75, '#ec5003'); grad.addColorStop(1, '#ffad33');
    g.strokeStyle = grad; g.lineWidth = 1.2;
    for (let i = 0; i < 26; i++) {
      g.globalAlpha = 0.12 + 0.45 * Math.sin((i / 25) * Math.PI);
      g.beginPath();
      for (let x = -10; x <= w + 10; x += 10) {
        const k = x / w;
        let y = hgt * 0.62 + Math.sin(k * 5 + t / 1900 + i * 0.14) * 70 * Math.sin(k * Math.PI + 0.3) + Math.sin(k * 11 - t / 1300 + i * 0.22) * 22 + (i - 13) * 6 * Math.cos(k * 4 + t / 2600);
        const dist = Math.hypot(x - mx, y - my);
        if (dist < 160) y += (y - my) / (dist || 1) * (160 - dist) * 0.35;
        x === -10 ? g.moveTo(x, y) : g.lineTo(x, y);
      }
      g.stroke();
    }
    g.globalAlpha = 1;
  }
  addEventListener('resize', size); size();
  $('#inicio').addEventListener('pointermove', (e) => { const r = cv.getBoundingClientRect(); mx = e.clientX - r.left; my = e.clientY - r.top; }, { passive: true });
  $('#inicio').addEventListener('pointerleave', () => { mx = my = -999; });
  new IntersectionObserver((e) => { visible = e[0].isIntersecting; }).observe(cv);
  if (!calm) (function loop(t) { if (visible) draw(t || 0); requestAnimationFrame(loop); })();

  // Cartões aparecem ao rolar e acendem sob o ponteiro.
  const seen = new IntersectionObserver((list) => list.forEach((e) => { if (e.isIntersecting) { e.target.classList.add('in'); seen.unobserve(e.target); } }), { threshold: 0.15 });
  $$('.rv').forEach((el) => seen.observe(el));

  // Início e contato
  function route() {
    const hash = location.hash.slice(1), view = hash === 'fale-conosco' ? hash : 'home';
    $$('[data-view]').forEach((m) => { m.hidden = m.dataset.view !== view; });
    const el = view === 'home' && hash && document.getElementById(hash);
    if (el) el.scrollIntoView(); else scrollTo(0, 0);
    if (view === 'home') size();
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
