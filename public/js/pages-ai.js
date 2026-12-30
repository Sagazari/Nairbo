/* Scup: conversas, anexos, arquivos criados e prévia segura de HTML. */
(function () {
  const { h, svg, icon, toast, api, modal } = UI; const F = NB; const S = window.Store; const P = (window.Pages = window.Pages || {});

  // Mascote animado da Scup, compartilhado entre chat e voz.
  function spark(cls) {
    return h('img', { class: 'scup-mark ' + (cls || ''), src: '/assets/mark.svg', alt: 'Scup', draggable: 'false' });
  }

  // ---------- Markdown seguro: só cria elementos, nunca interpreta HTML ----------
  function inline(text) {
    const out = []; const re = /(!\[[^\]]*\]\(\/assets\/[\w-]+\.(?:png|jpg)\)|`[^`]+`|\*\*[^*]+\*\*|\*[^*\n]+\*|\[[^\]]+\]\(https?:\/\/[^\s)]+\))/g; let last = 0, m;
    while ((m = re.exec(text))) {
      if (m.index > last) out.push(text.slice(last, m.index));
      const t = m[0];
      if (t[0] === '!') { const l = t.match(/^!\[([^\]]*)\]\((.+)\)$/); out.push(h('img', { class: 'md-img', src: l[2], alt: l[1] })); }
      else if (t[0] === '`') out.push(h('code', { text: t.slice(1, -1) }));
      else if (t.startsWith('**')) out.push(h('strong', { text: t.slice(2, -2) }));
      else if (t[0] === '*') out.push(h('em', { text: t.slice(1, -1) }));
      else { const l = t.match(/^\[([^\]]+)\]\((.+)\)$/); out.push(h('a', { href: l[2], target: '_blank', rel: 'noopener noreferrer', text: l[1] })); }
      last = m.index + t.length;
    }
    if (last < text.length) out.push(text.slice(last));
    return out;
  }
  function markdown(src, options = {}) {
    const root = h('div', { class: 'md' }); const lines = String(src).split('\n'); let i = 0;
    const cells = (l) => l.trim().replace(/^\||\|$/g, '').split('|').map((c) => c.trim());
    const block = /^(```|#{1,4}\s|\s*([-*_])(\s*\2){2,}\s*$|\s*[-*]\s|\s*\d+\.\s|>\s?|\|)/;
    while (i < lines.length) {
      const l = lines[i];
      if (l.startsWith('```')) {
        const lang = l.slice(3).trim();
        if (options.deferInteractive && 'nairbo-ui'.startsWith(lang.toLowerCase())) { i = lines.length; continue; }
        const code = []; i++; let closed = false;
        while (i < lines.length) {
          if (lines[i].startsWith('```')) { closed = true; i++; break; }
          code.push(lines[i++]);
        }
        const body = code.join('\n');
        if (lang.toLowerCase() === 'nairbo-ui') {
          // JSON de componentes nunca aparece durante a geração: só renderiza após a resposta completa.
          if (options.deferInteractive || !closed) continue;
          if (window.NairboInteractive) {
            try { root.append(window.NairboInteractive.render(JSON.parse(body))); }
            catch (e) { root.append(h('p', { class: 'muted', text: 'Não foi possível montar este componente interativo.' })); }
          }
        } else {
          root.append(h('div', { class: 'code' }, h('div', { class: 'code-head' }, h('span', { text: lang || 'código' }), h('button', { type: 'button', class: 'link-btn', text: 'Copiar', onclick: () => window.Lib.copy(body) })), h('pre', {}, h('code', { text: body }))));
        }
      } else if (/^\s*([-*_])(\s*\1){2,}\s*$/.test(l)) { i++; } // linha separadora (--- *** ___): não aparece
      else if (/^#{1,4}\s/.test(l)) { root.append(h('h' + Math.min(4, l.indexOf(' ') + 1), {}, inline(l.replace(/^#+\s/, '')))); i++; }
      else if (/^\|.*\|/.test(l) && /^\|?[\s:|-]+\|?$/.test(lines[i + 1] || '')) {
        const head = cells(l); i += 2; const rows = [];
        while (i < lines.length && lines[i].startsWith('|')) rows.push(cells(lines[i++]));
        root.append(h('div', { class: 'table-scroll' }, h('table', { class: 'table' }, h('thead', {}, h('tr', {}, head.map((c) => h('th', {}, inline(c))))), h('tbody', {}, rows.map((r) => h('tr', {}, r.map((c) => h('td', {}, inline(c)))))))));
      } else if (/^\s*([-*]|\d+\.)\s/.test(l)) {
        const ordered = /^\s*\d/.test(l); const list = h(ordered ? 'ol' : 'ul', ordered ? { start: parseInt(l, 10) } : {});
        while (i < lines.length && /^\s*([-*]|\d+\.)\s/.test(lines[i])) list.append(h('li', {}, inline(lines[i++].replace(/^\s*([-*]|\d+\.)\s/, ''))));
        root.append(list);
      } else if (l.startsWith('>')) { root.append(h('blockquote', {}, inline(l.replace(/^>\s?/, '')))); i++; }
      else if (!l.trim()) i++;
      else { const p = [l]; i++; while (i < lines.length && lines[i].trim() && !block.test(lines[i])) p.push(lines[i++]); root.append(h('p', {}, inline(p.join(' ')))); }
    }
    return root;
  }

  // ---------- Arquivos ----------
  async function upload(file) {
    let blob = file, name = file.name;
    if (/^image\/(png|jpeg|webp)$/.test(file.type) && file.size > 900e3) { // reduz fotos grandes antes de enviar
      const bmp = await createImageBitmap(file); const k = Math.min(1, 1800 / Math.max(bmp.width, bmp.height));
      const c = h('canvas', { width: Math.round(bmp.width * k), height: Math.round(bmp.height * k) }); const g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height); g.drawImage(bmp, 0, 0, c.width, c.height);
      blob = await new Promise((r) => c.toBlob(r, 'image/jpeg', 0.88)); name = name.replace(/\.\w+$/, '') + '.jpg';
    }
    if (blob.size > 6 * 1024 * 1024) throw new Error('O arquivo passa de 6 MB.');
    const data = await new Promise((res, rej) => { const r = new FileReader(); r.onload = () => res(String(r.result).split(',')[1] || ''); r.onerror = () => rej(new Error('Não consegui ler o arquivo.')); r.readAsDataURL(blob); });
    return (await api('POST', '/api/files', { name, data })).file;
  }
  const ACCEPT = 'image/png,image/jpeg,image/webp,image/gif,video/mp4,video/webm,application/pdf,.txt,.md,.csv,.json,.html,.css,.js,.py,.sql,.xml,.yml,.svg';
  function viewImage(id, name) { modal({ title: name || 'Imagem', body: h('img', { class: 'lightbox', src: '/api/files/' + id, alt: name || 'Imagem' }), actions: [() => h('a', { class: 'btn btn-primary', href: `/api/files/${id}?baixar`, download: name || '', text: 'Baixar' })] }); }
  async function previewHTML(f) {
    try {
      const res = await fetch(`/api/files/${f.id}?baixar`, { credentials: 'same-origin' });
      if (!res.ok) throw new Error('Não consegui abrir o HTML.');
      const frame = h('iframe', { class: 'html-preview-frame', title: 'Prévia de ' + f.name, sandbox: 'allow-scripts allow-forms', allowfullscreen: true, referrerpolicy: 'no-referrer', src: `/api/files/${f.id}?preview` });
      const body = h('div', { class: 'html-preview' },
        h('div', { class: 'html-preview-toolbar' },
          h('span', { class: 'muted', text: f.name }),
          h('div', { class: 'row-end' },
            h('a', { class: 'btn btn-secondary btn-sm', href: `/api/files/${f.id}?preview`, target: '_blank', rel: 'noopener noreferrer' }, icon('external-link'), 'Abrir no navegador'),
            h('button', { type: 'button', class: 'btn btn-secondary btn-sm', onclick: () => { if (frame.requestFullscreen) frame.requestFullscreen().catch(() => toast('Tela cheia indisponível neste navegador.', { error: true })); } }, icon('maximize'), 'Tela cheia'))),
        frame);
      modal({ title: 'Prévia HTML', body });
    } catch (e) { toast(e.message || 'Falha ao abrir a prévia.', { error: true }); }
  }

  function fileChip(f) {
    if (/^image\/(png|jpeg|webp|gif)$/.test(f.mime)) return h('button', { type: 'button', class: 'thumb', 'aria-label': 'Ver ' + f.name, onclick: () => viewImage(f.id, f.name) }, h('img', { src: '/api/files/' + f.id, alt: f.name }));
    const isText = !/pdf/.test(f.mime); const isHtml = /\.html?$/i.test(f.name) || f.mime === 'text/html';
    return h('div', { class: 'file-card' }, h('span', { class: 'tx-ico' }, icon('note')), h('span', { class: 'tx-main' }, h('b', { text: f.name }), h('span', { class: 'muted', text: `${Math.max(1, Math.round(f.size / 1024))} KB` })),
      isHtml ? h('button', { type: 'button', class: 'btn btn-secondary btn-sm', onclick: () => previewHTML(f) }, icon('play'), 'Visualizar') : isText ? h('button', { type: 'button', class: 'icon-btn', 'aria-label': 'Ver conteúdo', onclick: async () => { const t = await (await fetch(`/api/files/${f.id}?baixar`)).text(); modal({ title: f.name, body: h('pre', { class: 'file-view', text: t.slice(0, 200000) }) }); } }, icon('eye')) : null,
      h('a', { class: 'icon-btn', href: `/api/files/${f.id}?baixar`, download: f.name, 'aria-label': 'Baixar ' + f.name }, icon('download')));
  }

  // ---------- Caixa de texto e seletor de modelos ----------
  function sheet({ title, body, onClose }) {
    const back = h('div', { class: 'sheet-back' });
    const grip = h('div', { class: 'sheet-grip', 'aria-hidden': 'true' }, h('i'));
    let closed = false;
    const close = () => {
      if (closed) return; closed = true; document.removeEventListener('keydown', key);
      back.classList.remove('in'); panel.classList.remove('in');
      setTimeout(() => { back.remove(); if (onClose) onClose(); }, 240);
    };
    const key = (e) => { if (e.key === 'Escape') close(); };
    const panel = h('div', { class: 'sheet', role: 'dialog', 'aria-modal': 'true', 'aria-label': title }, grip,
      h('header', { class: 'sheet-head' }, h('h2', { text: title }), h('button', { type: 'button', class: 'icon-btn', 'aria-label': 'Fechar', onclick: close }, icon('x'))), body);
    back.addEventListener('click', (e) => { if (e.target === back) close(); });
    // Arrastar a alça para baixo fecha a aba.
    let startY = 0, dy = 0, dragging = false;
    grip.addEventListener('pointerdown', (e) => { dragging = true; startY = e.clientY; dy = 0; panel.style.transition = 'none'; grip.setPointerCapture(e.pointerId); });
    grip.addEventListener('pointermove', (e) => { if (!dragging) return; dy = Math.max(0, e.clientY - startY); panel.style.transform = `translateY(${dy}px)`; });
    const release = () => { if (!dragging) return; dragging = false; panel.style.transition = ''; if (dy > 90) close(); else panel.style.transform = ''; };
    grip.addEventListener('pointerup', release); grip.addEventListener('pointercancel', release);
    back.append(panel); document.body.append(back); document.addEventListener('keydown', key);
    requestAnimationFrame(() => requestAnimationFrame(() => { back.classList.add('in'); panel.classList.add('in'); }));
    return { close, panel };
  }

  // ---------- Caixa de texto, modelos, esforço e conectores ----------
  const MODEL_OPTIONS = [
    { id: 'atrium', name: 'Atrium 1', description: 'Raciocínio rápido para respostas imediatas', level: 'Rápido' },
    { id: 'moud', name: 'Moud 1', description: 'Equilíbrio entre velocidade e capacidade', level: 'Equilibrado' },
    { id: 'fathic', name: 'Fathic 0.4', description: 'Pensa mais e revisa antes de entregar', level: 'Avançado' },
  ];
  const EFFORTS = [
    { id: 'low', name: 'Baixo', hint: 'Respostas rápidas, com pouco raciocínio.' },
    { id: 'medium', name: 'Médio', hint: 'Equilíbrio entre velocidade e cuidado.' },
    { id: 'high', name: 'Alto', hint: 'Pensa mais antes de responder.' },
    { id: 'xhigh', name: 'Extra alto', hint: 'Raciocínio extenso para tarefas difíceis.' },
    { id: 'max', name: 'Máximo', hint: 'O máximo de raciocínio. Pode demorar mais.' },
  ];
  const DEFAULT_EFFORT = { atrium: 'low', moud: 'medium', fathic: 'xhigh' };
  const CONNECTORS = [
    { id: 'web', name: 'Busca na web', hint: 'Pesquisa notícias, preços e dados atuais, com as fontes.', ico: 'globe' },
    { id: 'data', name: 'Meus dados na Nairbo', hint: 'Finanças, tarefas, notas e vendas. O Scup pode ler e criar itens.', ico: 'layers' },
    { id: 'image', name: 'Criar imagens', hint: 'O Scup pode desenhar e gerar imagens na conversa.', ico: 'image' },
  ];
  const effortMeter = (id) => { const n = Math.max(1, EFFORTS.findIndex((e) => e.id === id) + 1); return h('span', { class: 'effort-meter', 'aria-hidden': 'true' }, EFFORTS.map((_, i) => h('i', { class: i < n ? 'on' : '' }))); };

  function composer({ onSend, onStop, onVoice, onModelChange, model = (S.data.prefs && S.data.prefs.aiModel) || 'atrium', placeholder = 'Pergunte ao Scup', attach = true }) {
    const prefs = () => (S.data.prefs || {});
    // Modelo e potência escolhidos na tela de início, antes de entrar.
    try {
      const m = sessionStorage.getItem('nb.modelo'), e = sessionStorage.getItem('nb.esforco');
      if (MODEL_OPTIONS.some((o) => o.id === m)) { model = m; S.setPref('aiModel', m); }
      if (EFFORTS.some((o) => o.id === e)) S.setPref('aiEffort', e);
      sessionStorage.removeItem('nb.modelo'); sessionStorage.removeItem('nb.esforco');
    } catch { /* sem armazenamento */ }
    let pending = [], running = false, selectedModel = MODEL_OPTIONS.some((m) => m.id === model) ? model : 'atrium';
    let selectedEffort = EFFORTS.some((e) => e.id === prefs().aiEffort) ? prefs().aiEffort : DEFAULT_EFFORT[selectedModel], effortChosen = EFFORTS.some((e) => e.id === prefs().aiEffort);
    let connectors = { web: true, data: true, image: true, ...(prefs().aiConnectors || {}) };

    const modelButton = h('button', { type: 'button', class: 'model-chip model-picker-trigger', 'aria-haspopup': 'dialog', 'aria-label': 'Escolher modelo do Scup' });
    const effortButton = h('button', { type: 'button', class: 'model-chip effort-chip', 'aria-haspopup': 'dialog', 'aria-label': 'Escolher a potência' });
    const paintChips = () => {
      const active = MODEL_OPTIONS.find((m) => m.id === selectedModel) || MODEL_OPTIONS[0];
      const eff = EFFORTS.find((e) => e.id === selectedEffort) || EFFORTS[0];
      modelButton.replaceChildren(h('i', { class: 'model-dot ' + active.id, 'aria-hidden': 'true' }), h('span', { text: active.name }), icon('chevron-down'));
      effortButton.replaceChildren(effortMeter(eff.id), h('span', { text: eff.name }));
    };

    // Aba de modelos e esforço
    function openModels(focusEffort) {
      const list = h('div', { class: 'sheet-list', role: 'radiogroup', 'aria-label': 'Modelo' });
      const slider = h('div', { class: 'effort-steps', role: 'radiogroup', 'aria-label': 'Potência' });
      const hint = h('p', { class: 'effort-hint' }), effortName = h('b');
      const paint = () => {
        list.replaceChildren(...MODEL_OPTIONS.map((o) => h('button', { type: 'button', role: 'radio', 'aria-checked': String(o.id === selectedModel), class: 'sheet-model' + (o.id === selectedModel ? ' on' : ''), onclick: () => {
          selectedModel = o.id; if (!effortChosen) selectedEffort = DEFAULT_EFFORT[o.id];
          paintChips(); paint(); if (onModelChange) onModelChange(selectedModel);
        } }, h('img', { class: 'sheet-model-art', src: `/assets/modelos/${o.id}.jpg`, alt: '', loading: 'lazy' }),
          h('span', { class: 'sheet-model-copy' }, h('b', { text: o.name }), h('small', { text: o.description })),
          h('span', { class: 'sheet-model-meta' }, h('small', { text: o.level }), o.id === selectedModel ? icon('check') : null))));
        slider.replaceChildren(...EFFORTS.map((e, i) => h('button', { type: 'button', role: 'radio', 'aria-checked': String(e.id === selectedEffort), class: 'effort-step' + (e.id === selectedEffort ? ' on' : '') + (i <= EFFORTS.findIndex((x) => x.id === selectedEffort) ? ' fill' : ''), onclick: () => {
          selectedEffort = e.id; effortChosen = true; S.setPref('aiEffort', e.id); paintChips(); paint();
        } }, h('i'), h('span', { text: e.name }))));
        const cur = EFFORTS.find((e) => e.id === selectedEffort) || EFFORTS[0]; effortName.textContent = cur.name; hint.textContent = cur.hint;
      };
      paint();
      const effortBox = h('section', { class: 'sheet-section', id: 'sheet-effort' }, h('div', { class: 'sheet-row' }, h('h3', { text: 'Potência' }), effortName), slider, hint);
      const body = h('div', { class: 'sheet-body' }, list, effortBox,
        h('a', { class: 'sheet-link', href: '#/modelos', onclick: () => sh.close() }, 'Ver todos os modelos', icon('chevron')));
      const sh = sheet({ title: 'Modelo e potência', body });
      if (focusEffort) setTimeout(() => effortBox.scrollIntoView({ block: 'nearest', behavior: 'smooth' }), 260);
    }
    modelButton.addEventListener('click', () => openModels(false));
    effortButton.addEventListener('click', () => openModels(true));
    paintChips();

    const input = h('textarea', { class: 'composer-input', rows: 1, maxlength: 12000, placeholder, 'aria-label': 'Mensagem para a IA' });
    const tray = h('div', { class: 'tray' });
    const grow = () => { input.style.height = 'auto'; input.style.height = Math.min(200, input.scrollHeight) + 'px'; };
    const paintTray = (fresh) => tray.replaceChildren(...pending.map((f, i) => h('span', { class: 'chip-file' + (fresh === f ? ' pop' : '') }, /^image/.test(f.mime) ? h('img', { src: '/api/files/' + f.id, alt: '' }) : h('span', { class: 'chip-ico' }, icon('file')), h('span', { class: 'chip-name', text: f.name }), h('button', { type: 'button', 'aria-label': 'Remover ' + f.name, onclick: () => { pending.splice(i, 1); paintTray(); syncAction(); } }, icon('x')))));
    // Cada arquivo que sobe mostra uma miniatura com anel girando e barra de carregamento.
    const add = async (list) => {
      for (const f of [...list].slice(0, 4 - pending.length)) {
        const isImg = /^image\//.test(f.type); let url = '';
        if (isImg) { try { url = URL.createObjectURL(f); } catch { url = ''; } }
        const card = h('span', { class: 'chip-file uploading', role: 'status', 'aria-label': 'Enviando ' + f.name },
          h('span', { class: 'up-thumb' }, url ? h('img', { src: url, alt: '' }) : icon(isImg ? 'image' : 'file'), h('i', { class: 'up-ring' })),
          h('span', { class: 'up-meta' }, h('span', { class: 'chip-name', text: f.name }), h('span', { class: 'up-bar' }, h('i')), h('small', { text: 'Enviando…' })));
        tray.append(card); syncAction();
        let done = null;
        try { done = await upload(f); pending.push(done); } catch (e) { toast(e.message, { error: true }); }
        if (url) setTimeout(() => URL.revokeObjectURL(url), 1000);
        card.remove(); paintTray(done); syncAction();
      }
    };
    const mkPicker = (attrs) => { const el = h('input', { type: 'file', multiple: true, hidden: true, ...attrs }); el.addEventListener('change', () => { add(el.files); el.value = ''; }); return el; };
    const photoPicker = mkPicker({ accept: 'image/*' });
    const cameraPicker = mkPicker({ accept: 'image/*', capture: 'environment', multiple: false });
    const filePicker = mkPicker({ accept: ACCEPT });
    const sendBtn = h('button', { type: 'button', class: 'send voice-or-send', 'aria-label': 'Conversar por voz', title: 'Conversar por voz' }, icon('audio'));
    const syncAction = () => {
      const uploading = tray.querySelector('.uploading');
      const hasContent = Boolean(input.value.trim() || pending.length);
      sendBtn.classList.toggle('voice-action', !running && !hasContent);
      sendBtn.disabled = Boolean(uploading) && !running;
      sendBtn.replaceChildren(icon(running ? 'stop' : hasContent ? 'up' : 'audio'));
      sendBtn.setAttribute('aria-label', running ? 'Parar resposta' : hasContent ? 'Enviar' : 'Conversar por voz');
      sendBtn.title = running ? 'Parar resposta' : hasContent ? 'Enviar mensagem' : 'Conversar por voz';
    };

    // Menu "+": fotos, câmera, arquivos e conectores
    function openAttach() {
      const tile = (ico, label, hintText, fn) => h('button', { type: 'button', class: 'attach-tile', onclick: () => { fn(); sh.close(); } }, h('span', { class: 'attach-ico' }, icon(ico)), h('b', { text: label }), h('small', { text: hintText }));
      const switches = h('div', { class: 'conn-list' });
      const paintConn = () => switches.replaceChildren(...CONNECTORS.map((c) => {
        const on = connectors[c.id] !== false;
        return h('button', { type: 'button', role: 'switch', 'aria-checked': String(on), class: 'conn' + (on ? ' on' : ''), onclick: () => { connectors = { ...connectors, [c.id]: !on }; S.setPref('aiConnectors', connectors); paintConn(); } },
          h('span', { class: 'conn-ico' }, icon(c.ico)), h('span', { class: 'conn-copy' }, h('b', { text: c.name }), h('small', { text: c.hint })), h('span', { class: 'switch', 'aria-hidden': 'true' }, h('i')));
      }));
      paintConn();
      const body = h('div', { class: 'sheet-body' },
        attach ? h('div', { class: 'attach-grid' },
          tile('image', 'Fotos', 'Da galeria', () => photoPicker.click()),
          tile('camera', 'Câmera', 'Tirar agora', () => cameraPicker.click()),
          tile('file', 'Arquivos', 'PDF, texto, vídeo', () => filePicker.click())) : null,
        h('button', { type: 'button', class: 'sheet-action', onclick: () => { sh.close(); input.value = 'Crie uma imagem de '; grow(); syncAction(); input.focus(); input.setSelectionRange(input.value.length, input.value.length); } }, h('span', { class: 'attach-ico sm' }, icon('spark')), h('span', {}, h('b', { text: 'Criar uma imagem' }), h('small', { text: 'Descreva e o Scup desenha' }))),
        h('section', { class: 'sheet-section' }, h('div', { class: 'sheet-row' }, h('h3', { text: 'Conectores' }), h('small', { class: 'muted', text: 'O que o Scup pode usar' })), switches));
      const sh = sheet({ title: 'Adicionar', body });
    }

    const submit = () => {
      if (running) return onStop && onStop();
      const text = input.value.trim();
      if (tray.querySelector('.uploading')) return;
      if (!text && !pending.length) { if (onVoice) onVoice(); else input.focus(); return; }
      const files = pending; pending = []; input.value = ''; paintTray(); grow(); syncAction(); onSend(text, files, selectedModel);
    };
    sendBtn.addEventListener('click', submit);
    input.addEventListener('input', () => { grow(); syncAction(); });
    input.addEventListener('keydown', (e) => { if (e.key === 'Enter' && !e.shiftKey && !e.isComposing && matchMedia('(pointer:fine)').matches) { e.preventDefault(); if (!running) submit(); } });
    input.addEventListener('paste', (e) => { if (attach && e.clipboardData.files.length) { e.preventDefault(); add(e.clipboardData.files); } });
    const el = h('div', { class: 'composer' }, tray, input, h('div', { class: 'composer-bar' },
      h('button', { type: 'button', class: 'round attach-btn', 'aria-label': 'Adicionar fotos, arquivos ou conectores', title: 'Adicionar', 'aria-haspopup': 'dialog', onclick: openAttach }, icon('plus')),
      modelButton, effortButton, sendBtn, photoPicker, cameraPicker, filePicker));
    window.__nairboPrompt = (text) => { if (!el.isConnected) return; input.value = String(text || ''); grow(); input.focus(); };
    if (attach) { el.addEventListener('dragover', (e) => { e.preventDefault(); el.classList.add('drag'); }); el.addEventListener('dragleave', () => el.classList.remove('drag')); el.addEventListener('drop', (e) => { e.preventDefault(); el.classList.remove('drag'); add(e.dataTransfer.files); }); }
    syncAction();
    return { el, input, getModel: () => selectedModel, getEffort: () => selectedEffort, getConnectors: () => ({ ...connectors }), fill: (t) => { input.value = t; grow(); syncAction(); input.focus(); }, running: (v) => { running = v; syncAction(); } };
  }

  const SUGGESTIONS = [
    ['graduation-cap', 'Estudar', 'Monte um plano de estudos e me ensine uma matéria do zero'],
    ['pen-line', 'Revisar texto', 'Revise meu texto e deixe a escrita mais clara e profissional'],
    ['chart', 'Minhas finanças', 'Analise minha situação financeira deste mês'],
  ];


  // ---------- Etapas do carregando: cada uma tem sua forma em morph.js ----------
  const STAGES = [
    ['recover', /erro|falh|recuper|reconect|error|retry/i],
    ['finish', /finaliz|conclu|finishing|wrapping|final/i],
    ['think', /^(raciocínio|analisando|pensando|quick reasoning|deep reasoning|analyzing|thinking)[.…]*$/i],
    ['web', /\bweb\b|internet|github|\bsites?\b/i],
    ['image', /imagem|imagens|desenh|ilustr|image|draw/i],
    ['data', /finan|saldo|gasto|despesa|receita|lançament|carteira|orçament|venda|meta|balance|expense|spending/i],
    ['file', /arquivo|documento|código|planilha|\bfile|\bcode|\bhtml/i],
    ['search', /pesquis|busc|procur|analis|consult|list|lendo|resum|search|analy|research|look|review/i],
    ['test', /test|valid|verific|revis|confer|check/i],
    ['organize', /organiz|planej|estrutur|orden|agrup|plan|structur|outlin/i],
    ['build', /cri|constru|mont|escrev|gera|adicion|public|registr|prepar|creat|build|draft|writ|generat|design/i],
  ];
  const stageOf = (text) => (STAGES.find(([, re]) => re.test(text)) || ['think'])[0];

  // ---------- Página ----------
  let live = null; // conversa respondendo agora (sobrevive à troca de tela)
  P.ia = async (ctx) => {
    if (live && (!ctx.param || ctx.param === live.id)) return live.node;
    let info = { ready: false, chats: [], usage: null }, conv = null;
    try {
      info = await api('GET', '/api/ai/chats');
      // Sem conversa escolhida: reabre a que está respondendo ou a que terminou enquanto a pessoa estava fora.
      let want = ctx.param;
      if (!want && !window.__aiDraft) {
        let saved = ''; try { saved = localStorage.getItem('nb.ai.pending.' + S.user.id) || ''; } catch { /* ok */ }
        want = info.running || (info.chats.some((c) => c.id === saved) ? saved : '');
      }
      if (want) conv = (await api('GET', '/api/ai/chats/' + encodeURIComponent(want))).chat;
    } catch (e) { toast(e.message, { error: true }); }
    let chatId = conv ? conv.id : '';
    let selectedModel = conv && conv.model ? conv.model : ((S.data.prefs && S.data.prefs.aiModel) || 'atrium');
    const feed = h('div', { class: 'feed', 'aria-live': 'polite' });
    const quotaLabel = h('span', { class: 'muted', text: '' });
    const quotaTrack = h('div', { style: 'height:3px;background:var(--line,rgba(255,255,255,.10));border-radius:9px;overflow:hidden;flex:1;min-width:44px;' });
    const quotaFill = h('i', { style: 'display:block;height:100%;width:0;background:var(--accent,#e88b42);border-radius:9px;transition:width .25s;' });
    quotaTrack.append(quotaFill);
    const quotaBar = h('div', { style: 'display:flex;align-items:center;gap:10px;padding:7px 14px;max-width:760px;width:calc(100% - 28px);margin:0 auto;font-size:11px;' }, quotaLabel, quotaTrack);
    const paintQuota = (usage) => {
      if (!usage) { quotaBar.hidden = true; return; }
      quotaBar.hidden = false;
      if (usage.premium) { quotaLabel.textContent = 'Uso de IA · Premium'; quotaTrack.hidden = true; return; }
      const used = Math.max(0, Number(usage.used) || 0), limit = Math.max(1, Number(usage.limit) || 150000);
      quotaLabel.textContent = new Intl.NumberFormat('pt-BR').format(used) + ' / ' + new Intl.NumberFormat('pt-BR').format(limit) + ' tokens';
      quotaFill.style.width = Math.min(100, used / limit * 100) + '%';
      quotaTrack.hidden = false;
      quotaBar.title = 'Renova em ' + new Date(usage.resetAt).toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' }); quotaLabel.textContent += ' · renova às ' + new Date(usage.resetAt).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });
    };
    paintQuota(info.usage);
    const node = h('div', { class: 'page ai-page' + (conv ? '' : ' ai-empty') });
    node.dataset.title = 'Scup';
    let voiceMode = false, listening = false, recorder = null, micStream = null, currentAudio = null, audioCtx = null, analyser = null, outputAnalyser = null, visualFrame = 0;
    const voiceCanvas = h('canvas', { class: 'nairbo-voice-canvas', width: 900, height: 300, 'aria-label': 'Visualizador de áudio' });
    const voiceStatus = h('p', { class: 'nairbo-voice-status', role: 'status', 'aria-live': 'polite', text: 'Conectando…' });
    // Modo criação: enquanto a IA cria arquivo/jogo/pesquisa, a linha desce e aparece o painel.
    let lastDraw = 0, voiceWorking = false, voiceQueued = '';
    const workLabel = h('b', { text: 'Trabalhando…' }), workStep = h('span', { class: 'nairbo-voice-work-step' }), workFiles = h('div', { class: 'nairbo-voice-files' });
    const workStop = h('button', { type: 'button', class: 'nairbo-voice-work-stop', 'aria-label': 'Parar criação', onclick: () => voiceStopWork() }, icon('stop'));
    const voiceWork = h('div', { class: 'nairbo-voice-work', role: 'status', 'aria-live': 'polite' }, h('div', { class: 'nairbo-voice-work-head' }, h('i', { class: 'nairbo-voice-work-dot' }), workLabel, workStop), workStep, workFiles);
    const workKind = (text) => /pesquis|web|busca/i.test(text) ? 'Pesquisando…' : /arquivo|escrev|cri|gerand|constru|monta|desenvolv|c[oó]digo|jogo|p[aá]gina|planilha|document/i.test(text) ? 'Criando…' : 'Trabalhando…';
    const voiceWorkStart = (text) => {
      if (!voiceScreen) return;
      if (!voiceWorking) { voiceWorking = true; voiceWork.classList.remove('is-done'); workFiles.replaceChildren(); voiceScreen.dataset.work = '1'; document.body.classList.add('voice-working'); voiceBusy = false; if (!muted && micStream) startRecorder(); }
      if (text) { workLabel.textContent = workKind(text); workStep.textContent = text.replace(/[.…]+$/, '') + '…'; }
    };
    const voiceWorkFile = (file) => { if (!file) return; voiceWorkStart(); workLabel.textContent = 'Arquivo criado'; workFiles.append(h('button', { type: 'button', class: 'nairbo-voice-file', onclick: () => /\.html?$/i.test(file.name || '') ? previewHTML(file) : window.open('/api/files/' + file.id, '_blank') }, icon('file'), h('span', { text: file.name || 'arquivo' }))); };
    const voiceWorkEnd = () => { voiceWorking = false; if (voiceScreen) { delete voiceScreen.dataset.work; } document.body.classList.remove('voice-working'); };
    const voiceStopWork = () => { askStop(); voiceWorkEnd(); voiceStatus.textContent = 'Parei. Pode falar.'; };
    const STOP_WORK = /\b(para|pare|parar|cancela|cancele|cancelar|chega|interrompe|interrompa|esquece|deixa pra l[aá])\b/i;
    const END_VOICE = /\b(encerrar|encerra|encerre|finalizar|finaliza|terminar a conversa|termina a conversa|sair do voice|fechar o voice|fecha o voice|voltar pro chat|volta pro chat|voltar para o chat|volta para o chat|sair da voz|desligar a voz|desliga a voz|pode parar por aqui|vamos encerrar)\b/i;
    let voiceEnergy = 0, muted = false, voiceBusy = false, voiceOutputPending = false, voiceOutputToken = 0, discardRecorderStop = false;
    let speechStartedAt = 0, lastVoiceAt = 0, voiceCandidateAt = 0, noiseFloor = 0.012, noiseCalibrationUntil = 0, noiseCalibrationTimer = 0, speechChunks = [], speechRecorder = null, micSource = null, micFilter = null;
    const stopAudio = () => {
      voiceOutputToken++;
      try { window.speechSynthesis && window.speechSynthesis.cancel(); } catch {}
      if (currentAudio) { const audio = currentAudio; currentAudio = null; audio.pause(); audio.currentTime = 0; if (audio.__nairboUrl) URL.revokeObjectURL(audio.__nairboUrl); }
      voiceOutputPending = false; voiceBusy = false;
    };
    const releaseMic = () => { if(micStream)micStream.getTracks().forEach(t=>t.stop());micStream=null; };
    const transcribeChunks = async (chunks, mime) => {
      if (!chunks.length || voiceBusy) return;
      voiceBusy = true; voiceStatus.textContent = 'Pensando…';
      let audioContext = null;
      try {
        const blob = new Blob(chunks, { type: mime || 'audio/webm' });
        // ElevenLabs Scribe recebe o WAV convertido para mono 16 kHz.
        audioContext = new (window.AudioContext || window.webkitAudioContext)();
        const decoded = await audioContext.decodeAudioData(await blob.arrayBuffer());
          const targetRate = 16000, ratio = decoded.sampleRate / targetRate;
          const frames = Math.max(1, Math.floor(decoded.length / ratio));
          const mono = new Float32Array(frames);
          for (let channel = 0; channel < decoded.numberOfChannels; channel++) {
            const input = decoded.getChannelData(channel);
            for (let i = 0; i < frames; i++) {
              const pos = i * ratio, left = Math.floor(pos), right = Math.min(left + 1, input.length - 1), fraction = pos - left;
              mono[i] += (input[left] * (1 - fraction) + input[right] * fraction) / decoded.numberOfChannels;
            }
          }
          const wav = new ArrayBuffer(44 + frames * 2), view = new DataView(wav);
          const write = (offset, value) => { for (let i = 0; i < value.length; i++) view.setUint8(offset + i, value.charCodeAt(i)); };
          write(0,'RIFF'); view.setUint32(4,36 + frames * 2,true); write(8,'WAVE'); write(12,'fmt '); view.setUint32(16,16,true); view.setUint16(20,1,true); view.setUint16(22,1,true); view.setUint32(24,targetRate,true); view.setUint32(28,targetRate * 2,true); view.setUint16(32,2,true); view.setUint16(34,16,true); write(36,'data'); view.setUint32(40,frames * 2,true);
          for (let i = 0; i < frames; i++) { const sample = Math.max(-1,Math.min(1,mono[i])); view.setInt16(44 + i * 2,sample < 0 ? sample * 32768 : sample * 32767,true); }
          const wavBlob = new Blob([wav],{type:'audio/wav'});
          const dataUrl = await new Promise((resolve,reject)=>{const reader=new FileReader();reader.onload=()=>resolve(String(reader.result).split(',')[1]||'');reader.onerror=reject;reader.readAsDataURL(wavBlob);});
          const response = await fetch('/api/voice/transcribe', { method: 'POST', credentials: 'same-origin', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ audioBase64: dataUrl, mime: 'audio/wav' }) });
        const result = await response.json().catch(() => ({}));
        if (!response.ok) throw new Error(result.error || 'Não consegui entender. Pode repetir?');
        const transcript = String(result.text || '').trim();
        if (transcript.length >= 2) {
          // Encerramento por voz: volta ao chat sem enviar a frase como uma nova pergunta.
          if (END_VOICE.test(transcript)) { closeVoice(); return; }
          if (voiceWorking) {
            if (STOP_WORK.test(transcript)) voiceStopWork(); else { voiceQueued = (voiceQueued + ' ' + transcript).trim(); voiceStatus.textContent = 'Já te respondo, só termino aqui.'; }
            return;
          }
          voiceStatus.textContent = 'Pensando…';
          await send(transcript, [], selectedModel);
          while (voiceQueued && voiceMode) { const next = voiceQueued; voiceQueued = ''; voiceStatus.textContent = 'Pensando…'; await send(next, [], selectedModel); }
        } else voiceStatus.textContent = 'Não identifiquei uma fala. Pode repetir.';
      } catch (e) {
        voiceStatus.textContent = e.message || 'Não consegui entender. Pode repetir.';
      } finally {
        try { if (audioContext && audioContext.state !== 'closed') await audioContext.close(); } catch {}
        if (!voiceOutputPending) {
          voiceBusy = false;
          if (voiceMode && !muted && micStream) startRecorder();
        }
      }
    };
    const startRecorder = () => {
      if (!micStream || muted || !voiceMode || voiceBusy || (speechRecorder && speechRecorder.state !== 'inactive')) return;
      const mime = ['audio/webm;codecs=opus', 'audio/webm', 'audio/ogg;codecs=opus', 'audio/mp4'].find((x) => MediaRecorder.isTypeSupported(x));
      speechRecorder = mime ? new MediaRecorder(micStream, { mimeType: mime }) : new MediaRecorder(micStream);
      speechChunks = [];
      speechRecorder.ondataavailable = (e) => { if (e.data && e.data.size) speechChunks.push(e.data); };
      speechRecorder.onstop = () => {
        const parts = speechChunks.slice(); speechChunks = [];
        if (discardRecorderStop) { discardRecorderStop = false; return; }
        if (parts.length && voiceMode && !muted && !voiceBusy) transcribeChunks(parts, speechRecorder.mimeType);
        else if (voiceMode && !muted && !voiceBusy) startRecorder();
      };
      speechRecorder.start(250);
    };
    const startListening = async () => {
      if (!navigator.mediaDevices?.getUserMedia || !window.MediaRecorder) { voiceStatus.textContent = 'Seu navegador não permite usar o microfone.'; return; }
      try {
        if (!micStream) micStream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true, channelCount: 1 } });
        if (!voiceMode) { releaseMic(); return; }
        audioCtx ||= new (window.AudioContext || window.webkitAudioContext)();
        if (audioCtx.state === 'suspended') await audioCtx.resume();
        analyser = audioCtx.createAnalyser(); analyser.fftSize = 512; analyser.smoothingTimeConstant = .78;
        micSource = audioCtx.createMediaStreamSource(micStream);
        micFilter = audioCtx.createBiquadFilter(); micFilter.type = 'highpass'; micFilter.frequency.value = 110; micFilter.Q.value = .7;
        micSource.connect(micFilter); micFilter.connect(analyser);
        listening = true; noiseFloor = 0; speechStartedAt = 0; lastVoiceAt = 0; voiceCandidateAt = 0;
        noiseCalibrationUntil = performance.now() + 450;
        voiceStatus.textContent = 'Ajustando o microfone…';
        drawVoice();
        clearTimeout(noiseCalibrationTimer);
        noiseCalibrationTimer = setTimeout(() => {
          noiseCalibrationTimer = 0;
          if (voiceMode && !muted && micStream) { noiseFloor = Math.max(noiseFloor, .008); voiceStatus.textContent = 'Pode falar. Estou ouvindo.'; startRecorder(); }
        }, 500);
      } catch (e) { voiceStatus.textContent = UI.mediaError(e); }
    };
    const voiceLabel = h('span', { text: 'Mutar' });
    const voiceButton = h('button',{type:'button',class:'nairbo-voice-mute', 'aria-label':'Mutar microfone',onclick:()=>{
      muted=!muted;
      if (muted) {
        if (speechRecorder && speechRecorder.state !== 'inactive') {
          discardRecorderStop = true;
          try { speechRecorder.stop(); } catch { discardRecorderStop = false; }
        }
        speechChunks = [];
        voiceStatus.textContent = 'Microfone mutado.';
      } else {
        voiceStatus.textContent = 'Pode falar. Estou ouvindo.';
        startRecorder();
      }
      voiceButton.replaceChildren(icon(muted?'mic-off':'mic'));voiceButton.setAttribute('aria-label',muted?'Ativar microfone':'Mutar microfone');voiceButton.classList.toggle('is-muted',muted);voiceLabel.textContent=muted?'Ativar':'Mutar';
    }},icon('mic'));
    let voiceScreen;
    const closeVoice = () => {
      try { if (speechRecorder && speechRecorder.state !== 'inactive') { discardRecorderStop = true; speechRecorder.stop(); } } catch {}
      clearTimeout(noiseCalibrationTimer); noiseCalibrationTimer = 0;
      stopAudio(); voiceMode = false; listening = false; releaseMic();
      if(visualFrame)cancelAnimationFrame(visualFrame);
      if(audioCtx){audioCtx.close().catch(()=>{});audioCtx=null;analyser=null;}
      voiceWorking=false;voiceQueued='';voiceScreen?.remove();voiceScreen=null;document.body.classList.remove('voice-screen-open','voice-working');
      // Zera o estado para o botão de voz funcionar de novo sem recarregar a página.
      muted=false;voiceBusy=false;voiceOutputPending=false;discardRecorderStop=false;speechRecorder=null;speechChunks=[];micSource=null;micFilter=null;voiceEnergy=0;
      outputAnalyser=null;currentAudio=null;
      voiceStatus.textContent='Conectando…';voiceButton.replaceChildren(icon('mic'));voiceButton.setAttribute('aria-label','Mutar microfone');voiceButton.classList.remove('is-muted');voiceLabel.textContent='Mutar';
    };
    const openVoice = () => {
      if(voiceScreen)return;
      fetch('/api/voice/warm', { method: 'POST', credentials: 'same-origin' }).catch(() => {}); // carrega a voz enquanto a tela abre
      voiceMode=true;muted=false;voiceBusy=false;voiceStatus.textContent='Conectando…';
      voiceScreen=h('section',{class:'nairbo-voice-screen',role:'dialog','aria-modal':'true','aria-label':'Conversa por voz com o Scup'},
        h('header',{class:'nairbo-voice-top'},h('span',{class:'nairbo-voice-mark'},spark()),h('b',{text:'Scup'})),
        h('div',{class:'nairbo-voice-stage'},voiceWork,voiceCanvas,voiceStatus),
        h('footer',{class:'nairbo-voice-controls'},
          h('div',{class:'nairbo-voice-action'},voiceButton,voiceLabel),
          h('div',{class:'nairbo-voice-action nairbo-voice-action-stop'},workStop,h('span',{text:'Parar'})),
          h('div',{class:'nairbo-voice-action'},h('button',{class:'nairbo-voice-end',type:'button',onclick:closeVoice,'aria-label':'Encerrar conversa'},icon('x')),h('span',{text:'Encerrar'}))));
      // O estado (ouvindo, pensando, falando) vem do texto e muda o brilho da tela.
      const paintState = () => { if (!voiceScreen) return; const t = voiceStatus.textContent; voiceScreen.dataset.state = muted ? 'muted' : /Pensando/.test(t) ? 'thinking' : /Falando/.test(t) ? 'speaking' : /ouvindo|falar|Ajustando|Conectando/i.test(t) ? 'listening' : 'idle'; };
      new MutationObserver(paintState).observe(voiceStatus, { childList: true, characterData: true, subtree: true }); paintState();
      document.body.append(voiceScreen);document.body.classList.add('voice-screen-open');startListening();
    };
    const drawVoice = () => {
      if(!analyser||!voiceMode)return;
      const tick=performance.now(); if(tick-lastDraw<30){visualFrame=requestAnimationFrame(drawVoice);return;} lastDraw=tick;
      const c=voiceCanvas.getContext('2d'),w=voiceCanvas.width,hg=voiceCanvas.height,mid=hg/2;
      const visualAnalyser=currentAudio&&!currentAudio.paused&&outputAnalyser?outputAnalyser:analyser;
      const bins=new Uint8Array(visualAnalyser.frequencyBinCount);visualAnalyser.getByteFrequencyData(bins);
      const wave=new Uint8Array(analyser.fftSize);analyser.getByteTimeDomainData(wave);
      let rms = 0; for (let i = 0; i < wave.length; i++) { const v = (wave[i] - 128) / 128; rms += v * v; } rms = Math.sqrt(rms / wave.length);
      const now = performance.now();
      if (now < noiseCalibrationUntil) {
        noiseFloor = noiseFloor * 0.8 + rms * 0.2;
      } else {
        const threshold = Math.max(0.025, noiseFloor * 2 + 0.012);
        if (rms > threshold) {
          if (!voiceCandidateAt) voiceCandidateAt = now;
          if (!speechStartedAt && now - voiceCandidateAt >= 140) speechStartedAt = voiceCandidateAt;
          if (speechStartedAt) lastVoiceAt = now;
          if (voiceOutputPending && speechStartedAt && now - speechStartedAt > 320) {
            stopAudio(); voiceBusy = false; voiceStatus.textContent = 'Pode continuar. Estou ouvindo.'; startRecorder();
          }
        } else if (!speechStartedAt) voiceCandidateAt = 0;
        else if (now - lastVoiceAt > 850) {
          const duration = lastVoiceAt - speechStartedAt;
          speechStartedAt = 0; voiceCandidateAt = 0;
          // Fecha o trecho gravado após a fala; o onstop envia o WAV ao Scribe.
          if (duration >= 350 && speechRecorder && speechRecorder.state === 'recording') {
            try { speechRecorder.stop(); } catch { startRecorder(); }
          }
        }
      }
      c.clearRect(0,0,w,hg);
      const t=now*.001, txt=voiceStatus.textContent, thinking=/Pensando/.test(txt), speaking=!!(currentAudio&&!currentAudio.paused);
      let spec=0; for(let i=0;i<Math.min(40,bins.length);i++)spec+=bins[i]; spec=spec/Math.min(40,bins.length)/255;
      const target=muted?0:speaking?(currentAudio.synthetic?.3+.22*Math.sin(t*9)*Math.sin(t*3.1):Math.min(1,spec*2.2)):Math.min(1,rms*7);
      voiceEnergy+=(target-voiceEnergy)*(target>voiceEnergy?.35:.08);
      const energy=voiceEnergy, center=w/2;
      const breath=muted?.12:.5+.5*Math.sin(t*1.6);           // respiração quando está quieto
      const amp=(muted?3:thinking?10:8+breath*5)+energy*(speaking?62:48);
      const speed=thinking?3.2:speaking?1.8:1.2;
      c.globalCompositeOperation='lighter'; c.lineCap='round'; c.lineJoin='round';
      for(let strand=0;strand<5;strand++){
        const main=strand===2;
        const grad=c.createLinearGradient(0,0,w,0);
        const a=main?1:.5-Math.abs(strand-2)*.14;
        grad.addColorStop(0,'rgba(227,68,0,0)'); grad.addColorStop(.18,`rgba(227,68,0,${a*.7})`); grad.addColorStop(.5,`rgba(255,125,48,${a})`); grad.addColorStop(.82,`rgba(227,68,0,${a*.7})`); grad.addColorStop(1,'rgba(227,68,0,0)');
        const pts=[];
        for(let x=0;x<=w;x+=9){
          const d=(x-center)/(w/2), ad=Math.abs(d);
          const fall=Math.pow(Math.max(0,1-ad*ad),1.6);
          const bin=bins[Math.min(bins.length-1,Math.floor(ad*60))]/255;
          const travel=thinking?Math.sin(ad*5-t*4)*.5+.5:1;
          const w1=Math.sin(d*9+t*speed*2+strand*.5), w2=Math.sin(d*17-t*speed*1.4+strand*.9), w3=Math.sin(d*31+t*speed*2.6-strand*1.3);
          pts.push(x,mid+(w1*.6+w2*.3+w3*.18*(.4+energy+bin))*amp*fall*(thinking?.45+travel*.9:1+bin*.5)+(strand-2)*1.2*fall);
        }
        const trace=()=>{c.beginPath();c.moveTo(pts[0],pts[1]);for(let k=2;k<pts.length;k+=2)c.lineTo(pts[k],pts[k+1]);};
        c.strokeStyle=grad;
        if(main){ trace(); c.lineWidth=11; c.globalAlpha=.16; c.stroke(); c.globalAlpha=1; }   // brilho sem shadowBlur (pesado no celular)
        trace(); c.lineWidth=main?3.2:1.5; c.stroke();
      }
      c.globalCompositeOperation='source-over';
      visualFrame=requestAnimationFrame(drawVoice);
    };
    const cleanSpeech = (t) => String(t || '').replace(/[\p{Extended_Pictographic}\p{Regional_Indicator}\p{Emoji_Modifier}\u200D\uFE0E\uFE0F\u20E3]/gu, '').replace(/\s{2,}/g, ' ').trim().slice(0, 5000);
    // Fala em streaming: cada frase completa vira áudio assim que chega, sem esperar a resposta inteira.
    const vs = { token: 0, raw: '', pending: '', fence: false, items: [], playing: false, ended: false, spoken: 0 };
    const vsBegin = () => { vs.token = ++voiceOutputToken; vs.raw = ''; vs.pending = ''; vs.fence = false; vs.items = []; vs.playing = false; vs.ended = false; vs.spoken = 0; };
    const fetchSpeech = async (text) => {
      const response = await fetch('/api/voice/speech', { method: 'POST', credentials: 'same-origin', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ text, voice: (() => { try { return localStorage.getItem('nb.voice') || undefined; } catch { return undefined; } })() }), signal: AbortSignal.timeout(50000) });
      if (!response.ok) { const info = await response.json().catch(() => ({})); throw new Error(info.error || 'A voz Razo não está disponível no momento.'); }
      return response.blob();
    };
    const playBlob = (blob, token) => new Promise((resolve) => {
      const url = URL.createObjectURL(blob), audio = new Audio(url);
      audio.__nairboUrl = url; currentAudio = audio;
      const end = () => { URL.revokeObjectURL(url); resolve(); };
      audio.addEventListener('ended', end, { once: true }); audio.addEventListener('error', end, { once: true });
      if (analyser) { try { const out = audioCtx.createMediaElementSource(audio); outputAnalyser = audioCtx.createAnalyser(); outputAnalyser.fftSize = 512; out.connect(outputAnalyser); out.connect(audioCtx.destination); } catch { /* o áudio continua mesmo sem o visualizador */ } }
      if (token !== voiceOutputToken) return end();
      audio.play().then(() => { voiceStatus.textContent = 'Falando…'; }).catch(end);
    });
    const vsResume = (token, message) => {
      if (token !== voiceOutputToken) return;
      currentAudio = null; voiceOutputPending = false; voiceBusy = false;
      if (message) voiceStatus.textContent = message;
      if (voiceMode && !muted && micStream) { if (!message) voiceStatus.textContent = 'Pode continuar. Estou ouvindo.'; startRecorder(); }
    };
    const vsPlay = async () => {
      if (vs.playing) return; vs.playing = true;
      const token = vs.token; let failure = '';
      while (token === voiceOutputToken && voiceMode) {
        const item = vs.items.shift();
        if (!item) { if (vs.ended) break; await new Promise((r) => setTimeout(r, 50)); continue; }
        let blob; try { blob = await item; } catch (e) { failure = e.message || 'Não consegui gerar a voz agora.'; break; }
        if (token !== voiceOutputToken) return;
        await playBlob(blob, token);
      }
      vs.playing = false;
      vsResume(token, failure);
    };
    const vsSend = (sentence) => {
      const clean = cleanSpeech(sentence);
      if (!clean || !/[\p{L}\p{N}]/u.test(clean)) return;
      const request = fetchSpeech(clean); request.catch(() => {});
      vs.items.push(request); vs.spoken++; voiceOutputPending = true; voiceBusy = true;
      vsPlay();
    };
    const vsDrain = (final) => {
      for (;;) {
        const p = vs.pending;
        const sent = /^([\s\S]{20,}?[.!?…]+["')\]]*)(?=\s)/.exec(p), line = /^([\s\S]{12,}?)\n+/.exec(p);
        let cut = 0;
        if (sent) cut = sent[1].length;
        if (line && (!cut || line[1].length < cut)) cut = line[0].length;
        if (!cut && p.length > 240) { const c = p.lastIndexOf(',', 240); cut = c > 80 ? c + 1 : p.lastIndexOf(' ', 240) > 0 ? p.lastIndexOf(' ', 240) : 240; }
        if (!cut) break;
        vs.pending = p.slice(cut).replace(/^\s+/, ''); vsSend(p.slice(0, cut));
      }
      if (final) { const rest = vs.pending; vs.pending = ''; vsSend(rest); }
    };
    const vsFeed = (chunk) => {
      if (!voiceMode || vs.token !== voiceOutputToken) return;
      vs.raw += chunk;
      for (;;) {
        const i = vs.raw.indexOf('```');
        if (vs.fence) { if (i < 0) { vs.raw = vs.raw.slice(-2); break; } vs.raw = vs.raw.slice(i + 3); vs.fence = false; continue; }   // código não é falado
        if (i < 0) { const tail = /`{1,2}$/.exec(vs.raw), cut = tail ? vs.raw.length - tail[0].length : vs.raw.length; vs.pending += vs.raw.slice(0, cut); vs.raw = vs.raw.slice(cut); break; }
        vs.pending += vs.raw.slice(0, i); vs.raw = vs.raw.slice(i + 3); vs.fence = true;
      }
      vsDrain(false);
    };
    const vsFlush = () => {
      if (!voiceMode || vs.token !== voiceOutputToken || vs.ended) return;
      if (!vs.fence) { vs.pending += vs.raw; } vs.raw = '';
      vsDrain(true); vs.ended = true;
      if (!vs.spoken && !vs.playing) vsResume(vs.token);
    };
    const speakAnswer = (text) => { if (!voiceMode || !text || !text.trim()) return; vsBegin(); vsFeed(text); vsFlush(); };
    const toEnd = () => requestAnimationFrame(() => window.scrollTo({ top: document.body.scrollHeight }));

    const userBubble = (text, files) => h('div', { class: 'msg user' }, files && files.length ? h('div', { class: 'msg-files' }, files.map(fileChip)) : null, text ? h('div', { class: 'bubble', text }) : null);
    function botBlock(model = selectedModel) {
      const steps = h('ul', { class: 'steps' }), research = h('div', { class: 'web-research-wrap' }), imageOutput = h('div', { class: 'ai-generated-images' }), body = h('div'), fl = h('div', { class: 'msg-files' }), activity = h('div', { class: 'error-log', hidden: true }), thinkingText = h('span', { class: 'shimmer-text', text: (model === 'fathic' ? 'Deep reasoning…' : model === 'moud' ? 'Analyzing…' : 'Quick reasoning…') }), thinking = h('div', { class: 'thinking' }, window.ScupMorph(), thinkingText), tools = h('div', { class: 'msg-tools' });
      thinkingText.style.cursor = 'pointer';
      thinkingText.title = 'Toque para ver os logs';
      thinkingText.setAttribute('role', 'button');
      thinkingText.setAttribute('tabindex', '0');
      const toggleLogs = () => { activity.hidden = !activity.hidden; };
      thinkingText.addEventListener('click', toggleLogs);
      thinkingText.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); toggleLogs(); } });
      return { el: h('div', { class: 'msg bot working' }, h('span', { class: 'bot-ico' }, spark('is-processing')), h('div', { class: 'bot-body' }, steps, research, imageOutput, body, fl, thinking, tools)), steps, research, imageOutput, body, fl, thinking, tools, activity, thinkingText };
    }
    function addWebSource(b, source) {
      let parsedUrl;
      try { parsedUrl = new URL(source.url); } catch { return; }
      if (!['http:', 'https:'].includes(parsedUrl.protocol)) return;
      const domain = String(source.domain || parsedUrl.hostname.replace(/^www\\./, '')).slice(0, 180);
      if (!b._webResearch) {
        b.research.replaceChildren();
        const faviconStack = h('div', { class: 'web-research-favicons', 'aria-label': 'Sites consultados' });
        const label = h('span', { class: 'web-research-count', text: 'Pesquisando na web…' });
        b._webResearch = h('section', { class: 'web-research web-research-compact' }, h('div', { class: 'web-research-head' }, faviconStack, label));
        b.research.append(b._webResearch);
      }
      const count = b._webResearch.querySelector('.web-research-count');
      const favicon = h('img', {
        class: 'web-source-favicon',
        src: 'https://www.google.com/s2/favicons?domain_url=' + encodeURIComponent(parsedUrl.origin) + '&sz=64',
        alt: '',
        loading: 'lazy',
        referrerpolicy: 'no-referrer',
      });
      favicon.style.cssText = 'width:22px;height:22px;min-width:22px;border-radius:6px;object-fit:contain;background:#fff;padding:2px;';
      const faviconStack = b._webResearch.querySelector('.web-research-favicons');
      if (![...faviconStack.querySelectorAll('img')].some((img) => img.dataset.domain === domain)) {
        favicon.dataset.domain = domain; favicon.title = domain;
        faviconStack.append(h('span', { class: 'web-research-favicon-item', title: domain }, favicon));
      }
      const total = faviconStack.children.length;
      count.textContent = total ? `Pesquisando em ${total} ${total === 1 ? 'site' : 'sites'}…` : 'Pesquisando na web…';
      b._webResearch.classList.add('has-sources');
    }
    function addGeneratedImage(b, image) {
      if (!image || !image.id) return;
      const pending = b.imageOutput.querySelector('.ai-image-pending');
      const url = '/api/files/' + encodeURIComponent(image.id);
      const card = h('figure', { class: 'ai-image-card' },
        h('a', { class: 'ai-image-open', href: url, target: '_blank', rel: 'noopener noreferrer', 'aria-label': 'Abrir imagem gerada' }, h('img', { class: 'ai-image-result', src: url, alt: image.name || 'Imagem criada pelo Scup', loading: 'lazy' })),
        h('figcaption', {}, h('span', { text: 'Imagem criada' }), h('a', { href: url + '?baixar', download: image.name || 'scup-imagem.png' }, icon('download'), 'Baixar')));
      const img = card.querySelector('img'); card.classList.add('is-revealing');
      const show = () => { if (pending) pending.remove(); b.imageOutput.append(card); requestAnimationFrame(() => card.classList.add('is-revealed')); setTimeout(() => card.classList.remove('is-revealing', 'is-revealed'), 1800); };
      let done = false; const once = () => { if (!done) { done = true; show(); } };
      img.addEventListener('load', once); img.addEventListener('error', once); img.loading = 'eager'; setTimeout(once, 8000);
      if (!pending) b.imageOutput.append(card);
    }
    const step = (b, label, ok) => { b.steps.append(h('li', { class: ok ? '' : 'bad' }, icon(ok ? 'check' : 'alert'), h('span', { text: label }))); if (b.activity) b.activity.append(h('div', { class: 'error-log-entry' }, h('span', { class: 'error-log-dot' }), h('div', { class: 'error-log-content' }, h('b', { text: label }), h('pre', { text: ok ? 'Concluído' : 'Etapa com falha' })))); };
    const shortError = (value) => {
      const raw = String(value || '').replace(/https?:\/\/\S+/g, '').replace(/\s+/g, ' ').trim();
      if (/AIStudio|aistudio/i.test(raw)) return 'Error connecting to the AIStudio API Key';
      if (/401|403|unauthorized|api.?key|invalid.*key|key.*invalid/i.test(raw)) return 'Invalid API Key';
      if (/429|rate.?limit|quota|resource.?exhausted/i.test(raw)) return 'API usage limit reached';
      if (/timeout|timed out|aborted/i.test(raw)) return 'Connection timed out';
      if (/fetch failed|network|ECONN|socket|connection/i.test(raw)) return 'Connection error';
      if (/404|model.*not found/i.test(raw)) return 'AI model unavailable';
      if (/500|502|503|504|internal|overloaded/i.test(raw)) return 'AI service temporarily unavailable';
      return raw.length > 76 ? 'Unable to complete the request' : (raw || 'Unable to complete the request');
    };
    function showError(b, error, logs = []) {
      const details = h('div', { class: 'error-log', hidden: true });
      const head = h('button', { type: 'button', class: 'error-summary', 'aria-expanded': 'false', onclick: (e) => {
        const open = details.hidden; details.hidden = !open; e.currentTarget.setAttribute('aria-expanded', String(open));
      } }, h('span', { class: 'error-title' }, icon('alert-circle'), h('span', { text: shortError(error) })), h('span', { class: 'error-hint', text: 'View logs' }), icon('chevron-down'));
      const entries = (Array.isArray(logs) ? logs : []).slice(0, 30);
      details.append(...(entries.length ? entries : [{ label: 'Request failed', detail: String(error || 'Unknown error'), level: 'error' }]).map((item, i) =>
        h('div', { class: 'error-log-entry' }, h('span', { class: 'error-log-dot' }), h('div', { class: 'error-log-content' },
          h('b', { text: item.label || ('Event ' + (i + 1)) }),
          item.detail ? h('pre', { text: String(item.detail).slice(0, 5000) }) : null))));
      b.body.append(h('div', { class: 'error-box' }, head, details));
    }
    const finish = (b, text) => { b.el.classList.remove('working'); b.thinking.remove(); if (text) { b.tools.replaceChildren(h('button', { type: 'button', class: 'link-btn', onclick: () => window.Lib.copy(text) }, icon('copy'), 'Copiar')); if (!vs.spoken || vs.token !== voiceOutputToken) speakAnswer(text); } };
    // Preenche um bloco da IA com uma resposta já salva.
    function fill(b, m) {
      b.steps.replaceChildren(); b.fl.replaceChildren(); b.research.replaceChildren(); b.imageOutput.replaceChildren(); b._webResearch = null;
      for (const source of m.webSources || []) addWebSource(b, source); for (const image of m.images || []) addGeneratedImage(b, image);
      for (const s of m.steps || []) step(b, s.label, s.ok);
      b.body.replaceChildren(markdown(m.text || ''));
      if (m.error) showError(b, m.error, m.errorLogs || []);
      if (m.stopped) b.body.append(h('p', { class: 'muted', text: 'Resposta interrompida.' }));
      for (const f of m.files || []) b.fl.append(fileChip(f));
      finish(b, m.text);
    }
    for (const m of conv ? conv.msgs : []) {
      if (m.role === 'user') feed.append(userBubble(m.text, m.files));
      else { const b = botBlock(); fill(b, m); feed.append(b.el); }
    }

    // Lembra a conversa com resposta que a pessoa ainda não viu, para reabrir quando ela voltar.
    const pendingKey = 'nb.ai.pending.' + S.user.id;
    const remember = (id) => { try { if (id) localStorage.setItem(pendingKey, id); else localStorage.removeItem(pendingKey); } catch { /* sem armazenamento */ } };
    const seen = () => { if (node.isConnected && document.visibilityState === 'visible') remember(''); };

    let stopAsked = false;
    const askStop = () => { stopAsked = true; if (chatId) api('POST', `/api/ai/chats/${chatId}/stop`, {}).catch(() => {}); };
    // Espera o app voltar para a frente e a internet voltar.
    const awake = () => new Promise((resolve) => {
      const check = () => { if (document.visibilityState !== 'visible' || navigator.onLine === false) return; document.removeEventListener('visibilitychange', check); window.removeEventListener('online', check); resolve(); };
      document.addEventListener('visibilitychange', check); window.addEventListener('online', check); check();
    });

    // Acompanha a resposta. Se a conexão cair, reconecta: o servidor continua gerando.
    async function follow(b, res) {
      box.running(true); live = { id: chatId, node }; document.body.dataset.streaming = '1'; b.el.classList.add('working');
      let streamedVoice = false, statusSeen = 0, answer = '', frame = 0, changed = false, done = false, tries = 0, streamError = null;
      const paint = () => { frame = 0; const near = node.isConnected && window.innerHeight + window.scrollY > document.body.scrollHeight - 140; const privateView = answer.replace(/```nairbo[\s\S]*$/i, ''); b.body.replaceChildren(markdown(privateView)); if (near) toEnd(); };
      // Cada etapa fica na tela por um tempo mínimo, senão as rápidas passam sem ninguém ver.
      let queue = [], timer = 0;
      const show = () => {
        const next = queue.shift(); if (!next) { timer = 0; return; }
        b.thinking.dataset.stage = next.kind; b.thinkingText.textContent = (window.I18n ? window.I18n.toEnglishStatus(next.text) : next.text).replace(/[.…]+$/, '') + '…'; if (b.activity) b.activity.append(h('div', { class: 'error-log-entry' }, h('span', { class: 'error-log-dot' }), h('div', { class: 'error-log-content' }, h('b', { text: next.text }), h('pre', { text: 'Etapa de processamento' }))));
        if (!b.thinking.isConnected) b.tools.before(b.thinking);
        timer = setTimeout(show, 1100);
      };
      const setStatus = (text, kind) => { queue = [...queue.slice(-3), { text, kind: kind || stageOf(text) }]; if (!timer) show(); };
      const hush = () => { clearTimeout(timer); timer = 0; queue = []; b.thinking.remove(); };
      const reset = () => { if (streamedVoice) { vsBegin(); } b.el.querySelectorAll('.st-shelf, .st-ask').forEach((x) => x.remove()); answer = ''; b.steps.replaceChildren(); b.fl.replaceChildren(); b.imageOutput.replaceChildren(); b.body.replaceChildren(); };
      const handle = (ev) => {
        if (ev.t === 'chat') { chatId = ev.id; live.id = ev.id; remember(ev.id); if (stopAsked) askStop(); }
        else if (ev.t === 'status') { setStatus(ev.text, ev.kind); if (++statusSeen > 1) voiceWorkStart(ev.text); }
        else if (ev.t === 'step') { step(b, ev.label, ev.ok); if (voiceWorking) workStep.textContent = ev.label; }
        else if (ev.t === 'text') { if (ev.v.trim()) hush(); if (voiceMode) { if (!streamedVoice) { vsBegin(); streamedVoice = true; } vsFeed(ev.v); } answer += ev.v; if (!frame) frame = requestAnimationFrame(paint); }
        else if (ev.t === 'file') { b.fl.append(fileChip(ev.file)); voiceWorkFile(ev.file); }
        else if (ev.t === 'image') { if (ev.phase === 'start') { b.imageOutput.replaceChildren(h('div', { class: 'ai-image-pending', role: 'status' }, h('div', { class: 'ai-image-pending-copy' }, h('span', { class: 'ai-sparkdots', 'aria-hidden': 'true' }, h('i'), h('i'), h('i')), h('b', { class: 'ai-shine-text', text: 'Criando sua imagem' })), h('div', { class: 'ai-aurora', 'aria-hidden': 'true' }, h('i'), h('i'), h('i'), h('i'), h('span', { class: 'ai-aurora-sweep' }), h('span', { class: 'ai-aurora-grain' })))); } else if (ev.phase === 'done') addGeneratedImage(b, ev.image); else if (ev.phase === 'error') { const pending = b.imageOutput.querySelector('.ai-image-pending'); if (pending) pending.replaceChildren(icon('alert-circle'), h('span', { text: ev.error || 'Não foi possível gerar a imagem.' })); } }
        else if (ev.t === 'studio_call') { setStatus('Trabalhando no Rustudio', 'build'); window.Studio.run(ev, chatId, b).catch(() => {}); }
        else if (ev.t === 'studio_models') window.Studio.models(b, ev.models, (m) => { if (live) { toast('Espere a resposta terminar.'); return; } send(`Insira no meu jogo o modelo "${m.nome}" (ID ${m.id}).`, []); });
        else if (ev.t === 'usage') paintQuota(ev.usage);\n        else if (ev.t === 'changed') changed = true;
        else if (ev.t === 'websearch') { if (ev.phase === 'start') { b.research.replaceChildren(); b._webResearch = null; const q = String(ev.query || ''); const target = /github/i.test(q) ? 'Pesquisando no GitHub…' : 'Pesquisando na web…'; b.research.append(h('div', { class: 'web-research-pending' }, h('span', { class: 'web-research-pulse' }), h('span', { text: target }))); } else if (ev.phase === 'source' && ev.source) addWebSource(b, ev.source); else if (ev.phase === 'done' && b._webResearch) { b._webResearch.classList.add('complete'); const n = b._webResearch.querySelector('.web-research-favicons')?.children.length || 0; const label = b._webResearch.querySelector('.web-research-count'); if (label) label.textContent = n ? `Pesquisado em ${n} ${n === 1 ? 'site' : 'sites'}` : 'Pesquisa concluída'; } }
        else if (ev.t === 'log') { if (!b._errorLogs) b._errorLogs = []; b._errorLogs.push(ev.entry); if (b.activity) b.activity.append(h('div', { class: 'error-log-entry' }, h('span', { class: 'error-log-dot' }), h('div', { class: 'error-log-content' }, h('b', { text: ev.entry && ev.entry.label || 'Registro' }), ev.entry && ev.entry.detail ? h('pre', { text: String(ev.entry.detail).slice(0, 2000) }) : null))); }
        else if (ev.t === 'error') { b.body.replaceChildren(); showError(b, ev.error, ev.logs || b._errorLogs || []); }
        else if (ev.t === 'done') { done = true; changed = changed || ev.changed; if (ev.stopped) b.body.append(h('p', { class: 'muted', text: 'Resposta interrompida.' })); }
      };
      while (!done) {
        try {
          if (res) {
            const reader = res.body.getReader(), dec = new TextDecoder(); let buf = '';
            for (;;) {
              const part = await reader.read(); if (part.done) break;
              tries = 0; buf += dec.decode(part.value, { stream: true }); let i;
              while ((i = buf.indexOf('\n')) >= 0) { const ev = JSON.parse(buf.slice(0, i)); buf = buf.slice(i + 1); handle(ev); }
            }
          }
        } catch (e) { streamError = e; /* conexão caiu: mostra o erro real e tenta reconectar */ }
        if (done) break;
        const connectionError = streamError && streamError.message ? streamError.message : 'conexão interrompida';
        setStatus('Reconnecting…', 'recover');
        if (!b._errorLogs) b._errorLogs = [];
        b._errorLogs.push({ label: 'Stream connection interrupted', detail: connectionError });
        streamError = null;
        await awake(); await new Promise((r) => setTimeout(r, Math.min(8000, 800 * ++tries)));
        try {
          res = await fetch(`/api/ai/chats/${chatId}/stream`, { credentials: 'same-origin' });
          if (res.ok) { reset(); continue; }
          if (res.status === 401) { const data = await res.json().catch(() => ({})); showError(b, data.error || 'Invalid session', [{ label: 'Authentication failed', detail: data.error || 'HTTP 401' }]); break; }
          if (res.status === 404) { // terminou enquanto estávamos fora
            const last = (await api('GET', '/api/ai/chats/' + chatId)).chat.msgs.at(-1);
            if (frame) cancelAnimationFrame(frame);
            fill(b, last && last.role === 'model' ? last : { error: 'HTTP 404: o servidor não encontrou uma resposta salva para esta conversa.' });
            answer = ''; changed = true; break;
          }
          res = null;
        } catch { res = null; }
      }
      hush(); voiceWorkEnd(); if (streamedVoice) vsFlush();
      if (frame) cancelAnimationFrame(frame);
      const errs = [...b.body.querySelectorAll(':scope > .error-box, :scope > p.error-text, :scope > p.muted')];
      if (answer) b.body.replaceChildren(markdown(answer), ...errs);
      if (answer || !b.tools.hasChildNodes()) finish(b, answer);
      box.running(false); if (live && live.node === node) live = null; delete document.body.dataset.streaming; stopAsked = false;
      seen();
      if (changed) { try { await S.refresh(); document.dispatchEvent(new CustomEvent('nb:data')); } catch { /* atualiza no próximo carregamento */ } }
    }

    async function send(text, files, model = selectedModel) {
      if (!info.ready) { toast('Configure uma chave de API no servidor para ativar a IA.', { error: true }); box.fill(text); return; }
      node.classList.remove('ai-empty'); feed.append(userBubble(text, files)); const b = botBlock(model); feed.append(b.el); toEnd();
      stopAsked = false; box.running(true);
      let res;
      try {
        await S.flush();
        const studioState = await window.Studio.status();
        res = await fetch('/api/ai/chat', { method: 'POST', credentials: 'same-origin', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ text, chat: chatId, files: files.map((f) => f.id), model, effort: box.getEffort(), connectors: box.getConnectors(), studio: studioState }) });
        if (!res.ok) throw new Error((await res.json().catch(() => ({}))).error || 'Não consegui enviar.');
      } catch (e) {
        showError(b, e.message, [{ label: 'Request failed', detail: e.message }]); finish(b, ''); box.running(false); return;
      }
      await follow(b, res);
    }

    const box = composer({ onSend: send, onStop: askStop, onVoice: openVoice, model: selectedModel, onModelChange: (model) => { selectedModel = model; } });
    const history = async () => {
      const list = (await api('GET', '/api/ai/chats')).chats; let close;
      modal({ title: 'Conversas', body: list.length ? h('ul', { class: 'rows' }, list.map((c) => h('li', { class: 'row-line' }, h('button', { type: 'button', class: 'row-click', onclick: () => { close(null); ctx.go('ia/' + c.id); } }, h('b', { text: c.title }), h('span', { class: 'muted', text: new Date(c.updated).toLocaleString('pt-BR') })), h('button', { type: 'button', class: 'icon-btn', 'aria-label': 'Excluir conversa', onclick: async (e) => { const li = e.currentTarget.closest('li'); await api('DELETE', '/api/ai/chats/' + c.id); li.remove(); if (c.id === chatId) { close(null); location.hash = '#/ia'; ctx.rerender(); } } }, icon('trash'))))) : h('p', { class: 'muted', text: 'Nenhuma conversa ainda.' }), onOpen: (d, c) => { close = c; } });
    };
    const fresh = () => { remember(''); if (location.hash === '#/ia') ctx.rerender(); else ctx.go('ia'); };
    node.append(
      h('div', { class: 'ai-top' }, h('button', { type: 'button', class: 'btn btn-ghost btn-sm', onclick: history }, icon('list'), 'Conversas'), h('button', { type: 'button', class: 'btn btn-ghost btn-sm', onclick: () => { if (!live) fresh(); } }, icon('plus'), 'Nova')),\n      quotaBar,
      h('div', { class: 'ai-hero' }, window.ChatStage.mark(), h('h1', { text: 'Como posso ajudar hoje?' }), info.ready ? null : h('p', { class: 'callout', text: 'A IA ainda não está ativa: configure as variáveis de API no servidor e reinicie.' })),
      feed,
      h('div', { class: 'ai-dock' }, window.ChatStage.liquid(), box.el, h('p', { class: 'ai-note', text: 'A IA pode errar. Confira informações importantes.' })),
      h('div', { class: 'suggests' }, SUGGESTIONS.map(([ic, label, t]) => h('button', { type: 'button', class: 'suggest rip-host', onclick: () => box.fill(t) }, icon(ic), h('span', { text: label })))));
    if (window.__aiDraft) { const d = window.__aiDraft; window.__aiDraft = null; setTimeout(() => (info.ready ? send(d.text, d.files) : box.fill(d.text)), 0); }
    if (conv && info.running === conv.id) { const b = botBlock(); feed.append(b.el); follow(b, null); }
    else if (conv) { try { localStorage.removeItem(pendingKey); } catch { /* ok */ } }
    if (conv) toEnd();
    try { const r = sessionStorage.getItem('nb.rascunho'); if (r) { sessionStorage.removeItem('nb.rascunho'); setTimeout(() => box.fill(r), 0); } } catch { /* sem armazenamento */ }
    return node;
  };
  window.AI = { composer, upload, fileChip, viewImage, previewHTML, spark, markdown, ACCEPT };
})();
