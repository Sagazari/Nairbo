/* Efeitos da Nairbo: troca de tema "contaminando" a tela, botões e ícones animados. */
(function () {
  const calm = matchMedia('(prefers-reduced-motion: reduce)');
  const root = document.documentElement;
  const year = document.getElementById('year');
  if (year) year.textContent = new Date().getFullYear();
  let last = { x: innerWidth - 40, y: 40 };
  addEventListener('pointerdown', (e) => { last = { x: e.clientX, y: e.clientY }; }, true);

  // O tema novo nasce no dedo e se espalha em manchas até tomar a tela inteira.
  window.nbInfect = function (apply) {
    if (!document.startViewTransition || calm.matches) return apply();
    const w = innerWidth, h = innerHeight, far = Math.hypot(w, h), { x, y } = last;
    let seed = 7;
    const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    const spots = [{ x, y, at: 0, r: far * 0.55 }];
    for (let i = 0; i < 42; i++) { // grade com desvio: garante que não sobra buraco no final
      const px = ((i % 6) + 0.15 + rnd() * 0.7) * (w / 6), py = (Math.floor(i / 6) + 0.15 + rnd() * 0.7) * (h / 7);
      spots.push({ x: px, y: py, at: Math.min(0.62, Math.hypot(px - x, py - y) / far * 0.6 + rnd() * 0.1), r: Math.max(w / 6, h / 7) * (1.05 + rnd() * 0.3) });
      spots.push({ x: px + (rnd() - 0.5) * 120, y: py + (rnd() - 0.5) * 120, at: Math.min(0.55, Math.hypot(px - x, py - y) / far * 0.55), r: 14 + rnd() * 26 });
    }
    // Borda irregular com "veias", para o branco parecer que está corroendo o preto.
    spots.forEach((s) => { s.edge = Array.from({ length: 22 }, (_, i) => { const a = i / 22 * Math.PI * 2; return [Math.cos(a), Math.sin(a), i % 2 && rnd() > 0.72 ? 1.35 + rnd() * 0.5 : 0.78 + rnd() * 0.42]; }); });
    const frame = (t) => ({ offset: t, clipPath: `path("${spots.map((s) => {
      const k = Math.max(0, Math.min(1, (t - s.at) / (1 - s.at))), r = Math.max(0.01, s.r * Math.pow(k, 0.8));
      return 'M' + s.edge.map(([cos, sin, f]) => `${(s.x + cos * f * r).toFixed(1)} ${(s.y + sin * f * r).toFixed(1)}`).join('L') + 'z';
    }).join('')}")` });
    const vt = document.startViewTransition(apply);
    vt.ready.then(() => root.animate([0, 0.15, 0.3, 0.45, 0.6, 0.75, 0.88, 1].map(frame), { duration: 1100, easing: 'linear', fill: 'both', pseudoElement: '::view-transition-new(root)' })).catch(() => {});
  };

  // Onda no toque, onde o botão ainda não tem uma.
  document.addEventListener('pointerdown', (e) => {
    const b = e.target.closest && e.target.closest('.btn, .icon-btn, .idea, .suggest, .sl-tab');
    if (!b || calm.matches || b.classList.contains('rip-host')) return;
    const r = b.getBoundingClientRect(), d = Math.max(r.width, r.height) * 2.2, s = document.createElement('span');
    s.className = 'fx-ripple';
    s.style.width = s.style.height = d + 'px';
    s.style.left = e.clientX - r.left - d / 2 + 'px';
    s.style.top = e.clientY - r.top - d / 2 + 'px';
    if (getComputedStyle(b).position === 'static') b.style.position = 'relative';
    b.classList.add('fx-clip'); b.append(s);
    s.addEventListener('animationend', () => s.remove());
  });

  // Ícone reage ao clique (sino balança, avião decola, lixeira treme...).
  document.addEventListener('click', (e) => {
    const b = e.target.closest && e.target.closest('button, a');
    if (!b || !b.querySelector('.icon')) return;
    b.classList.remove('fx-tap'); void b.offsetWidth; b.classList.add('fx-tap');
    setTimeout(() => b.classList.remove('fx-tap'), 700);
  });

  // Botão magnético e luz que segue o ponteiro (só com mouse).
  if (matchMedia('(hover: hover) and (pointer: fine)').matches) {
    document.addEventListener('pointermove', (e) => {
      const b = e.target.closest && e.target.closest('.btn, .glass');
      if (!b) return;
      const r = b.getBoundingClientRect();
      b.style.setProperty('--px', e.clientX - r.left + 'px');
      b.style.setProperty('--py', e.clientY - r.top + 'px');
      if (b.classList.contains('magnet') && !calm.matches) b.style.translate = `${(e.clientX - r.left - r.width / 2) * 0.18}px ${(e.clientY - r.top - r.height / 2) * 0.28}px`;
    }, { passive: true });
    document.addEventListener('pointerout', (e) => { const b = e.target.closest && e.target.closest('.magnet'); if (b && !b.contains(e.relatedTarget)) b.style.translate = ''; });
  }
})();
