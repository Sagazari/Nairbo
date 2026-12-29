/* Rustudio no aparelho: conversa com o app por MCP, executa o que o Scup pedir e mostra o que acontece. */
(function () {
  const { h, icon } = UI;
  const S = window.Store;
  const tokenKey = (id) => 'nb.mc.' + id;
  // O token fica só neste aparelho; nunca vai para a conta nem para o servidor.
  const getToken = (id) => { try { return localStorage.getItem(tokenKey(id)) || ''; } catch { return ''; } };
  const setToken = (id, v) => { try { v ? localStorage.setItem(tokenKey(id), v) : localStorage.removeItem(tokenKey(id)); } catch { /* sem armazenamento */ } };

  const connector = () => (Array.isArray(S.data.prefs?.manualConnectors) ? S.data.prefs.manualConnectors : [])
    .find((c) => c.kind === 'rustudio' && !/:47831/.test(c.url) && c.enabled !== false);

  async function rpc(url, token, method, params, timeout = 15000) {
    // Rustudio remoto usa a URL completa /__mcp/<session> e autentica com Bearer.
    // Não anexar o Bearer ao caminho: o segmento da URL identifica a sessão.
    const res = await fetch(url.replace(/\/$/, ''), {
      method: 'POST', cache: 'no-store', signal: AbortSignal.timeout(timeout),
      headers: {
        'content-type': 'application/json',
        accept: 'application/json, text/event-stream',
        authorization: 'Bearer ' + token,
      },
      body: JSON.stringify({ jsonrpc: '2.0', id: Date.now(), method, params }),
    });
    if (res.status === 401 || res.status === 403) throw new Error('O Rustudio recusou o token.');
    if (!res.ok) throw new Error('O Rustudio respondeu HTTP ' + res.status + '.');
    const data = await res.json();
    if (data.error) throw new Error(data.error.message || 'Erro no Rustudio.');
    return data.result;
  }
  const hello = (url, token, timeout) => rpc(url, token, 'initialize', { protocolVersion: '2025-06-18', capabilities: {}, clientInfo: { name: 'nairbo', version: '1.0.0' } }, timeout);

  // '' = sem conector; 'online' ou 'offline'.
  async function status() {
    const c = connector(); if (!c) return '';
    const token = getToken(c.id); if (!token) return 'offline';
    try { await hello(c.url, token, 4000); return 'online'; } catch { return 'offline'; }
  }

  let toolCache = null;
  async function tools(c, token) {
    if (toolCache?.url !== c.url) toolCache = { url: c.url, list: (await rpc(c.url, token, 'tools/list', {})).tools || [] };
    return toolCache.list;
  }

  // Foto grande vira JPEG menor antes de subir para a IA.
  async function shrink(image) {
    const img = new Image();
    img.src = `data:${image.mimeType};base64,${image.data}`;
    await img.decode();
    const k = Math.min(1, 1024 / Math.max(img.width, img.height));
    const cv = document.createElement('canvas'); cv.width = Math.round(img.width * k); cv.height = Math.round(img.height * k);
    cv.getContext('2d').drawImage(img, 0, 0, cv.width, cv.height);
    return { mimeType: 'image/jpeg', data: cv.toDataURL('image/jpeg', 0.82).split(',')[1] };
  }

  function ask(block, title, code, allowAll) {
    return new Promise((resolve) => {
      const done = (yes) => { card.remove(); resolve(yes); };
      const card = h('div', { class: 'st-ask', role: 'alertdialog', 'aria-label': title },
        h('div', { class: 'st-ask-head' }, h('img', { src: '/assets/brands/rustudio.png', alt: '' }), h('div', {}, h('b', { text: 'O Scup quer mexer no seu jogo' }), h('span', { text: title.slice(0, 200) }))),
        code ? h('details', {}, h('summary', { text: 'Ver o código' }), h('pre', { text: code.slice(0, 8000) })) : null,
        h('div', { class: 'st-ask-row' },
          h('button', { type: 'button', class: 'st-no', text: 'Negar', onclick: () => done(false) }),
          allowAll && h('button', { type: 'button', class: 'st-all', text: 'Permitir tudo nesta resposta', onclick: () => { allowAll(); done(true); } }),
          h('button', { type: 'button', class: 'st-yes', text: 'Permitir', onclick: () => done(true) })));
      block.tools.before(card); card.scrollIntoView({ block: 'nearest' });
    });
  }

  function photo(block, image) {
    block.imageOutput.append(h('img', { class: 'st-shot', alt: 'Visão 3D do Rustudio', src: `data:${image.mimeType};base64,${image.data}` }));
  }

  // Executa um pedido vindo do servidor. O "claim" garante que ele rode uma vez só.
  async function run(ev, chatId, block) {
    const post = (body) => fetch(`/api/ai/chats/${chatId}/studio`, { method: 'POST', credentials: 'same-origin', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ call: ev.id, ...body }) });
    if (!(await post({ claim: true })).ok) return;
    let result;
    try {
      const c = connector(); const token = c && getToken(c.id);
      if (!token) throw new Error('O conector do Rustudio está desligado ou sem token neste aparelho.');
      if (ev.list !== undefined) {
        const words = ev.list.toLowerCase().split(/\s+/).filter(Boolean);
        const found = (await tools(c, token)).filter((t) => words.every((w) => (t.name + ' ' + t.description).toLowerCase().includes(w))).slice(0, 40);
        result = { text: JSON.stringify(found.map((t) => ({ nome: t.name, descricao: String(t.description).slice(0, 160), argumentos: Object.keys(t.inputSchema?.properties || {}), obrigatorios: t.inputSchema?.required }))) };
      } else {
        let question = ev.confirm;
        if (ev.check) {
          const info = (await tools(c, token)).find((t) => t.name === ev.tool);
          if (!info) throw new Error('Essa ferramenta não existe no Rustudio.');
          if (!info.annotations?.readOnlyHint) question = 'Usar a ferramenta ' + ev.tool + ' ' + JSON.stringify(ev.arguments);
        }
        // Apagar e restaurar sempre perguntam, mesmo depois de "Permitir tudo".
        if (question && (ev.always || (c.confirm !== false && !block.allowStudio)) && !(await ask(block, question, ev.code, ev.always ? null : () => { block.allowStudio = true; }))) throw new Error('A pessoa negou a permissão.');
        const out = await rpc(c.url, token, 'tools/call', { name: ev.tool, arguments: ev.arguments }, 120000);
        const content = out?.content || [];
        const text = content.filter((x) => x.type === 'text').map((x) => x.text).join('\n');
        let image = content.find((x) => x.type === 'image');
        if (image) { image = await shrink(image); photo(block, image); }
        result = out?.isError ? { error: text || 'O Rustudio devolveu um erro.' } : { text, image };
      }
    } catch (e) {
      result = { error: e.name === 'TimeoutError' || e.name === 'TypeError' ? 'O Rustudio não respondeu. Deixe o app aberto (tela dividida ajuda).' : e.message };
    }
    await post({ result });
  }

  // Cartões dos modelos encontrados, com foto e botão de inserir.
  function models(block, list, onPick) {
    const shelf = h('div', { class: 'st-shelf' }, list.map((m) => h('article', { class: 'st-model' },
      m.foto ? h('img', { src: m.foto, alt: '', loading: 'lazy' }) : h('span', { class: 'st-model-blank' }, icon('grid')),
      h('b', { text: m.nome }),
      h('small', { text: [m.criador + (m.verificado ? ' ✓' : ''), m.aprovacao !== null ? m.aprovacao + '% gostaram' : ''].filter(Boolean).join(' · ') }),
      m.tem_scripts ? h('small', { class: 'st-warn', text: 'Tem scripts (são removidos)' }) : null,
      h('button', { type: 'button', text: 'Inserir', onclick: () => onPick(m) }))));
    block.tools.before(shelf);
  }

  window.Studio = { getToken, setToken, status, run, models, test: (url, token) => hello(url, token, 15000) };
})();
