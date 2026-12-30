/* Nairbo Calls: chamada em tela cheia (LiveKit) com câmera, tela compartilhada, minimizar para navegar e notificação de controle. */
(function () {
  'use strict';
  const NS = 'http://www.w3.org/2000/svg';
  const h = (tag, attrs = {}, ...kids) => {
    const el = document.createElement(tag);
    for (const [k, v] of Object.entries(attrs)) {
      if (k === 'class') el.className = v; else if (k === 'text') el.textContent = v;
      else if (k.startsWith('on')) el.addEventListener(k.slice(2).toLowerCase(), v);
      else if (v !== null && v !== undefined && v !== false) el.setAttribute(k, String(v));
    }
    kids.flat().filter((c) => c !== null && c !== undefined && c !== false).forEach((c) => el.append(c.nodeType ? c : document.createTextNode(String(c))));
    return el;
  };

  // ---- ícones (traço único, mesmo estilo) ----
  const ICONS = {
    mic: '<path d="M12 2a3 3 0 0 0-3 3v7a3 3 0 0 0 6 0V5a3 3 0 0 0-3-3Z"/><path d="M19 10v2a7 7 0 0 1-14 0v-2"/><path d="M12 19v3"/>',
    micOff: '<path d="M2 2l20 20"/><path d="M9 9v3a3 3 0 0 0 5.1 2.1"/><path d="M15 9.3V5a3 3 0 0 0-5.7-1.3"/><path d="M19 10v2a7 7 0 0 1-.9 3.4"/><path d="M5 10v2a7 7 0 0 0 11.5 5.4"/><path d="M12 19v3"/>',
    video: '<path d="m16 13 5.2 3.5a.5.5 0 0 0 .8-.4V7.9a.5.5 0 0 0-.8-.4L16 11"/><rect x="2" y="6" width="14" height="12" rx="2"/>',
    videoOff: '<path d="M2 2l20 20"/><path d="M10.7 6H14a2 2 0 0 1 2 2v3.3"/><path d="m22 8-6 4 4.7 3.1a.5.5 0 0 0 .8-.4V8.4"/><path d="M16 16a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2"/>',
    flip: '<path d="M11 19H4a2 2 0 0 1-2-2V7a2 2 0 0 1 2-2h5"/><path d="M13 5h7a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2h-5"/><circle cx="12" cy="12" r="3"/><path d="m18 22-3-3 3-3"/><path d="m6 2 3 3-3 3"/>',
    screen: '<rect x="2" y="3" width="20" height="14" rx="2"/><path d="M12 21v-4M8 21h8"/><path d="m9 10 3-3 3 3"/><path d="M12 13V7"/>',
    stop: '<rect x="2" y="3" width="20" height="14" rx="2"/><path d="M12 21v-4M8 21h8"/><rect x="9" y="7" width="6" height="6" rx="1"/>',
    speaker: '<path d="M11 5 6 9H3v6h3l5 4V5Z"/><path d="M15.5 8.5a5 5 0 0 1 0 7"/><path d="M18.5 5.5a9 9 0 0 1 0 13"/>',
    hangup: '<path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6 19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72 12.84 12.84 0 0 0 .7 2.81 2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45 12.84 12.84 0 0 0 2.81.7A2 2 0 0 1 22 16.92z"/>',
    down: '<path d="m6 9 6 6 6-6"/>',
    expand: '<path d="M15 3h6v6M9 21H3v-6M21 3l-7 7M3 21l7-7"/>',
    users: '<path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M22 21v-2a4 4 0 0 0-3-3.9M16 3.1a4 4 0 0 1 0 7.8"/>',
  };
  const icon = (name, cls = 'nbc-i') => { const s = document.createElementNS(NS, 'svg'); s.setAttribute('viewBox', '0 0 24 24'); s.setAttribute('aria-hidden', 'true'); s.setAttribute('class', cls); s.setAttribute('fill', 'none'); s.setAttribute('stroke', 'currentColor'); s.setAttribute('stroke-width', '1.9'); s.setAttribute('stroke-linecap', 'round'); s.setAttribute('stroke-linejoin', 'round'); s.innerHTML = ICONS[name] || ''; return s; };

  // Selo azul de verificado (usado nas mensagens, membros e chamadas).
  const badge = () => {
    const pts = []; for (let i = 0; i < 16; i++) { const r = i % 2 ? 9.1 : 11; const a = (Math.PI * 2 * i) / 16 - Math.PI / 2; pts.push((12 + r * Math.cos(a)).toFixed(2) + ',' + (12 + r * Math.sin(a)).toFixed(2)); }
    const s = document.createElementNS(NS, 'svg'); s.setAttribute('viewBox', '0 0 24 24'); s.setAttribute('class', 'verify-badge'); s.setAttribute('role', 'img'); s.setAttribute('aria-label', 'Verificado'); s.innerHTML = '<title>Verificado</title><polygon points="' + pts.join(' ') + '" fill="#1d9bf0" stroke="#1d9bf0" stroke-width="1.6" stroke-linejoin="round"/><path d="m7.6 12.3 3 3 5.9-6.3" fill="none" stroke="#fff" stroke-width="2.3" stroke-linecap="round" stroke-linejoin="round"/>'; return s;
  };

  // ---- estado ----
  let lk = null, S = null; // S = sessão da chamada
  const notify = (m, error = false) => window.UI && UI.toast && UI.toast(m, { error });
  const hue = (id) => { let n = 0; for (const c of String(id)) n = (n * 31 + c.charCodeAt(0)) % 360; return n; };
  const shortName = (n) => { const first = String(n || 'Participante').trim().split(/\s+/)[0]; return first.length > 12 ? first.slice(0, 11) + '…' : first; };
  const initials = (n) => String(n || '?').trim().split(/\s+/).map((p) => p[0]).slice(0, 2).join('').toUpperCase() || '?';
  const meta = (p) => { try { return JSON.parse(p.metadata || '{}'); } catch { return {}; } };
  // Sons da chamada: os nomes foram mantidos conforme enviados, mesmo com a associação invertida.
  const playCallSound = (file) => { try { const audio = new Audio('/assets/' + file + '.mp3'); audio.preload = 'auto'; audio.volume = 0.8; audio.play().catch(() => {}); } catch { /* áudio opcional */ } };
  const clock = (ms) => { const s = Math.max(0, Math.floor(ms / 1000)), hh = Math.floor(s / 3600), mm = Math.floor((s % 3600) / 60), ss = s % 60; return (hh ? hh + ':' + String(mm).padStart(2, '0') : String(mm)) + ':' + String(ss).padStart(2, '0'); };

  async function apiToken(roomKey) {
    const r = await fetch('/api/calls/token', { method: 'POST', headers: { 'Content-Type': 'application/json' }, credentials: 'same-origin', body: JSON.stringify({ roomId: roomKey }) });
    const data = await r.json().catch(() => ({}));
    if (!r.ok) throw new Error(data.error || 'Não foi possível preparar a chamada.');
    return data;
  }

  // ---- áudio: barras que se mexem com a frequência ----
  function analyserFor(track) {
    try {
      if (!S.ctx) return null;
      const src = S.ctx.createMediaStreamSource(new MediaStream([track.mediaStreamTrack]));
      const an = S.ctx.createAnalyser(); an.fftSize = 128; an.smoothingTimeConstant = 0.72; src.connect(an);
      return { an, src, data: new Uint8Array(an.frequencyBinCount) };
    } catch { return null; }
  }
  const BANDS = [[1, 3], [3, 6], [6, 10], [10, 17], [17, 30]];
  function loop() {
    if (!S) return;
    S.raf = requestAnimationFrame(loop);
    if ((S.frame = (S.frame || 0) + 1) % 2) return;
    for (const t of S.tiles.values()) {
      let levels = [0, 0, 0, 0, 0], speaking = false;
      const off = t.muted;
      if (!off && t.audio) {
        t.audio.an.getByteFrequencyData(t.audio.data);
        levels = BANDS.map(([a, b]) => { let sum = 0; for (let i = a; i < b; i++) sum += t.audio.data[i]; return sum / (b - a) / 255; });
        speaking = levels.reduce((x, y) => x + y, 0) / 5 > 0.13;
      } else if (!off && t.p.audioLevel > 0.02) { speaking = true; levels = levels.map(() => Math.min(1, t.p.audioLevel * 2.2)); }
      t.bars.forEach((bar, i) => bar.style.setProperty('--h', Math.round(14 + Math.min(1, levels[i] * 1.7) * 86) + '%'));
      t.el.classList.toggle('speaking', speaking);
      if (speaking && !t.p.isLocal) S.talker = t;
    }
    if (S.root.classList.contains('mini') && S.frame % 10 === 0) paintBubble();
  }

  function paintBubble() {
    const t = S.talker && S.tiles.get(S.talker.p.identity) || [...S.tiles.values()].find((x) => !x.p.isLocal);
    const id = t ? t.p.identity : ''; if (S.bubId === id) { S.pill.classList.toggle('speaking', Boolean(t && t.el.classList.contains('speaking'))); return; } S.bubId = id;
    S.bubAva.replaceChildren(); S.bubAva.style.background = '';
    const img = t && t.ava.querySelector('img'); if (img) S.bubAva.append(h('img', { src: img.src, alt: '', draggable: 'false' })); else if (t) { S.bubAva.textContent = initials(t.name); S.bubAva.style.background = 'hsl(' + hue(id) + ' 45% 30%)'; } else S.bubAva.append(icon('users', 'nbc-i'));
    S.pill.style.setProperty('--c', t ? 'hsl(' + hue(id) + ' 85% 62%)' : '#35d07f');
  }

  // ---- tiles ----
  function tileFor(p) {
    let t = S.tiles.get(p.identity); if (t) return t;
    const m = meta(p), name = m.name || p.name || 'Participante';
    const ava = h('div', { class: 'nbc-ava' }), media = h('div', { class: 'nbc-media' });
    const bars = Array.from({ length: 5 }, () => h('i'));
    const nameEl = h('span', { class: 'nbc-name', text: p.isLocal ? 'Você' : shortName(name), title: name });
    const mutedIco = h('span', { class: 'nbc-mutedico' }, icon('micOff'));
    const label = h('div', { class: 'nbc-label' }, h('span', { class: 'nbc-eq', 'aria-hidden': 'true' }, bars), nameEl, m.verified ? badge() : null, mutedIco);
    const el = h('div', { class: 'nbc-tile', 'data-id': p.identity }, media, ava, label);
    el.style.setProperty('--c', 'hsl(' + hue(p.identity) + ' 85% 62%)');
    t = { p, el, media, ava, bars, nameEl, label, name, audio: null, video: null, muted: true, verified: Boolean(m.verified) };
    paintAvatar(t, m.avatar);
    S.tiles.set(p.identity, t); return t;
  }
  function paintAvatar(t, url) {
    t.ava.replaceChildren();
    if (url) { const img = h('img', { src: url, alt: '', draggable: 'false' }); img.addEventListener('error', () => { img.remove(); t.ava.textContent = initials(t.name); }); t.ava.append(img); } else t.ava.textContent = initials(t.name);
    if (!url) t.ava.style.background = 'hsl(' + hue(t.p.identity) + ' 45% 30%)';
  }
  function syncTile(p) {
    if (!S) return; const { Track } = window.LivekitClient; const t = tileFor(p);
    const m = meta(p); if (m.name && !p.isLocal && t.name !== m.name) { t.name = m.name; t.nameEl.textContent = shortName(m.name); t.nameEl.title = m.name; }
    if (m.avatar && !t.avatarSet) { t.avatarSet = true; paintAvatar(t, m.avatar); }
    t.muted = !p.isMicrophoneEnabled; t.el.classList.toggle('muted', t.muted);
    // microfone → analisador
    const mic = p.getTrackPublication(Track.Source.Microphone), mtrack = mic && mic.track;
    if (!mtrack || t.audioTrack !== mtrack) { if (t.audio) { try { t.audio.src.disconnect(); } catch { /* já solto */ } t.audio = null; } t.audioTrack = mtrack || null; if (mtrack && mtrack.mediaStreamTrack) t.audio = analyserFor(mtrack); }
    // câmera
    const cam = p.getTrackPublication(Track.Source.Camera), ctrack = cam && cam.track && !cam.isMuted ? cam.track : null;
    if (ctrack !== t.video) {
      t.media.replaceChildren(); t.video = ctrack;
      if (ctrack) { const v = ctrack.attach(); v.muted = true; v.playsInline = true; v.setAttribute('playsinline', ''); v.autoplay = true; t.media.append(v); }
    }
    t.el.classList.toggle('has-video', Boolean(ctrack));
    t.el.classList.toggle('mirror', Boolean(ctrack) && p.isLocal && S.facing === 'user');
    t.shareTrack = null;
    const sc = p.getTrackPublication(Track.Source.ScreenShare); if (sc && sc.track) t.shareTrack = sc.track;
  }
  const everyone = () => [lk.localParticipant, ...lk.remoteParticipants.values()];
  function syncAll() { if (!S || !lk) return; const ids = new Set(); for (const p of everyone()) { ids.add(p.identity); syncTile(p); } for (const [id, t] of [...S.tiles]) if (!ids.has(id)) { if (t.audio) try { t.audio.src.disconnect(); } catch { /* ok */ } t.el.remove(); S.tiles.delete(id); } layout(); updateUi(); }

  // ---- layout: grade, 1:1 estilo WhatsApp, ou tela compartilhada em cima com a fileira embaixo ----
  function layout() {
    const tiles = [...S.tiles.values()]; const sharer = tiles.find((t) => t.shareTrack);
    S.stage.dataset.count = String(Math.min(tiles.length, 9));
    S.stage.classList.toggle('has-share', Boolean(sharer));
    S.stage.classList.toggle('duo', !sharer && tiles.length === 2);
    S.shareBox.replaceChildren();
    if (sharer) {
      S.sharer = sharer;
      if (sharer.p.isLocal) S.shareBox.append(h('div', { class: 'nbc-share-self' }, icon('screen', 'nbc-i big'), h('b', { text: 'Você está compartilhando a tela' }), h('button', { type: 'button', class: 'nbc-pill-btn', onclick: stopShare }, 'Parar de compartilhar')));
      else { const v = sharer.shareTrack.attach(); v.muted = true; v.playsInline = true; v.setAttribute('playsinline', ''); v.autoplay = true; v.className = 'nbc-share-video'; S.shareBox.append(v, h('span', { class: 'nbc-share-tag' }, icon('screen', 'nbc-i sm'), shortName(sharer.nameEl.title) + ' está compartilhando')); }
      S.shareBox.hidden = false; S.grid.className = 'nbc-strip';
    } else { S.shareBox.hidden = true; S.grid.className = 'nbc-grid'; S.sharer = null; }
    // 1:1: o outro ocupa a tela e você fica pequeno no canto
    const mine = tiles.find((t) => t.p.isLocal);
    const list = S.stage.classList.contains('duo') ? [...tiles.filter((t) => !t.p.isLocal), mine] : (mine ? [mine, ...tiles.filter((t) => !t.p.isLocal)] : tiles);
    S.grid.replaceChildren(...list.filter(Boolean).map((t) => t.el));
  }

  // ---- controles ----
  const ctl = (name, label, onclick, cls = '') => { const b = h('button', { type: 'button', class: 'nbc-btn ' + cls, 'aria-label': label, title: label, 'data-ctl': name, onclick }, icon('mic')); return b; };
  function setBtn(name, ico, label, on) { const b = S.root.querySelector('[data-ctl="' + name + '"]'); if (!b) return; b.replaceChildren(icon(ico)); b.setAttribute('aria-label', label); b.title = label; b.classList.toggle('on', Boolean(on)); }
  function updateUi() {
    if (!S || !lk) return; const lp = lk.localParticipant;
    setBtn('mic', lp.isMicrophoneEnabled ? 'mic' : 'micOff', lp.isMicrophoneEnabled ? 'Mutar' : 'Ativar microfone', !lp.isMicrophoneEnabled);
    setBtn('cam', lp.isCameraEnabled ? 'video' : 'videoOff', lp.isCameraEnabled ? 'Desligar câmera' : 'Ligar câmera', lp.isCameraEnabled);
    setBtn('share', lp.isScreenShareEnabled ? 'stop' : 'screen', lp.isScreenShareEnabled ? 'Parar de compartilhar' : 'Compartilhar tela', lp.isScreenShareEnabled);
    S.root.querySelector('[data-ctl="flip"]').hidden = !lp.isCameraEnabled;
    S.count.textContent = String(everyone().length);
    S.pillMic.hidden = lp.isMicrophoneEnabled;
    S.pill.classList.toggle('sharing', lp.isScreenShareEnabled);
    showNotification();
  }
  async function toggleMic() { if (!lk) return; try { await lk.localParticipant.setMicrophoneEnabled(!lk.localParticipant.isMicrophoneEnabled); } catch (e) { notify(micMsg(e), true); } syncAll(); }
  const micMsg = (e) => UI.mediaError(e, 'o microfone');
  async function toggleCam() {
    if (!lk) return; const lp = lk.localParticipant;
    try {
      if (lp.isCameraEnabled) await lp.setCameraEnabled(false);
      else { try { await lp.setCameraEnabled(true, { facingMode: S.facing, resolution: { width: 1280, height: 720, frameRate: 24 } }); } catch (e) { if (e && e.name === 'NotAllowedError') throw e; await lp.setCameraEnabled(true); } }
    } catch (e) { notify(UI.mediaError(e, 'a câmera'), true); }
    syncAll();
  }
  async function flipCam() {
    if (!lk) return; const { Track } = window.LivekitClient; const pub = lk.localParticipant.getTrackPublication(Track.Source.Camera);
    if (!pub || !pub.videoTrack) return; const next = S.facing === 'user' ? 'environment' : 'user';
    try { await pub.videoTrack.restartTrack({ facingMode: { ideal: next } }); S.facing = next; }
    catch { try { const cams = (await window.LivekitClient.Room.getLocalDevices('videoinput')); if (cams.length > 1) { const cur = pub.videoTrack.mediaStreamTrack.getSettings().deviceId; const other = cams.find((c) => c.deviceId !== cur); await pub.videoTrack.restartTrack({ deviceId: { exact: other.deviceId } }); S.facing = next; } else notify('Este aparelho só tem uma câmera.'); } catch { notify('Não foi possível trocar de câmera.', true); } }
    syncAll();
  }
  async function toggleShare() {
    if (!lk) return; const lp = lk.localParticipant;
    if (lp.isScreenShareEnabled) return stopShare();
    if (!navigator.mediaDevices || !navigator.mediaDevices.getDisplayMedia) { notify('O compartilhamento de tela não é compatível com este navegador. Atualize o Chrome ou use um navegador compatível.', true); return; }
    try {
      const mobile = /Android|iPhone|iPad|iPod/i.test(navigator.userAgent);
      await lp.setScreenShareEnabled(true, { audio: !mobile, resolution: { width: 1280, height: 720, frameRate: 15 }, contentHint: 'detail' });
      notify('Selecione Compartilhar tela na janela do sistema para iniciar.');
    } catch (e) {
      if (e && e.name === 'NotAllowedError') notify('Compartilhamento cancelado ou bloqueado. Autorize a captura de tela na janela do sistema.', true);
      else if (e && e.name === 'AbortError') notify('Compartilhamento cancelado.');
      else notify('Falha ao iniciar o compartilhamento: ' + (e && e.message ? e.message : 'verifique o suporte do navegador.'), true);
    }
    syncAll();
  }
  async function stopShare() { if (!lk) return; try { await lk.localParticipant.setScreenShareEnabled(false); } catch { /* ok */ } syncAll(); }
  const native = (m) => { try { if (window.NairboNative) { window.NairboNative.postMessage(JSON.stringify(m)); return true; } } catch { /* fora do app */ } return false; };
  async function pickSpeaker() {
    if (!lk) return;
    if (window.NairboNative) { S.speaker = !S.speaker; native({ type: 'audio', speaker: S.speaker }); if (S.spk) S.spk.classList.toggle('on', S.speaker); notify(S.speaker ? 'Viva-voz ligado.' : 'Áudio no ouvido (chamada normal).'); return; }
    try {
      if (navigator.mediaDevices && navigator.mediaDevices.selectAudioOutput && typeof lk.switchActiveDevice === 'function') {
        const d = await navigator.mediaDevices.selectAudioOutput();
        await lk.switchActiveDevice('audiooutput', d.deviceId);
        notify('Saída de áudio alterada para ' + (d.label || 'dispositivo selecionado') + '.');
      } else if (typeof HTMLMediaElement !== 'undefined' && HTMLMediaElement.prototype.setSinkId) {
        const outs = await window.LivekitClient.Room.getLocalDevices('audiooutput');
        const i = outs.findIndex((o) => o.deviceId === lk.getActiveDevice('audiooutput'));
        const n = outs[(i + 1) % outs.length];
        if (n) { await lk.switchActiveDevice('audiooutput', n.deviceId); notify('Saída de áudio: ' + (n.label || 'outra')); }
        else notify('Nenhuma saída de áudio alternativa foi encontrada.');
      } else {
        notify('Para ativar o viva-voz neste celular, abra o painel de volume do Android e selecione Saída de mídia ou Alto-falante. O navegador não permite forçar essa rota neste aparelho.');
      }
    } catch (e) { if (e && e.name !== 'NotAllowedError' && e.name !== 'AbortError') notify('Não foi possível trocar a saída de áudio: ' + (e.message || 'erro desconhecido'), true); }
  }

  // ---- bolinha flutuante: arrasta pra qualquer lugar, encaixa na borda e lembra onde ficou ----
  function dragBubble(el, onTap) {
    const KEY = 'nb_call_bubble', M = 10; let st = null, moved = false;
    const size = () => ({ w: el.offsetWidth || 64, h: el.offsetHeight || 80 });
    const clampPos = (x, y) => { const { w, h } = size(), top = (parseInt(getComputedStyle(document.documentElement).getPropertyValue('--sat')) || 0) + M; return [Math.min(Math.max(M, x), innerWidth - w - M), Math.min(Math.max(top, y), innerHeight - h - M)]; };
    const put = (x, y) => { [x, y] = clampPos(x, y); el.style.left = x + 'px'; el.style.top = y + 'px'; el.dataset.x = x; el.dataset.y = y; };
    const home = () => { let saved = null; try { saved = JSON.parse(localStorage.getItem(KEY) || 'null'); } catch { /* sem armazenamento */ } const { w, h } = size(); const right = !saved || saved.side !== 'l'; put(right ? innerWidth - w - M : M, saved ? saved.y * innerHeight : innerHeight * 0.55); };
    el.home = home; addEventListener('resize', () => { if (!el.hidden) home(); });
    el.addEventListener('pointerdown', (e) => { if (e.button) return; st = { id: e.pointerId, sx: e.clientX, sy: e.clientY, ox: +el.dataset.x, oy: +el.dataset.y }; moved = false; el.setPointerCapture(e.pointerId); });
    el.addEventListener('pointermove', (e) => { if (!st || e.pointerId !== st.id) return; const dx = e.clientX - st.sx, dy = e.clientY - st.sy; if (!moved && Math.hypot(dx, dy) < 7) return; if (!moved) { moved = true; el.classList.add('drag'); } put(st.ox + dx, st.oy + dy); });
    const end = (e) => {
      if (!st || e.pointerId !== st.id) return; st = null; el.classList.remove('drag');
      if (!moved) { onTap(); return; }
      const { w } = size(), x = +el.dataset.x, left = x + w / 2 < innerWidth / 2; el.classList.add('snap'); put(left ? M : innerWidth - w - M, +el.dataset.y); setTimeout(() => el.classList.remove('snap'), 260);
      try { localStorage.setItem(KEY, JSON.stringify({ side: left ? 'l' : 'r', y: +el.dataset.y / innerHeight })); } catch { /* ok */ }
    };
    el.addEventListener('pointerup', end); el.addEventListener('pointercancel', end);
    el.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); onTap(); } });
  }

  // ---- minimizar / expandir ----
  function setMini(on) { S.root.classList.toggle('mini', on); S.pill.hidden = !on; if (on && S.pill.home) S.pill.home(); document.documentElement.classList.toggle('in-call-mini', on); if (!on) { S.root.querySelector('.nbc-controls .nbc-btn').focus({ preventScroll: true }); } }

  // ---- notificação com botões (mutar, parar de compartilhar, sair) ----
  async function registration() { try { if (!('serviceWorker' in navigator)) return null; await navigator.serviceWorker.register('/sw.js'); return await navigator.serviceWorker.ready; } catch { return null; } }
  async function showNotification() {
    if (!S || !S.notifyOk) return; clearTimeout(S.noteTimer);
    S.noteTimer = setTimeout(async () => {
      try {
        const reg = S && (S.reg || (S.reg = await registration())); if (!reg || !lk) return; const lp = lk.localParticipant;
        const actions = [{ action: 'mute', title: lp.isMicrophoneEnabled ? 'Mutar' : 'Ativar mic' }]; if (lp.isScreenShareEnabled) actions.push({ action: 'stopshare', title: 'Parar tela' }); actions.push({ action: 'leave', title: 'Sair' });
        await reg.showNotification('Nairbo Calls · ' + S.title, { body: (lp.isMicrophoneEnabled ? 'Microfone ligado' : 'Microfone mutado') + (lp.isScreenShareEnabled ? ' · compartilhando a tela' : '') + ' · toque para voltar', tag: 'nb-call', renotify: false, requireInteraction: true, silent: true, icon: '/assets/mark-paper.png?v=novoN1', actions });
      } catch { /* notificação é opcional */ }
    }, 250);
  }
  async function closeNotification() { try { const reg = await navigator.serviceWorker.getRegistration(); const list = reg ? await reg.getNotifications({ tag: 'nb-call' }) : []; list.forEach((n) => n.close()); } catch { /* ok */ } }
  function onWorker(e) { const d = e.data; if (!d || d.type !== 'nb-call-action' || !S) return; if (d.action === 'mute') toggleMic(); else if (d.action === 'stopshare') stopShare(); else if (d.action === 'leave') leave(); else if (d.action === 'open') setMini(false); }

  // ---- montar a tela ----
  function build(title) {
    const stage = h('main', { class: 'nbc-stage' }); const shareBox = h('div', { class: 'nbc-share', hidden: true }); const grid = h('div', { class: 'nbc-grid' });
    stage.append(shareBox, grid);
    const timer = h('span', { class: 'nbc-timer', text: '0:00' }), count = h('b', { text: '1' });
    const top = h('header', { class: 'nbc-top' },
      h('button', { type: 'button', class: 'nbc-round', 'aria-label': 'Minimizar e navegar no site', title: 'Minimizar e navegar no site', onclick: () => setMini(true) }, icon('down')),
      h('div', { class: 'nbc-title' }, h('b', { text: title }), h('span', {}, h('i', { class: 'nbc-live' }), timer)),
      h('span', { class: 'nbc-count', title: 'Participantes' }, icon('users', 'nbc-i sm'), count));
    const status = h('div', { class: 'nbc-status', role: 'status', text: 'Conectando…' });
    const controls = h('footer', { class: 'nbc-controls' });
    const mic = ctl('mic', 'Mutar', toggleMic), cam = ctl('cam', 'Ligar câmera', toggleCam), flip = ctl('flip', 'Trocar de câmera', flipCam); flip.hidden = true; flip.replaceChildren(icon('flip'));
    const share = ctl('share', 'Compartilhar tela', toggleShare), spk = ctl('spk', 'Saída de áudio', pickSpeaker);
    const hang = ctl('leave', 'Sair da chamada', leave, 'danger'); hang.replaceChildren(icon('hangup', 'nbc-i hang'));
    cam.replaceChildren(icon('videoOff')); share.replaceChildren(icon('screen')); spk.replaceChildren(icon('speaker'));
    spk.setAttribute('aria-label', 'Viva-voz / saída de áudio'); spk.title = 'Viva-voz / saída de áudio';
    controls.append(mic, cam, flip, share, spk, hang);
    const root = h('section', { class: 'nbc', 'aria-label': 'Nairbo Calls', role: 'dialog' }, top, status, stage, controls);
    // minimizado: barra flutuante
    const pillTimer = h('span', { class: 'nbc-bub-time', text: '0:00' });
    const pillMic = h('span', { class: 'nbc-bub-mic', 'aria-hidden': 'true' }, icon('micOff'));
    const bubAva = h('span', { class: 'nbc-bub-ava' }, icon('users', 'nbc-i'));
    const pill = h('div', { class: 'nbc-bub', hidden: true, role: 'button', tabindex: '0', 'aria-label': 'Voltar para a chamada: ' + title, title: 'Toque para voltar à chamada. Arraste para mover.' }, h('span', { class: 'nbc-bub-orb' }, bubAva, pillMic), pillTimer);
    dragBubble(pill, () => setMini(false));
    document.body.append(root, pill);
    return { root, stage, grid, shareBox, status, timer, pillTimer, pill, pillMic, bubAva, count };
  }

  // No app Android, um serviço em primeiro plano mantém o microfone vivo fora do app.
  const keepAlive = (on, title) => { try { if (window.NairboNative) window.NairboNative.postMessage(JSON.stringify({ type: 'call', on, title })); } catch { /* fora do app */ } };
  async function leave() {
    const s = S; if (!s) return; if (s.connected) playCallSound('JoinCall'); S = null; cancelAnimationFrame(s.raf); clearInterval(s.tick); clearTimeout(s.noteTimer);
    navigator.serviceWorker && navigator.serviceWorker.removeEventListener('message', onWorker);
    try { if (s.wake) await s.wake.release(); } catch { /* ok */ }
    if (s.connected) native({ type: 'sound', name: 'exit' });
    keepAlive(false); native({ type: 'audio', end: true });
    const room = lk; lk = null;
    if (room) { try { await room.localParticipant.setScreenShareEnabled(false); } catch { /* ok */ } try { room.disconnect(); } catch { /* ok */ } }
    for (const t of s.tiles.values()) { try { t.audio && t.audio.src.disconnect(); } catch { /* ok */ } }
    try { s.ctx && s.ctx.close(); } catch { /* ok */ }
    s.root.remove(); s.pill.remove(); s.audioBox.remove(); document.documentElement.classList.remove('in-call-mini');
    try { navigator.mediaSession.metadata = null; } catch { /* ok */ }
    closeNotification(); document.dispatchEvent(new CustomEvent('nb:call', { detail: { active: false } }));
  }

  async function open(roomKey, title) {
    if (S) { if (S.key === roomKey) { setMini(false); return true; } notify('Você já está em outra chamada. Saia dela primeiro.'); return false; }
    const LK = window.LivekitClient; if (!LK) { notify('O módulo de chamadas não carregou. Atualize a página.', true); return false; }
    title = String(title || 'Chamada');
    S = { key: roomKey, title, tiles: new Map(), facing: 'user', start: Date.now(), frame: 0 };
    Object.assign(S, build(title));
    S.audioBox = h('div', { class: 'nbc-audio', hidden: true }); document.body.append(S.audioBox);
    const AC = window.AudioContext || window.webkitAudioContext; try { S.ctx = AC ? new AC() : null; if (S.ctx && S.ctx.state === 'suspended') S.ctx.resume(); } catch { S.ctx = null; }
    S.tick = setInterval(() => { const t = clock(Date.now() - S.start); S.timer.textContent = t; S.pillTimer.textContent = t; }, 1000);
    // Permissão de notificação: pedida já no toque do usuário.
    try { if ('Notification' in window) { if (Notification.permission === 'default') await Promise.race([Notification.requestPermission(), new Promise((r) => setTimeout(r, 1500))]); S.notifyOk = Notification.permission === 'granted'; } } catch { S.notifyOk = false; }
    try { S.wake = navigator.wakeLock ? await navigator.wakeLock.request('screen') : null; } catch { S.wake = null; }
    navigator.serviceWorker && navigator.serviceWorker.addEventListener('message', onWorker);
    const mine = S;
    // Inicia o foreground service enquanto a Activity ainda está visível;
    // Android 14+ pode bloquear um serviço de microfone iniciado já em segundo plano.
    keepAlive(true, title);
    try {
      const token = await apiToken(roomKey); if (S !== mine) return;
      S.speaker = true; native({ type: 'audio', speaker: true });
      if (/^[a-f0-9]{16}(-[a-f0-9]{12})?$/.test(roomKey)) fetch('/api/calls/ring', { method: 'POST', headers: { 'Content-Type': 'application/json' }, credentials: 'same-origin', body: JSON.stringify({ key: roomKey, title }) }).catch(() => {});
      const { Room, RoomEvent, Track } = LK;
      lk = new Room({ adaptiveStream: true, dynacast: true, audioCaptureDefaults: { echoCancellation: true, noiseSuppression: true, autoGainControl: true } });
      const resync = () => syncAll();
      for (const ev of [RoomEvent.ParticipantConnected, RoomEvent.ParticipantDisconnected, RoomEvent.TrackMuted, RoomEvent.TrackUnmuted, RoomEvent.LocalTrackPublished, RoomEvent.LocalTrackUnpublished, RoomEvent.TrackUnsubscribed, RoomEvent.ParticipantMetadataChanged, RoomEvent.TrackPublished]) lk.on(ev, resync);
      lk.on(RoomEvent.TrackSubscribed, (track, pub, p) => {
        if (track.kind === 'audio') { const el = track.attach(); el.dataset.id = p.identity; el.autoplay = true; el.playsInline = true; el.volume = 1; el.muted = false; S.audioBox.append(el); el.play().catch(() => { S.status.textContent = 'Toque na tela para ativar o áudio'; S.status.hidden = false; }); }
        syncAll();
      });
      lk.on(RoomEvent.TrackUnsubscribed, (track) => { if (track.kind === 'audio') track.detach().forEach((el) => el.remove()); });
      lk.on(RoomEvent.AudioPlaybackStatusChanged, () => { if (lk && !lk.canPlaybackAudio) { S.status.textContent = 'Toque na tela para ativar o som'; S.status.hidden = false; } });
      lk.on(RoomEvent.Reconnecting, () => { S.status.textContent = 'Reconectando…'; S.status.hidden = false; });
      lk.on(RoomEvent.Reconnected, () => { S.status.hidden = true; });
      lk.on(RoomEvent.MediaDevicesError, (e) => notify(UI.mediaError(e, 'o microfone ou a câmera'), true));
      lk.on(RoomEvent.Disconnected, () => { if (S === mine) { notify('A chamada foi encerrada.'); leave(); } });
      S.root.addEventListener('click', () => { if (!lk) return; lk.startAudio().catch(() => {}); if (lk.canPlaybackAudio && S && S.status.textContent.startsWith('Toque')) S.status.hidden = true; });
      await lk.connect(token.url, token.token); if (S !== mine) { lk.disconnect(); return; }
      S.connected = true; playCallSound('ExitCall');
      S.status.hidden = true;
      try { await lk.localParticipant.setMicrophoneEnabled(true); } catch (e) { notify(micMsg(e), true); }
      native({ type: 'callNotification', key: roomKey, state: 'connected' });
      S.connected = true; native({ type: 'sound', name: 'join' });
      syncAll(); S.raf = requestAnimationFrame(loop);
      try { if ('mediaSession' in navigator) { navigator.mediaSession.metadata = new MediaMetadata({ title: 'Nairbo Calls', artist: title }); navigator.mediaSession.setActionHandler('hangup', leave); navigator.mediaSession.setActionHandler('togglemicrophone', toggleMic); navigator.mediaSession.setActionHandler('togglecamera', toggleCam); } } catch { /* ok */ }
      document.dispatchEvent(new CustomEvent('nb:call', { detail: { active: true, key: roomKey } }));
      return true;
    } catch (e) {
      native({ type: 'callNotification', key: roomKey, state: 'failed' });
      if (S === mine) { notify(e.message || 'Falha ao conectar à chamada.', true); await leave(); }
      return false;
    }
  }

  // Tela de chamada recebida: visual limpo, escuro e com o laranja oficial da Nairbo.
  let incomingScreen = null;
  function dismissIncomingScreen() {
    if (incomingScreen) incomingScreen.remove();
    incomingScreen = null;
  }
  function showIncomingScreen(detail) {
    if (!detail || !detail.key) return;
    dismissIncomingScreen();
    const title = String(detail.title || detail.name || 'Chamada');
    const screen = h('section', { class: 'nbc-incoming', role: 'dialog', 'aria-modal': 'true', 'aria-label': 'Chamada recebida' });
    const brand = h('div', { class: 'nbc-incoming-brand' }, h('span', { class: 'nbc-incoming-mark' }, 'N'), h('span', { text: 'NAIRBO CALLS' }));
    const avatar = h('div', { class: 'nbc-incoming-avatar' });
    if (detail.avatar) avatar.append(h('img', { src: String(detail.avatar), alt: '' }));
    else avatar.textContent = initials(title);
    const identity = h('div', { class: 'nbc-incoming-identity' }, h('h2', { text: title }), h('p', { text: 'Chamada de voz recebida' }));
    const pulse = h('div', { class: 'nbc-incoming-wave', 'aria-hidden': 'true' }, ...Array.from({length:5},()=>h('i')));
    const actions = h('div', { class: 'nbc-incoming-actions' });
    const decline = h('button', { type: 'button', class: 'nbc-incoming-action decline' }, icon('hangup'), h('span', { text: 'Recusar' }));
    const answer = h('button', { type: 'button', class: 'nbc-incoming-action answer' }, icon('hangup'), h('span', { text: 'Atender' }));
    decline.addEventListener('click', async () => {
      decline.disabled = true; answer.disabled = true;
      await declineIncoming(detail.key);
      dismissIncomingScreen();
    });
    answer.addEventListener('click', async () => {
      decline.disabled = true; answer.disabled = true;
      dismissIncomingScreen();
      const connected = await answerIncoming(detail.key, title);
      if (!connected) notify('Não foi possível entrar na chamada. Tente novamente.', true);
    });
    actions.append(decline, answer);
    screen.append(brand, avatar, identity, pulse, h('p', { class: 'nbc-incoming-hint', text: 'A chamada está esperando por você' }), actions);
    document.body.append(screen);
    incomingScreen = screen;
  }

  window.addEventListener('nairbo:incoming-call', (event) => {
    const detail = event && event.detail ? event.detail : {};
    if (detail.key) showIncomingScreen(detail);
  });

  async function answerIncoming(key, title) {
    return await open(String(key), String(title || 'Chamada'));
  }
  async function declineIncoming(key) {
    try {
      const response = await fetch('/api/calls/ring/dismiss', {
        method: 'POST', credentials: 'same-origin',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ key: String(key) })
      });
      return response.ok;
    } catch { return false; }
  }
  window.addEventListener('nairbo:incoming-call-action', async (event) => {
    const detail = event && event.detail ? event.detail : {};
    if (!detail.key) return;
    if (detail.action === 'answer') { dismissIncomingScreen(); await answerIncoming(detail.key, detail.title); }
    else if (detail.action === 'decline') { await declineIncoming(detail.key); dismissIncomingScreen(); }
  });

  window.NairboCalls = { open, answerIncoming, declineIncoming, leave, badge, active: () => (S ? S.key : null), dismissIncoming: dismissIncomingScreen };
})();
