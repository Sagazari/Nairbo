/* Vidro líquido de verdade: uma lente que refrata o fundo (WebGL), arrastável com o dedo. */
(function () {
  const stage = document.getElementById('stage'), handle = document.getElementById('lens');
  if (!stage || !handle) return;
  const cv = stage.querySelector('canvas'), art = document.createElement('canvas'), a = art.getContext('2d');
  const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const gl = cv.getContext('webgl', { antialias: true, premultipliedAlpha: false });
  const PATHS = [[444, 977, 989, 438], [390, 1315, 1305, 409], [355, 1654, 1641, 356], [698, 1610, 1606, 683], [1016, 1562, 1564, 1000]];
  let W = 0, H = 0, D = 1, lx = 0.5, ly = 0.56, tx = 0.5, ty = 0.56, held = false, visible = true, prog, loc = {};

  // O fundo: os cinco riscos da marca e uma página tipográfica, para a refração aparecer.
  function paintArt(t) {
    const dark = document.documentElement.dataset.theme === 'dark';
    a.setTransform(D, 0, 0, D, 0, 0);
    a.fillStyle = dark ? '#1f1e1d' : '#e8e4da'; a.fillRect(0, 0, W, H);
    a.strokeStyle = dark ? 'rgba(250,249,245,.09)' : 'rgba(20,20,19,.1)'; a.lineWidth = 1;
    for (let y = 26; y < H; y += 26) { a.beginPath(); a.moveTo(0, y + .5); a.lineTo(W, y + .5); a.stroke(); }
    a.fillStyle = dark ? '#faf9f5' : '#141413';
    a.font = `600 ${Math.min(64, W * 0.17)}px "Serif Nb", Georgia, serif`;
    a.fillText('Nairbo', 22, 66);
    a.font = `italic 400 ${Math.min(26, W * 0.068)}px "Serif Nb", Georgia, serif`;
    a.fillText('com calma, tudo cabe.', 24, 98);
    const k = Math.min(W * 0.9, H * 0.78) / 1300;
    a.lineCap = 'round'; a.lineWidth = 105 * k; a.strokeStyle = '#d9571c';
    a.save(); a.translate(W * 0.54 - 998 * k, H * 0.64 - 1005 * k);
    PATHS.forEach(([x1, y1, x2, y2], i) => {
      const s = calm ? 0 : Math.sin(t / 1500 + i * 0.9) * 46;
      a.beginPath(); a.moveTo((x1 + s) * k, (y1 - s) * k); a.lineTo((x2 + s) * k, (y2 - s) * k); a.stroke();
    });
    a.restore();
  }

  const FS = `precision highp float;
  uniform sampler2D tex; uniform vec2 res, c, half_; uniform float r, d;
  float box(vec2 p){ vec2 q = abs(p) - half_ + r; return length(max(q, 0.)) + min(max(q.x, q.y), 0.) - r; }
  vec3 at(vec2 p){ return texture2D(tex, clamp(p / res, 0.001, 0.999)).rgb; }
  void main(){
    vec2 px = vec2(gl_FragCoord.x, res.y - gl_FragCoord.y), p = px - c;
    float s = box(p);
    vec3 col = at(px);
    col *= 1. - .22 * smoothstep(34. * d, 0., box(p - vec2(0., 14. * d))) * step(0., s);
    if (s < 1.) {
      vec2 n = normalize(vec2(box(p + vec2(1., 0.)) - box(p - vec2(1., 0.)), box(p + vec2(0., 1.)) - box(p - vec2(0., 1.))) + 1e-5);
      float bevel = 34. * d, e = clamp(-s / bevel, 0., 1.), bend = pow(1. - e, 2.);
      vec2 base = c + p * .9, off = -n * bend * 58. * d;
      vec3 g = vec3(at(base + off * 1.16).r, at(base + off).g, at(base + off * .84).b);
      for (int i = 0; i < 4; i++) { float q = float(i) * 1.5708 + .78; g += at(base + off + vec2(cos(q), sin(q)) * 1.6 * d); }
      vec3 soft = (g - vec3(at(base + off * 1.16).r, at(base + off).g, at(base + off * .84).b)) / 4.;
      g = mix(vec3(at(base + off * 1.16).r, at(base + off).g, at(base + off * .84).b), soft, .5);
      float light = dot(n, normalize(vec2(-.6, -.8)));
      g += pow(bend, 3.) * (.55 * pow(max(light, 0.), 2.) + .32 * pow(max(-light, 0.), 3.) + .06);
      g += .28 * smoothstep(2.2 * d, 0., abs(s + 1.2 * d));
      g = mix(g, vec3(1.), .07);
      col = mix(col, g, smoothstep(1., -1., s));
    }
    gl_FragColor = vec4(col, 1.);
  }`;

  function setup() {
    const sh = (type, src) => { const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s); return s; };
    prog = gl.createProgram();
    gl.attachShader(prog, sh(gl.VERTEX_SHADER, 'attribute vec2 v; void main(){ gl_Position = vec4(v, 0., 1.); }'));
    gl.attachShader(prog, sh(gl.FRAGMENT_SHADER, FS)); gl.linkProgram(prog);
    if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) return false;
    gl.useProgram(prog);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    const v = gl.getAttribLocation(prog, 'v'); gl.enableVertexAttribArray(v); gl.vertexAttribPointer(v, 2, gl.FLOAT, false, 0, 0);
    gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
    [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T].forEach((k) => gl.texParameteri(gl.TEXTURE_2D, k, gl.CLAMP_TO_EDGE));
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    ['res', 'c', 'half_', 'r', 'd'].forEach((n) => { loc[n] = gl.getUniformLocation(prog, n); });
    return true;
  }
  const real = gl && setup();
  if (!real) { stage.classList.add('flat'); cv.replaceWith(art); }

  function size() {
    D = Math.min(2, devicePixelRatio || 1); W = stage.clientWidth; H = stage.clientHeight;
    art.width = cv.width = Math.round(W * D); art.height = cv.height = Math.round(H * D);
    if (real) gl.viewport(0, 0, cv.width, cv.height);
    frame(performance.now());
  }
  function frame(t) {
    if (!W) return;
    if (!held && !calm) { tx = 0.5 + Math.sin(t / 2300) * 0.11; ty = 0.57 + Math.sin(t / 1700) * 0.09; }
    lx += (tx - lx) * 0.1; ly += (ty - ly) * 0.1;
    const hw = handle.offsetWidth / 2, hh = handle.offsetHeight / 2;
    const x = Math.max(hw, Math.min(W - hw, lx * W)), y = Math.max(hh, Math.min(H - hh, ly * H));
    handle.style.transform = `translate(${x - hw}px, ${y - hh}px)`;
    paintArt(t);
    if (!real) return;
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, art);
    gl.uniform2f(loc.res, cv.width, cv.height); gl.uniform2f(loc.c, x * D, y * D);
    gl.uniform2f(loc.half_, hw * D, hh * D); gl.uniform1f(loc.r, 38 * D); gl.uniform1f(loc.d, D);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  }
  let ox = 0, oy = 0;
  handle.addEventListener('pointerdown', (e) => { held = true; handle.setPointerCapture(e.pointerId); const r = handle.getBoundingClientRect(); ox = e.clientX - r.left - r.width / 2; oy = e.clientY - r.top - r.height / 2; });
  handle.addEventListener('pointermove', (e) => { if (!held) return; const r = stage.getBoundingClientRect(); tx = (e.clientX - r.left - ox) / W; ty = (e.clientY - r.top - oy) / H; if (calm) { lx = tx; ly = ty; frame(0); } });
  handle.addEventListener('pointerup', () => { held = false; }); handle.addEventListener('pointercancel', () => { held = false; });

  new ResizeObserver(size).observe(stage);
  new IntersectionObserver((e) => { visible = e[0].isIntersecting; }).observe(stage);
  new MutationObserver(() => frame(performance.now())).observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });
  document.fonts && document.fonts.ready.then(() => frame(performance.now()));
  if (!calm) (function loop(t) { if (visible) frame(t || 0); requestAnimationFrame(loop); })();
})();
