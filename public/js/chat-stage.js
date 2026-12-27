/* O "palco" do chat: logo que se desenha, brilho que respira e linhas líquidas. */
(function () {
  const NS = 'http://www.w3.org/2000/svg';
  const PATHS = ['M444 977L989 438', 'M390 1315L1305 409', 'M355 1654L1641 356', 'M698 1610L1606 683', 'M1016 1562L1564 1000'];
  function mark() {
    const svg = document.createElementNS(NS, 'svg');
    svg.setAttribute('class', 'cs-mark'); svg.setAttribute('viewBox', '289 289 1418 1418'); svg.setAttribute('aria-hidden', 'true');
    PATHS.forEach((d, i) => { const p = document.createElementNS(NS, 'path'); p.setAttribute('d', d); p.setAttribute('pathLength', '1'); p.style.setProperty('--i', i); svg.append(p); });
    return svg;
  }
  function liquid() {
    const cv = document.createElement('canvas'); cv.className = 'cs-liquid'; cv.setAttribute('aria-hidden', 'true');
    const g = cv.getContext('2d'), calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
    let w = 0, h = 0, mx = -999, my = -999, born = false;
    const mouse = matchMedia('(pointer: fine)').matches; // no toque o desvio ficava preso
    if (mouse) addEventListener('pointermove', move, { passive: true });
    function move(e) { const r = cv.getBoundingClientRect(); mx = e.clientX - r.left; my = e.clientY - r.top; }
    (function loop(t) {
      if (!cv.isConnected) { if (born) return removeEventListener('pointermove', move); return requestAnimationFrame(loop); }
      born = true;
      // Encosta o desenho nas bordas da tela, qualquer que seja a margem da página.
      const box = cv.parentElement.getBoundingClientRect(), wide = document.documentElement.clientWidth;
      const left = `${-box.left}px`, width = `${wide}px`, bottom = `${-Math.max(0, innerHeight - box.bottom - scrollY)}px`;
      if (cv.style.width !== width || cv.style.left !== left || cv.style.bottom !== bottom) Object.assign(cv.style, { left, width, bottom });
      if (cv.clientWidth !== w || cv.clientHeight !== h) { const d = Math.min(2, devicePixelRatio || 1); w = cv.clientWidth; h = cv.clientHeight; cv.width = w * d; cv.height = h * d; g.setTransform(d, 0, 0, d, 0, 0); }
      g.clearRect(0, 0, w, h);
      const grad = g.createLinearGradient(0, 0, w, 0);
      grad.addColorStop(0, '#2f6bff'); grad.addColorStop(0.45, '#7b55f0'); grad.addColorStop(0.75, '#ec5003'); grad.addColorStop(1, '#ffad33');
      g.strokeStyle = grad; g.lineWidth = 1.2;
      for (let i = 0; i < 26; i++) {
        g.globalAlpha = 0.12 + 0.45 * Math.sin((i / 25) * Math.PI);
        g.beginPath();
        for (let x = -10; x <= w + 10; x += 10) {
          const k = x / (w || 1);
          let y = h * 0.62 + Math.sin(k * 5 + t / 1900 + i * 0.14) * 70 * Math.sin(k * Math.PI + 0.3) + Math.sin(k * 11 - t / 1300 + i * 0.22) * 22 + (i - 13) * 6 * Math.cos(k * 4 + t / 2600);
          const dist = Math.hypot(x - mx, y - my);
          if (dist < 160) y += (y - my) / (dist || 1) * (160 - dist) * 0.35;
          x === -10 ? g.moveTo(x, y) : g.lineTo(x, y);
        }
        g.stroke();
      }
      if (!calm) requestAnimationFrame(loop);
    })(0);
    return cv;
  }
  window.ChatStage = { mark, liquid };
})();
