/* Animação do "pensando" do Scup: os cinco riscos da Nairbo mudam de forma conforme a ação. */
(function () {
  const NS = 'http://www.w3.org/2000/svg';
  // Cada quadro são 5 riscos [x1, y1, x2, y2] numa grade 24x24. Risco de tamanho zero vira um ponto.
  const dot = (x, y) => [x, y, x, y];
  const ray = (deg, a, b) => { const r = deg * Math.PI / 180, c = Math.cos(r), s = Math.sin(r); return [12 + c * a, 12 + s * a, 12 + c * b, 12 + s * b]; };
  const five = (fn) => [0, 1, 2, 3, 4].map(fn);
  const star = (turn, a, b) => five((i) => ray(turn + i * 72, a, b));
  const ring = (cx, cy, r, turn) => [0, 1, 2, 3].map((i) => { const p = (k) => { const q = turn + k * Math.PI / 2; return [cx + Math.cos(q) * r, cy + Math.sin(q) * r]; }; return [...p(i), ...p(i + 1)]; });
  const lens = (cx, cy) => [...ring(cx, cy, 6, Math.PI / 4), [cx + 4.3, cy + 4.3, cx + 9, cy + 9]];
  const bars = (a, b, c, d) => [[4, 20, 4, a], [9.3, 20, 9.3, b], [14.6, 20, 14.6, c], [20, 20, 20, d], [2, 23, 22, 23]];
  const LOGO = [[3.5, 9.5, 9.5, 3.5], [3, 14, 14, 3], [3, 19, 19, 3], [7, 20, 20, 7], [12, 20.5, 20.5, 12]];

  const SHAPES = {
    think: { every: 620, frames: [LOGO, star(-90, 2, 10), five((i) => dot(...ray(-90 + i * 72 + 36, 8, 8).slice(0, 2))), star(-54, 5, 10), five((i) => [3 + i * 4.5, 12 - (i % 2 ? 6 : 2), 3 + i * 4.5, 12 + (i % 2 ? 6 : 2)])] },
    search: { every: 520, frames: [lens(9, 9), lens(13, 8), lens(12, 13), lens(8, 12)] },
    web: { every: 420, frames: [9, 6, 2, 6].map((w) => [...ring(12, 12, 10, 0), [12, 2, 12 + w - 2, 12]]).map((f, i) => (i % 2 ? [f[0], f[1], f[2], f[3], [2, 12, 22, 12]] : [f[0], f[1], f[2], f[3], [12, 2, 12, 22]])) },
    data: { every: 480, frames: [bars(12, 6, 15, 9), bars(8, 14, 5, 16), bars(15, 9, 11, 3), bars(6, 17, 8, 12)] },
    organize: { every: 700, frames: [[[3, 4, 8, 9], [15, 3, 21, 6], [5, 17, 12, 14], [14, 12, 17, 19], [19, 16, 22, 21]], [[3, 4, 21, 4], [3, 8, 17, 8], [3, 12, 21, 12], [3, 16, 15, 16], [3, 20, 19, 20]]] },
    build: { every: 330, frames: [
      [[3, 5, 8, 5], dot(3, 11), dot(3, 17), [10, 5, 13, 2], dot(10, 5)],
      [[3, 5, 17, 5], dot(3, 11), dot(3, 17), [19, 5, 22, 2], dot(19, 5)],
      [[3, 5, 17, 5], [3, 11, 11, 11], dot(3, 17), [13, 11, 16, 8], dot(13, 11)],
      [[3, 5, 17, 5], [3, 11, 21, 11], dot(3, 17), [20, 11, 23, 8], dot(20, 11)],
      [[3, 5, 17, 5], [3, 11, 21, 11], [3, 17, 14, 17], [16, 17, 19, 14], dot(16, 17)]] },
    file: { every: 560, frames: [[[8, 6, 3, 12], [3, 12, 8, 18], [16, 6, 21, 12], [21, 12, 16, 18], [14, 4, 10, 20]], [[6, 6, 1, 12], [1, 12, 6, 18], [18, 6, 23, 12], [23, 12, 18, 18], [10, 4, 14, 20]]] },
    image: { every: 650, frames: [[[3, 3, 21, 3], [21, 3, 21, 21], [3, 21, 21, 21], [3, 3, 3, 21], dot(15.5, 8.5)], [[3, 18, 9, 11], [9, 11, 14, 16], [14, 16, 17, 13], [17, 13, 21, 18], dot(16, 7)], star(-90, 3, 9)] },
    test: { every: 430, frames: [[[3, 6, 5, 8], [5, 8, 9, 4], [13, 6, 21, 6], dot(5, 17), [13, 17, 21, 17]], [[3, 6, 5, 8], [5, 8, 9, 4], [13, 6, 21, 6], [3, 17, 5, 19], [13, 17, 21, 17]], [[3, 6, 5, 8], [5, 8, 9, 4], [13, 6, 21, 6], [5, 19, 9, 15], [13, 17, 21, 17]]] },
    finish: { every: 520, frames: [star(-90, 7, 11), [[3, 13, 9, 19], [9, 19, 21, 6], dot(4, 5), dot(12, 3), dot(21, 17)], [[3, 13, 9, 19], [9, 19, 21, 6], dot(3, 4), dot(12, 1), dot(22, 18)]] },
    recover: { every: 180, frames: [0, 1, 2, 3, 4, 5, 6, 7].map((k) => five((i) => { const a = (k * 45 + i * 54) * Math.PI / 180, b = a + 0.75; return [12 + Math.cos(a) * 9, 12 + Math.sin(a) * 9, 12 + Math.cos(b) * 9, 12 + Math.sin(b) * 9]; })) },
  };

  const live = new WeakMap();
  const calm = matchMedia('(prefers-reduced-motion: reduce)');
  function make() {
    const svg = document.createElementNS(NS, 'svg');
    svg.setAttribute('class', 'ns-morph'); svg.setAttribute('viewBox', '0 0 24 24'); svg.setAttribute('aria-hidden', 'true');
    const lines = LOGO.map((p) => { const l = document.createElementNS(NS, 'line'); draw(l, p); svg.append(l); return l; });
    live.set(svg, { lines, now: LOGO.map((p) => [...p]), speed: LOGO.map(() => [0, 0, 0, 0]), since: 0, stage: '' });
    wake();
    return svg;
  }
  function draw(l, p) { l.setAttribute('x1', p[0].toFixed(2)); l.setAttribute('y1', p[1].toFixed(2)); l.setAttribute('x2', p[2].toFixed(2)); l.setAttribute('y2', p[3].toFixed(2)); }

  // Um único relógio para todos; dorme quando não há nada na tela.
  let running = false, last = 0, idle = 0;
  function wake() { idle = 0; if (!running) { running = true; last = 0; requestAnimationFrame(tick); } }
  function tick(t) {
    const step = Math.min(2, (t - (last || t)) / 16.7); last = t;
    const all = document.querySelectorAll('.ns-morph');
    idle = all.length ? 0 : idle + 1;
    if (idle > 600) { running = false; return; }
    for (const svg of all) {
      const s = live.get(svg); if (!s || calm.matches) continue;
      const stage = svg.closest('[data-stage]')?.dataset.stage || 'think';
      if (stage !== s.stage) { s.stage = stage; s.since = t; }
      const shape = SHAPES[stage] || SHAPES.think;
      const target = shape.frames[Math.floor((t - s.since) / shape.every) % shape.frames.length];
      s.lines.forEach((line, i) => {
        for (let k = 0; k < 4; k++) { s.speed[i][k] = (s.speed[i][k] + (target[i][k] - s.now[i][k]) * 0.11 * step) * Math.pow(0.66, step); s.now[i][k] += s.speed[i][k] * step; }
        draw(line, s.now[i]);
      });
    }
    requestAnimationFrame(tick);
  }
  window.ScupMorph = make;
})();
