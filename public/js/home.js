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
  const drawer = $('#drawer'), menu = $('#menu'), shade = $('#shade');
  const setMenu = (open) => { document.body.classList.toggle('open', open); drawer.inert = !open; shade.hidden = !open; menu.setAttribute('aria-expanded', String(open)); };
  menu.onclick = () => setMenu(true);
  shade.onclick = () => setMenu(false);
  drawer.onclick = (e) => { if (e.target.closest('a')) setMenu(false); };
  addEventListener('keydown', (e) => { if (e.key === 'Escape') setMenu(false); });
  $('#tg').onclick = () => { const r = document.documentElement, n = r.dataset.theme === 'dark' ? 'light' : 'dark'; store('nb.theme', n); const apply = () => { r.dataset.theme = n; }; window.nbInfect ? window.nbInfect(apply) : apply(); };

  // O que a pessoa escrever aqui fica esperando no Scup depois de entrar.
  const msg = $('#msg');
  const send = () => { const t = msg.value.trim(); if (!t) return msg.focus(); try { sessionStorage.setItem('nb.rascunho', t); } catch { /* sem armazenamento */ } location.href = '/entrar#criar'; };
  $('#ask').onsubmit = (e) => { e.preventDefault(); send(); };
  msg.addEventListener('keydown', (e) => { if (e.key === 'Enter' && !e.shiftKey && !e.isComposing) { e.preventDefault(); send(); } });
  msg.addEventListener('input', () => { msg.style.height = 'auto'; msg.style.height = Math.min(140, msg.scrollHeight) + 'px'; });
  $('#note-x').onclick = () => { $('#note').hidden = true; };

  // Modelo e potência: a escolha segue junto para o Scup depois de entrar.
  const MODELS = [['atrium', 'Atrium 1', 'Raciocínio rápido para respostas imediatas', 'low'], ['moud', 'Moud 1', 'Equilíbrio entre velocidade e capacidade', 'medium'], ['fathic', 'Fathic 0.1', 'Raciocínio profundo para tarefas complexas', 'high']];
  const EFFORTS = [['low', 'Baixo', 'Respostas rápidas, com pouco raciocínio.'], ['medium', 'Médio', 'Equilíbrio entre velocidade e cuidado.'], ['high', 'Alto', 'Pensa mais antes de responder.'], ['xhigh', 'Extra alto', 'Raciocínio extenso para tarefas difíceis.'], ['max', 'Máximo', 'O máximo de raciocínio. Pode demorar mais.']];
  let model = 'atrium', effort = 'low', chosen = false;
  const pick = $('#pick'), opens = [$('#m-btn'), $('#e-btn')];
  const el = (tag, attrs, ...kids) => { const n = document.createElement(tag); Object.entries(attrs).forEach(([k, v]) => n.setAttribute(k, v)); n.append(...kids); return n; };
  const keep = () => { try { sessionStorage.setItem('nb.modelo', model); sessionStorage.setItem('nb.esforco', effort); } catch { /* sem armazenamento */ } };
  const modelButtons = MODELS.map(([id, name, hint, def]) => {
    const b = el('button', { type: 'button', role: 'radio', class: 'opt' }, el('img', { src: `/assets/modelos/${id}.jpg`, alt: '', loading: 'lazy' }), el('span', {}, el('b', {}, name), el('small', {}, hint)));
    b.onclick = () => { model = id; if (!chosen) effort = def; keep(); paint(); };
    return b;
  });
  const effortButtons = EFFORTS.map(([id, name]) => { const b = el('button', { type: 'button', role: 'radio' }, name); b.onclick = () => { effort = id; chosen = true; keep(); paint(); }; return b; });
  $('#models').append(...modelButtons); $('#steps').append(...effortButtons);
  function paint() {
    const at = EFFORTS.findIndex((e) => e[0] === effort);
    modelButtons.forEach((b, i) => b.setAttribute('aria-checked', String(MODELS[i][0] === model)));
    effortButtons.forEach((b, i) => { b.setAttribute('aria-checked', String(i === at)); b.classList.toggle('fill', i <= at); });
    [...$('#e-meter').children].forEach((bar, i) => bar.classList.toggle('on', i <= at));
    $('#m-dot').className = 'dot ' + model; $('#m-name').textContent = MODELS.find((m) => m[0] === model)[1];
    $('#e-name').textContent = $('#e-title').textContent = EFFORTS[at][1]; $('#e-hint').textContent = EFFORTS[at][2];
  }
  const openPick = (open) => { pick.hidden = !open; opens.forEach((b) => b.setAttribute('aria-expanded', String(open))); };
  opens.forEach((b) => { b.onclick = () => openPick(pick.hidden); });
  document.addEventListener('click', (e) => { if (!pick.hidden && !e.target.closest('#pick, #m-btn, #e-btn')) openPick(false); });
  addEventListener('keydown', (e) => { if (e.key === 'Escape') openPick(false); });
  paint();

  // Natal: de 1º de dezembro até o Dia de Reis (6 de janeiro).
  const now = new Date();
  if (now.getMonth() === 11 || (now.getMonth() === 0 && now.getDate() <= 6)) {
    const colors = ['#ff3b30', '#ffcc00', '#34c759', '#2f9bff', '#ff7a1a'];
    const box = $('#natal');
    const hang = () => box.replaceChildren(...Array.from({ length: Math.ceil(innerWidth / 48) }, (_, i) => { const b = document.createElement('span'); b.style.setProperty('--c', colors[i % colors.length]); b.style.setProperty('--d', -(i % 3) * 0.53 + 's'); return b; }));
    hang(); addEventListener('resize', hang);
    box.hidden = false; $('#feliz').hidden = false; document.body.classList.add('has-natal');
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
        let y = hgt * 0.68 + Math.sin(k * 5 + t / 1900 + i * 0.14) * 70 * Math.sin(k * Math.PI + 0.3) + Math.sin(k * 11 - t / 1300 + i * 0.22) * 22 + (i - 13) * 6 * Math.cos(k * 4 + t / 2600);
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
  $$('.card').forEach((c) => c.addEventListener('pointermove', (e) => { const r = c.getBoundingClientRect(); c.style.setProperty('--x', e.clientX - r.left + 'px'); c.style.setProperty('--y', e.clientY - r.top + 'px'); }));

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
