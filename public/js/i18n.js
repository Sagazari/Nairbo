/* Tradução da interface. O texto-fonte é português do Brasil; em outros idiomas o servidor traduz (Gemini) e o resultado fica em cache.
   Não traduz: mensagens da IA, mensagens digitadas por pessoas (chat, salas, chamados), código e campos de texto. */
(function () {
  const KEY = 'nb_lang';
  const CODES = ['pt-BR', 'en', 'es', 'fr', 'de', 'it', 'nl', 'sv', 'da', 'no', 'fi', 'is', 'pl', 'cs', 'sk', 'hu', 'ro', 'bg', 'el', 'hr', 'sr', 'sl', 'uk', 'ru', 'lt', 'lv', 'et', 'tr', 'ar', 'he', 'fa', 'ur', 'hi', 'bn', 'ta', 'te', 'mr', 'gu', 'pa', 'ne', 'si', 'th', 'vi', 'id', 'ms', 'fil', 'zh', 'zh-TW', 'ja', 'ko', 'sw', 'af', 'am', 'ha', 'yo', 'zu', 'ca', 'eu', 'gl', 'cy', 'ga', 'sq', 'hy', 'az', 'ka', 'kk', 'uz', 'mn', 'km', 'lo', 'my', 'pt-PT', 'la'];
  const RTL = ['ar', 'he', 'fa', 'ur'];
  const SKIP = 'script,style,noscript,pre,code,textarea,input,svg,canvas,[translate="no"],.notranslate,.msg,.bubble,.md,.d-msg,[contenteditable="true"]';
  const ATTRS = ['placeholder', 'title', 'aria-label', 'alt'];
  const MAX_LEN = 400, BATCH = 50;

  let lang = 'pt-BR';
  try { lang = localStorage.getItem(KEY) || 'pt-BR'; } catch { /* sem armazenamento: usa português */ }
  if (!CODES.includes(lang)) lang = 'pt-BR';

  const nativeName = (code) => { try { return new Intl.DisplayNames([code], { type: 'language' }).of(code) || code; } catch { return code; } };
  const options = () => CODES.map((code) => ({ code, label: code === 'pt-BR' ? 'Português (Brasil)' : (nativeName(code).charAt(0).toLocaleUpperCase(code) + nativeName(code).slice(1)) }));
  const setLang = (code) => { try { localStorage.setItem(KEY, code); } catch { /* ignora */ } location.reload(); };

  const api = { get lang() { return lang; }, options, setLang, active: lang !== 'pt-BR' };
  window.I18N = api;
  document.documentElement.lang = lang;
  document.documentElement.dir = RTL.includes(lang.split('-')[0]) ? 'rtl' : 'ltr';
  if (lang === 'pt-BR') return; // português: nada a fazer, zero custo

  // ---- cache (memória + localStorage) ----
  const CK = 'nb_i18n_' + lang;
  let cache = {};
  try { cache = JSON.parse(localStorage.getItem(CK) || '{}') || {}; } catch { cache = {}; }
  let saveTimer = 0;
  const save = () => { clearTimeout(saveTimer); saveTimer = setTimeout(() => { try { const keys = Object.keys(cache); if (keys.length > 4000) for (const k of keys.slice(0, keys.length - 4000)) delete cache[k]; localStorage.setItem(CK, JSON.stringify(cache)); } catch { /* cheio */ } }, 800); };

  // ---- fila de tradução ----
  const waiting = new Map(); // texto → [funções que aplicam]
  let flushing = false, timer = 0, blockedUntil = 0, warned = false;
  const queue = (text, apply) => { const list = waiting.get(text); if (list) list.push(apply); else waiting.set(text, [apply]); clearTimeout(timer); timer = setTimeout(flush, 120); };
  async function flush() {
    if (flushing || !waiting.size) return;
    if (Date.now() < blockedUntil) { timer = setTimeout(flush, blockedUntil - Date.now()); return; }
    flushing = true;
    try {
      while (waiting.size) {
        const batch = [...waiting.keys()].slice(0, BATCH);
        let data;
        try {
          const res = await fetch('/api/i18n/translate', { method: 'POST', credentials: 'same-origin', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ lang, strings: batch }) });
          data = await res.json().catch(() => ({}));
          if (!res.ok) throw new Error(data.error || 'HTTP ' + res.status);
        } catch (e) {
          blockedUntil = Date.now() + 20000;
          for (const s of batch) waiting.delete(s); // fica em português; tenta de novo quando algo novo aparecer
          if (!warned && window.UI && UI.toast) { warned = true; UI.toast('Tradução indisponível agora: ' + (e.message || 'tente de novo')); }
          break;
        }
        const out = data.translations || {};
        paused = true;
        for (const s of batch) { const t = out[s]; const apply = waiting.get(s) || []; waiting.delete(s); if (typeof t === 'string' && t) { cache[s] = t; apply.forEach((fn) => fn(t)); } }
        observer.takeRecords(); paused = false; save();
      }
    } finally { flushing = false; if (waiting.size) timer = setTimeout(flush, 300); }
  }

  // ---- DOM ----
  const textState = new WeakMap(); // nó de texto → último texto que escrevemos
  const attrState = new WeakMap(); // elemento → { atributo: último valor que escrevemos }
  let paused = false;
  const eligible = (el) => !!el && !el.closest(SKIP);
  const wanted = (s) => s && s.length <= MAX_LEN && /\p{L}/u.test(s);

  function doText(node) {
    const raw = node.nodeValue; if (!raw || textState.get(node) === raw) return;
    const el = node.parentElement; if (!eligible(el)) return;
    const text = raw.trim(); if (!wanted(text)) return;
    const lead = raw.slice(0, raw.indexOf(text)), trail = raw.slice(raw.indexOf(text) + text.length);
    const put = (t) => { if (node.nodeValue === raw) { const v = lead + t + trail; node.nodeValue = v; textState.set(node, v); } };
    if (cache[text]) { paused = true; put(cache[text]); paused = false; } else queue(text, put);
  }
  function doAttr(el, name) {
    const raw = el.getAttribute(name); if (!raw) return;
    const written = attrState.get(el); if (written && written[name] === raw) return;
    if (!eligible(el)) return;
    const text = raw.trim(); if (!wanted(text)) return;
    const put = (t) => { if (el.getAttribute(name) === raw) { el.setAttribute(name, t); const w = attrState.get(el) || {}; w[name] = t; attrState.set(el, w); } };
    if (cache[text]) { paused = true; put(cache[text]); paused = false; } else queue(text, put);
  }
  function scan(root) {
    if (root.nodeType === 3) { doText(root); return; }
    if (root.nodeType !== 1) return;
    if (!eligible(root.parentElement) && root.parentElement) return;
    const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
    for (let n = walker.nextNode(); n; n = walker.nextNode()) doText(n);
    const els = [root, ...root.querySelectorAll(ATTRS.map((a) => `[${a}]`).join(','))];
    for (const el of els) for (const a of ATTRS) if (el.hasAttribute && el.hasAttribute(a)) doAttr(el, a);
  }

  const observer = new MutationObserver((records) => {
    if (paused) return;
    for (const r of records) {
      if (r.type === 'childList') r.addedNodes.forEach(scan);
      else if (r.type === 'characterData') doText(r.target);
      else if (r.type === 'attributes') doAttr(r.target, r.attributeName);
    }
  });

  function start() {
    scan(document.body);
    if (document.title && wanted(document.title)) { const t = document.title; if (cache[t]) document.title = cache[t]; else queue(t, (x) => { document.title = x; }); }
    observer.observe(document.body, { childList: true, subtree: true, characterData: true, attributes: true, attributeFilter: ATTRS });
  }
  if (document.body) start(); else document.addEventListener('DOMContentLoaded', start);
})();
