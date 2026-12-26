/* Peças de interface compartilhadas: criar elementos, ícones, onda no clique, carregamento, avisos e janelas. */
(function () {
  const NS = 'http://www.w3.org/2000/svg';
  // Cria elementos. Todo texto entra por textContent, nunca como HTML.
  function h(tag, props, ...kids) {
    const n = document.createElement(tag);
    for (const [k, v] of Object.entries(props || {})) {
      if (v == null || v === false) continue;
      if (k === 'text') n.textContent = v;
      else if (k === 'class') n.className = v;
      else if (k.startsWith('on') && typeof v === 'function') n.addEventListener(k.slice(2), v);
      else if (k === 'value') n.value = v;
      else n.setAttribute(k, v === true ? '' : String(v));
    }
    append(n, kids); return n;
  }
  function append(n, kids) { for (const k of kids.flat(Infinity)) if (k != null && k !== false) n.append(k.nodeType ? k : document.createTextNode(String(k))); return n; }
  function svg(tag, attrs, ...kids) { const n = document.createElementNS(NS, tag); for (const [k, v] of Object.entries(attrs || {})) n.setAttribute(k, String(v)); append(n, kids); return n; }

  // Ícones (traço único, estilo simples). Cada um é uma lista de caminhos.
  const PATHS = {
    'badge-check': 'M9 12l2 2 4-4M12 22a10 10 0 110-20 10 10 0 010 20zM16 3.5l1.5-2 1.5 2 2.5.5-1.5 2 0 2.5-2.5-1-2.5 1 0-2.5-1.5-2z',
    ban: 'M12 22a10 10 0 110-20 10 10 0 010 20zM5 5l14 14',
    unlock: 'M6 11V7a4 4 0 017.8-1M6 11h12v10H6zM12 15v2',
    phone: 'M22 16.92v3a2 2 0 01-2.18 2 19.79 19.79 0 01-8.63-3.07 19.5 19.5 0 01-6-6 19.79 19.79 0 01-3.07-8.67A2 2 0 014.11 2h3a2 2 0 012 1.72 12.84 12.84 0 00.7 2.81 2 2 0 01-.45 2.11L8.09 9.91a16 16 0 006 6l1.27-1.27a2 2 0 012.11-.45 12.84 12.84 0 002.81.7A2 2 0 0122 16.92z',
    spark: 'M12 3l2 7 7 2-7 2-2 7-2-7-7-2 7-2z',
    file: 'M14 3H7a2 2 0 00-2 2v14a2 2 0 002 2h10a2 2 0 002-2V8zM14 3v5h5M9 13h6M9 17h6',
    'graduation-cap': 'M2 9l10-5 10 5-10 5zM6 11.5V16c0 1.5 2.7 3 6 3s6-1.5 6-3v-4.5M22 9v6', 'clipboard-list': 'M9 4h6v3H9zM8 5.5H6a1 1 0 00-1 1V20a1 1 0 001 1h12a1 1 0 001-1V6.5a1 1 0 00-1-1h-2M9 12h.01M9 16h.01M12.5 12H16M12.5 16H16', 'pen-line': 'M12 20h9M16.5 3.5a2.1 2.1 0 013 3L7 19l-4 1 1-4z',
    'chevron-down': 'M6 9l6 6 6-6', globe: 'M12 22a10 10 0 100-20 10 10 0 000 20zM2 12h20M12 2a15 15 0 010 20M12 2a15 15 0 000 20', 'alert-circle': 'M12 22a10 10 0 100-20 10 10 0 000 20zM12 8v5M12 16.5h.01',
    'external-link': 'M14 4h6v6M20 4l-9 9M18 14v5a1 1 0 01-1 1H5a1 1 0 01-1-1V7a1 1 0 011-1h5', 'arrow-right': 'M5 12h14M13 6l6 6-6 6', 'arrow-left': 'M19 12H5M11 6l-6 6 6 6', 'shield-check': 'M12 3l8 3v6c0 5-3.5 8-8 9-4.5-1-8-4-8-9V6zM9 12l2 2 4-4', maximize: 'M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5', 'volume-2': 'M11 5L6 9H3v6h3l5 4zM15.5 8.5a5 5 0 010 7M18.5 5.5a9 9 0 010 13',
    audio: 'M3 10v4M7 6v12M11 3v18M15 7v10M19 10v4', mic: 'M12 2a3 3 0 00-3 3v7a3 3 0 006 0V5a3 3 0 00-3-3zM19 10v2a7 7 0 01-14 0v-2M12 19v3M8 22h8', 'mic-off': 'M3 3l18 18M9 9v3a3 3 0 005.1 2.1M15 9V5a3 3 0 00-5.8-1M19 10v2a7 7 0 01-1.2 3.9M5 10v2a7 7 0 006 6.9M12 19v3M8 22h8', 'phone-off': 'M4 4l16 16M8.5 8.5A13 13 0 004 10c0 5.5 4.5 10 10 10 .5 0 1-.1 1.5-.2M14.5 5.1A13 13 0 0120 10c0 1-.1 2-.4 2.9',
    hash: 'M4 9h16M4 15h16M10 3L8 21M16 3l-2 18', grid: 'M5 5h.01M12 5h.01M19 5h.01M5 12h.01M12 12h.01M19 12h.01M5 19h.01M12 19h.01M19 19h.01', help: 'M12 22a10 10 0 100-20 10 10 0 000 20zM9.5 9a2.5 2.5 0 014.9.7c0 1.7-2.4 2.2-2.4 3.8M12 17.5h.01', send: 'M22 2L11 13M22 2l-7 20-4-9-9-4z', crown: 'M3 8l4.5 4L12 5l4.5 7L21 8l-2 11H5z', camera: 'M3 8h4l2-3h6l2 3h4v12H3zM12 17a4 4 0 100-8 4 4 0 000 8z', 'user-plus': 'M9 11a4 4 0 100-8 4 4 0 000 8zM2 21a7 7 0 0114 0M19 8v6M16 11h6',
    home: 'M3 11l9-8 9 8M5 10v10h5v-6h4v6h5V10', wallet: 'M3 7h16a2 2 0 012 2v9a2 2 0 01-2 2H5a2 2 0 01-2-2V7zm0 0V6a2 2 0 012-2h11M17 14h.01', list: 'M8 6h13M8 12h13M8 18h13M3 6h.01M3 12h.01M3 18h.01',
    pie: 'M12 3v9h9a9 9 0 11-9-9zM15 3.5A9 9 0 0120.5 9H15z', target: 'M12 21a9 9 0 100-18 9 9 0 000 18zm0-5a4 4 0 100-8 4 4 0 000 8zm0-3a1 1 0 100-2 1 1 0 000 2z', calendar: 'M4 6h16v14H4zM4 10h16M8 3v4M16 3v4',
    chart: 'M4 20V10M10 20V4M16 20v-7M22 20H2', check: 'M5 12l5 5L20 7', tasks: 'M9 11l3 3 8-8M20 12v7a2 2 0 01-2 2H6a2 2 0 01-2-2V7a2 2 0 012-2h9', note: 'M6 3h9l5 5v13H6zM14 3v6h6M9 13h8M9 17h6',
    habit: 'M12 3l2.5 5.5L20 9l-4 4 1 6-5-3-5 3 1-6-4-4 5.5-.5z', cart: 'M3 4h2l2.4 11h10.2L20 7H6M9 20h.01M17 20h.01', timer: 'M12 8v5l3 2M9 2h6M12 21a8 8 0 100-16 8 8 0 000 16z', tools: 'M14.7 6.3a4 4 0 00-5.4 5.4L3 18l3 3 6.3-6.3a4 4 0 005.4-5.4l-3 3-2.4-.6-.6-2.4z',
    settings: 'M12 15a3 3 0 100-6 3 3 0 000 6zM19.4 15a1.7 1.7 0 00.3 1.8l.1.1a2 2 0 11-2.8 2.8l-.1-.1a1.7 1.7 0 00-1.8-.3 1.7 1.7 0 00-1 1.5V21a2 2 0 11-4 0v-.1a1.7 1.7 0 00-1.1-1.5 1.7 1.7 0 00-1.8.3l-.1.1a2 2 0 11-2.8-2.8l.1-.1a1.7 1.7 0 00.3-1.8 1.7 1.7 0 00-1.5-1H3a2 2 0 110-4h.1a1.7 1.7 0 001.5-1.1 1.7 1.7 0 00-.3-1.8l-.1-.1a2 2 0 112.8-2.8l.1.1a1.7 1.7 0 001.8.3H9a1.7 1.7 0 001-1.5V3a2 2 0 114 0v.1a1.7 1.7 0 001 1.5 1.7 1.7 0 001.8-.3l.1-.1a2 2 0 112.8 2.8l-.1.1a1.7 1.7 0 00-.3 1.8V9a1.7 1.7 0 001.5 1H21a2 2 0 110 4h-.1a1.7 1.7 0 00-1.5 1z',
    plus: 'M12 5v14M5 12h14', x: 'M6 6l12 12M18 6L6 18', eye: 'M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12zm10 3a3 3 0 100-6 3 3 0 000 6z', eyeoff: 'M3 3l18 18M10.6 6.1A9.7 9.7 0 0112 6c6 0 10 6 10 6a17 17 0 01-3.2 3.8M6.5 6.5A16 16 0 002 12s4 7 10 7a9.6 9.6 0 004.1-.9M9.9 9.9a3 3 0 004.2 4.2',
    moon: 'M21 13a9 9 0 11-10-10 7 7 0 0010 10z', sun: 'M12 16a4 4 0 100-8 4 4 0 000 8zM12 2v2M12 20v2M2 12h2M20 12h2M5 5l1.5 1.5M17.5 17.5L19 19M5 19l1.5-1.5M17.5 6.5L19 5', menu: 'M4 6h16M4 12h16M4 18h16',
    search: 'M11 19a8 8 0 100-16 8 8 0 000 16zM21 21l-4.3-4.3', trash: 'M4 7h16M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3', edit: 'M4 20h4L19 9l-4-4L4 16zM13.5 6.5l4 4', download: 'M12 3v12m0 0l-4-4m4 4l4-4M4 21h16', upload: 'M12 21V9m0 0l-4 4m4-4l4 4M4 3h16',
    up: 'M12 19V5M5 12l7-7 7 7', down: 'M12 5v14M19 12l-7 7-7-7', swap: 'M7 4L3 8l4 4M3 8h14M17 20l4-4-4-4M21 16H7', lock: 'M6 11h12v10H6zM8 11V7a4 4 0 118 0v4', mail: 'M3 5h18v14H3zM3 7l9 6 9-6', user: 'M12 12a4 4 0 100-8 4 4 0 000 8zM4 21a8 8 0 0116 0', logout: 'M10 4H5a1 1 0 00-1 1v14a1 1 0 001 1h5M16 8l4 4-4 4M20 12H9',
    chevron: 'M9 6l6 6-6 6', left: 'M15 6l-6 6 6 6', alert: 'M12 9v4m0 4h.01M10.3 3.9L2 18a2 2 0 001.7 3h16.6a2 2 0 001.7-3L13.7 3.9a2 2 0 00-3.4 0z', info: 'M12 8h.01M11 12h1v5h1M12 21a9 9 0 100-18 9 9 0 000 18z',
    percent: 'M19 5L5 19M7 9a2 2 0 100-4 2 2 0 000 4zM17 19a2 2 0 100-4 2 2 0 000 4z', calc: 'M5 3h14v18H5zM8 7h8M8 12h.01M12 12h.01M16 12h.01M8 16h.01M12 16h.01M16 16h.01', key: 'M15 7a4 4 0 11-3.9 5H3v-2h2v-2h2V8h4.1A4 4 0 0115 7z', fuel: 'M4 21V5a2 2 0 012-2h6a2 2 0 012 2v16M4 21h10M14 9h2a2 2 0 012 2v6a1.5 1.5 0 003 0V8l-3-3M7 8h4', ruler: 'M3 17L17 3l4 4L7 21zM7 13l2 2M10 10l2 2M13 7l2 2', coin: 'M12 21a9 9 0 100-18 9 9 0 000 18zM14.5 9.5c-.5-1-1.4-1.5-2.5-1.5-1.4 0-2.5.8-2.5 2s1 1.7 2.5 2 2.5.8 2.5 2-1.1 2-2.5 2c-1.1 0-2-.5-2.5-1.5M12 6.5v1.5M12 16v1.5', receipt: 'M6 3h12v18l-3-2-3 2-3-2-3 2zM9 8h6M9 12h6', shield: 'M12 3l8 3v6c0 5-3.5 8-8 9-4.5-1-8-4-8-9V6z', cloud: 'M7 18a4 4 0 01-.5-8 6 6 0 0111.5 1.5A3.5 3.5 0 0117.5 18z', bell: 'M18 16v-5a6 6 0 10-12 0v5l-2 2h16zM10 21h4', copy: 'M9 9h11v11H9zM5 15H4V4h11v1', share: 'M18 8a3 3 0 100-6 3 3 0 000 6zM6 15a3 3 0 100-6 3 3 0 000 6zM18 22a3 3 0 100-6 3 3 0 000 6zM8.6 13.5l6.8 4M15.4 6.5l-6.8 4', play: 'M7 4l13 8-13 8z', pause: 'M8 5v14M16 5v14', reset: 'M3 12a9 9 0 109-9 9 9 0 00-6.4 2.6L3 8M3 3v5h5', dots: 'M5 12h.01M12 12h.01M19 12h.01', flag: 'M5 21V4M5 4h11l-2 4 2 4H5', archive: 'M3 4h18v4H3zM5 8v12h14V8M10 12h4', book: 'M4 5a2 2 0 012-2h13v16H6a2 2 0 00-2 2zM4 19a2 2 0 002 2h13', users: 'M16 21v-2a4 4 0 00-4-4H8a4 4 0 00-4 4v2M10 11a4 4 0 100-8 4 4 0 000 8zm10 10v-2a4 4 0 00-3-3.87M16 3.13a4 4 0 010 7.75', layers: 'M12 2L2 7l10 5 10-5-10-5zM2 12l10 5 10-5M2 17l10 5 10-5', 'message-circle': 'M21 11.5a8.4 8.4 0 01-.9 3.8 8.5 8.5 0 01-7.6 4.7 8.4 8.4 0 01-3.8-.9L3 21l1.9-5.7a8.4 8.4 0 01-.9-3.8 8.5 8.5 0 014.7-7.6 8.4 8.4 0 013.8-.9h.5a8.5 8.5 0 018 8v.5z', workflow: 'M4 4h6v6H4zM14 14h6v6h-6zM7 10v3a3 3 0 003 3h4M17 14v-3a3 3 0 00-3-3h-4', plug: 'M9 7V3M15 7V3M8 7h8v5a4 4 0 01-8 0V7zm4 9v5',
    image: 'M4 5h16v14H4zM4 16l5-5 4 4 3-3 4 4M15.5 9h.01', stop: 'M7 7h10v10H7z', network: 'M9 3h6v5H9zM3 16h6v5H3zM15 16h6v5h-6zM12 8v4M6 16v-4h12v4', briefcase: 'M3 8h18v12H3zM8 8V5h8v3M3 13h18', clipboard: 'M9 4h6v3H9zM9 5H6v16h12V5h-3M9 14l2 2 4-4', contact: 'M5 3h15v18H5zM12.5 11a2.5 2.5 0 100-5 2.5 2.5 0 000 5zM8.5 17a4 4 0 018 0M3 7h3M3 12h3M3 17h3', truck: 'M3 6h11v11H3zM14 10h4l3 3v4h-7M7 19a2 2 0 100-4 2 2 0 000 4zM17 19a2 2 0 100-4 2 2 0 000 4z', package: 'M12 3l8 4.5v9L12 21l-8-4.5v-9zM4 7.5l8 4.5 8-4.5M12 12v9', building: 'M5 21V3h10v18M15 9h4v12M3 21h18M8 7h4M8 11h4M8 15h4',
  };

  Object.assign(PATHS, {
    'code-2':'M8 5L3 12l5 7M16 5l5 7-5 7M14 3l-4 18',
    armchair:'M5 12V8a2 2 0 014 0v3h6V8a2 2 0 014 0v4M4 12v7h16v-7M7 19v2M17 19v2',
    'shopping-bag':'M5 8h14l1 13H4L5 8zM9 8a3 3 0 016 0',
    shirt:'M8 4l4 2 4-2 5 4-3 4-2-2v10H8V10l-2 2-3-4z',
    scissors:'M6 6a2 2 0 110 4 2 2 0 010-4zM6 14a2 2 0 110 4 2 2 0 010-4zM8 8l12 10M8 16L20 6',
    stethoscope:'M6 3v6a4 4 0 008 0V3M6 6H4M14 6h2M10 13v2a5 5 0 005 5h1M16 20a2 2 0 104 0 2 2 0 00-4 0z',
    megaphone:'M3 11v4h4l11 5V6L7 11H3zM7 15l2 6h4l-2-5M18 9l3-2M18 15l3 2',
    'hard-hat':'M3 16a9 9 0 0118 0M2 16h20M12 7v9M7 9l2 7M17 9l-2 7',
    wrench:'M14 6a5 5 0 00-6 6l-5 5 4 4 5-5a5 5 0 006-6l-3 3-3-1-1-3z',
    'calendar-days':PATHS.calendar,
    'bed-double':'M3 18V6M21 18V6M3 14h18v4H3zM7 14V9h4v5M13 14V9h4v5',
    scale:'M12 3v18M5 6h14M5 6l-3 6h6L5 6zM19 6l-3 6h6l-3-6zM8 21h8',
    video:'M3 6h13v12H3zM16 10l5-3v10l-5-3',
    music:'M9 18V5l12-2v13M9 18a3 3 0 11-3-3 3 3 0 013 3zM21 16a3 3 0 11-3-3 3 3 0 013 3z',
    'audio-waveform':PATHS.audio,
    clapperboard:'M3 7h18v14H3zM3 7l3-4 4 4 4-4 4 4 3-4M8 11v6M13 11v6M18 11v6',
    'gamepad-2':'M6 10h12a4 4 0 014 4l-1 5a2 2 0 01-3 1l-4-3h-4l-4 3a2 2 0 01-3-1l-1-5a4 4 0 014-4zM8 13v4M6 15h4M16 14h.01M19 16h.01',
    sprout:'M12 21v-9M12 12C5 12 3 8 3 4c5 0 9 2 9 8M12 15c0-5 3-8 9-8 0 5-3 8-9 8',
    'briefcase-business':PATHS.briefcase,
    'hand-heart':'M12 21s-8-4.5-8-10a4 4 0 017-2.6L12 10l1-1.6A4 4 0 0120 11c0 5.5-8 10-8 10zM3 14h4l2 3h5l3-3h4',
    'calendar-check':'M4 6h16v15H4zM4 10h16M8 3v6M16 3v6M8 16l2 2 5-5',
    'file-signature':'M14 3H6a2 2 0 00-2 2v14a2 2 0 002 2h12a2 2 0 002-2V9zM14 3v6h6M8 14h5M8 17c2-2 4 2 7-1',
    'life-buoy':'M12 22a10 10 0 100-20 10 10 0 000 20zM8 8l8 8M16 8l-8 8M12 2v6M12 16v6M2 12h6M16 12h6',
    'shopping-cart':PATHS.cart,
    repeat:'M17 2l4 4-4 4M3 11V9a3 3 0 013-3h15M7 22l-4-4 4-4M21 13v2a3 3 0 01-3 3H3',
    'badge-dollar-sign':'M12 2l3 2 4-.2.8 3.8L22 11l-2 3 .2 4-3.8.8L12 22l-3-2-4 .2-.8-3.8L2 13l2-3-.2-4 3.8-.8zM15 9c-.6-1-1.5-1.5-3-1.5-1.4 0-2.5.7-2.5 1.8s1.1 1.7 2.5 2 2.5.8 2.5 2-1.1 2-2.5 2c-1.3 0-2.3-.5-3-1.5M12 6v1.5M12 16v1.5',
    monitor:'M3 4h18v13H3zM8 21h8M12 17v4',
    'book-open':'M3 5a2 2 0 012-2h6v17H5a2 2 0 01-2-2zM21 5a2 2 0 00-2-2h-6v17h6a2 2 0 002-2z',
    'shield-alert':'M12 3l8 3v6c0 5-3.5 8-8 9-4.5-1-8-4-8-9V6zM12 8v5M12 16h.01',
    'clipboard-check':'M9 4h6v3H9zM9 5H6v16h12V5h-3M8 14l2 2 5-5',
    calculator:PATHS.calc
  });

  Object.assign(PATHS, {
    'disc-3':'M12 2a10 10 0 100 20 10 10 0 000-20zM12 12h.01M12 6a6 6 0 016 6M12 17a5 5 0 01-5-5',
    'arrow-up':'M12 19V5M5 12l7-7 7 7',
    'arrow-up-right':'M7 17L17 7M7 7h10v10',
    'chevron-right':'M9 18l6-6-6-6',
    bot:'M12 8V4M8 4h8M5 10h14a2 2 0 012 2v7a2 2 0 01-2 2H5a2 2 0 01-2-2v-7a2 2 0 012-2zM8 14h.01M16 14h.01M9 18h6',
    'messages-square':'M21 11a7 7 0 01-7 7H8l-5 3V10a7 7 0 017-7h4a7 7 0 017 7zM8 8h8M8 12h5',
    'user-round':'M20 21a8 8 0 00-16 0M12 11a4 4 0 100-8 4 4 0 000 8z',
    'key-round':'M7 14a5 5 0 117-7 5 5 0 01-7 7zM11 10l10 10M17 16l2-2M19 18l2-2',
    screen:'M3 4h18v13H3zM8 21h8M12 17v4',
    speaker:'M4 9v6h4l5 4V5L8 9H4zM17 9a5 5 0 010 6M19 6a9 9 0 010 12',
    hangup:'M3 15a14 14 0 0118 0l-3 4-4-3H10l-4 3z',
    flip:'M4 7h16M4 7l3-3M4 7l3 3M20 17H4M20 17l-3-3M20 17l-3 3',
    'code-2':'M8 5L3 12l5 7M16 5l5 7-5 7M14 3l-4 18',
    'video-off':'M3 6h13v12H3zM16 10l5-3v10l-5-3M3 3l18 18'
  });
  const ICON_ALIASES = { micOff: 'mic-off', videoOff: 'video-off', eyeoff: 'eyeoff', 'arrow-up-right': 'arrow-up-right' };
  Object.assign(PATHS, { bot:'M8 8V6a4 4 0 018 0v2M5 9h14a2 2 0 012 2v7a2 2 0 01-2 2H5a2 2 0 01-2-2v-7a2 2 0 012-2zM9 14h.01M15 14h.01M9 17h6', activity:'M3 12h4l3-8 4 16 3-8h4', terminal:'M4 5l6 7-6 7M12 19h8', command:'M8 5L3 12l5 7M16 5l5 7-5 7M14 3l-4 18', server:'M4 4h16v6H4zM4 14h16v6H4zM8 7h.01M8 17h.01M12 7h5M12 17h5', 'circle-dot':'M12 12h.01M12 22a10 10 0 100-20 10 10 0 000 20z' });
  function icon(name, cls) {
    const key = ICON_ALIASES[name] || String(name || '');
    const paths = PATHS[key];
    const s = svg('svg', { class: 'icon ico-' + key + (cls ? ' ' + cls : ''), viewBox: '0 0 24 24', 'aria-hidden': 'true', focusable: 'false' });
    if (paths) {
      for (const d of paths.split('M').filter(Boolean)) s.append(svg('path', { d: 'M' + d }));
    } else {
      // Fallback legível: nunca deixa o ícone virar "• • •" nem quebra a tela.
      s.setAttribute('data-icon-fallback', key);
      s.setAttribute('aria-label', 'Ícone indisponível: ' + key);
      s.removeAttribute('aria-hidden');
      s.append(svg('circle', { cx: 12, cy: 12, r: 9 }), svg('path', { d: 'M12 11v5M12 7h.01' }));
    }
    return s;
  }

  // Carregando (círculo giratório laranja, no estilo do Google)
  // Telas de abertura: os riscos da logo se desenham um a um.
  const LOGO = ['M444 977L989 438', 'M390 1315L1305 409', 'M355 1654L1641 356', 'M698 1610L1606 683', 'M1016 1562L1564 1000'];
  function logoLoader() { const s = svg('svg', { class: 'nb-logo-loader', viewBox: '289 289 1418 1418', role: 'progressbar', 'aria-label': 'Carregando' }); LOGO.forEach((d, i) => { const p = svg('path', { d, pathLength: 1 }); p.style.animationDelay = i * 0.12 + 's'; s.append(p); }); return s; }
  function loader(size, cls) { if (size === 'lg') return logoLoader(); const s = svg('svg', { class: 'nb-loader ' + (size || '') + ' ' + (cls || ''), viewBox: '0 0 50 50', role: 'progressbar', 'aria-label': 'Carregando' }); s.append(svg('circle', { cx: 25, cy: 25, r: 20 })); return s; }
  function skeleton(n = 3, height = 64) { return h('div', { class: 'skel-list', 'aria-busy': 'true', 'aria-label': 'Carregando' }, Array.from({ length: n }, () => { const d = h('div', { class: 'shimmer' }); d.style.height = height + 'px'; d.style.marginBottom = '10px'; return d; })); }
  // Botão ocupado: mostra o círculo e bloqueia cliques até a promessa terminar.
  async function busy(btn, fn) {
    if (btn.getAttribute('aria-busy') === 'true') return;
    const old = [...btn.childNodes]; const w = btn.offsetWidth; btn.style.minWidth = w + 'px';
    btn.setAttribute('aria-busy', 'true'); btn.replaceChildren(loader('sm', btn.classList.contains('btn-primary') ? 'on-accent' : ''));
    try { return await fn(); } finally { btn.replaceChildren(...old); btn.removeAttribute('aria-busy'); btn.style.minWidth = ''; }
  }

  // Onda branca no clique, nascendo onde a pessoa toca.
  document.addEventListener('pointerdown', (e) => {
    const el = e.target.closest && e.target.closest('.btn, .icon-btn, .rip-host');
    if (!el || el.disabled || el.getAttribute('aria-busy') === 'true') return;
    const r = el.getBoundingClientRect(); const size = Math.max(r.width, r.height) * 2.2;
    const w = h('span', { class: 'rip', 'aria-hidden': 'true' });
    w.style.width = w.style.height = size + 'px'; w.style.left = (e.clientX - r.left - size / 2) + 'px'; w.style.top = (e.clientY - r.top - size / 2) + 'px';
    el.append(w); setTimeout(() => w.remove(), 800);
  }, { passive: true });

  // Avisos curtos
  let toasts;
  function toast(text, { error = false, action, ms = 4200 } = {}) {
    if (!toasts) { toasts = h('div', { class: 'toasts', role: 'status', 'aria-live': 'polite' }); document.body.append(toasts); }
    const t = h('div', { class: 'toast' + (error ? ' error' : '') }, h('span', { text }));
    if (action) t.append(action.href ? h('a', { href: action.href, text: action.label }) : h('button', { type: 'button', text: action.label, onclick: () => { action.run(); t.remove(); } }));
    toasts.append(t); setTimeout(() => t.remove(), ms);
  }

  // Janela. Devolve uma promessa com o valor entregue em close(valor) ou null se cancelar.
  function modal({ title, body, actions, onOpen }) {
    return new Promise((resolve) => {
      const prev = document.activeElement;
      const close = (v) => { back.remove(); document.removeEventListener('keydown', key); if (prev && prev.focus) prev.focus(); resolve(v === undefined ? null : v); };
      const dlg = h('div', { class: 'modal', role: 'dialog', 'aria-modal': 'true', 'aria-label': title },
        h('header', {}, h('h2', { text: title }), h('button', { class: 'icon-btn', type: 'button', 'aria-label': 'Fechar', onclick: () => close(null) }, icon('x'))),
        h('div', { class: 'body' }, body));
      const foot = h('footer', {}); for (const a of actions || []) foot.append(a(close)); if (foot.childNodes.length) dlg.append(foot);
      const back = h('div', { class: 'modal-back', onmousedown: (e) => { if (e.target === back) close(null); } }, dlg);
      const key = (e) => { if (e.key === 'Escape') close(null); if (e.key === 'Tab') { const f = [...dlg.querySelectorAll('button, input, select, textarea, a[href]')].filter((x) => !x.disabled && x.offsetParent !== null); if (!f.length) return; const first = f[0], last = f.at(-1); if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); } else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); } } };
      document.addEventListener('keydown', key); document.body.append(back);
      const first = dlg.querySelector('input, select, textarea') || dlg.querySelector('button'); if (first) first.focus();
      if (onOpen) onOpen(dlg, close);
    });
  }
  const confirmBox = (title, text, okLabel = 'Confirmar', danger = false) => modal({ title, body: h('p', { text }), actions: [(c) => h('button', { class: 'btn btn-ghost', type: 'button', text: 'Cancelar', onclick: () => c(false) }), (c) => h('button', { class: 'btn ' + (danger ? 'btn-danger' : 'btn-primary'), type: 'button', text: okLabel, onclick: () => c(true) })] }).then((v) => v === true);

  // Campo de formulário padrão
  function field(label, input, hint) { const id = 'f' + Math.random().toString(36).slice(2, 8); input.id = id; return h('div', { class: 'field' }, h('label', { for: id, text: label }), input, hint ? h('p', { class: 'hint', text: hint }) : null); }
  function passwordField(label, { autocomplete = 'current-password', name } = {}) {
    const input = h('input', { class: 'input', type: 'password', autocomplete, name, required: true, maxlength: 128 });
    const t = h('button', { class: 'pw-toggle', type: 'button', 'aria-label': 'Mostrar senha', 'aria-pressed': 'false' }, icon('eye'));
    t.addEventListener('click', () => { const show = input.type === 'password'; input.type = show ? 'text' : 'password'; t.setAttribute('aria-pressed', String(show)); t.setAttribute('aria-label', show ? 'Ocultar senha' : 'Mostrar senha'); t.replaceChildren(icon(show ? 'eyeoff' : 'eye')); });
    const wrap = h('div', { class: 'pw-wrap' }, input, t); const f = field(label, wrap); f.querySelector('label').setAttribute('for', input.id = 'p' + Math.random().toString(36).slice(2, 8)); wrap.removeAttribute('id'); return { el: f, input };
  }
  async function api(method, path, body) {
    // O prazo cobre a resposta inteira, inclusive a leitura do corpo JSON.
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 60_000);
    try {
      const res = await fetch(path, {
        method,
        credentials: 'same-origin',
        headers: body === undefined ? {} : { 'Content-Type': 'application/json' },
        body: body === undefined ? undefined : JSON.stringify(body),
        signal: controller.signal
      });
      const json = await res.json().catch((err) => {
        if (err && err.name === 'AbortError') throw err;
        return {};
      });
      if (res.status === 403 && json.code === 'account_banned') { const q = new URLSearchParams({ motivo: json.ban?.reason || 'Sua conta está suspensa.' }); if (json.ban?.banUntil) q.set('ate', new Date(json.ban.banUntil).toISOString()); if (json.ban?.permanent) q.set('permanente','1'); location.href = '/banido?' + q.toString(); throw Object.assign(new Error('Conta suspensa'), { status: 403, code: json.code }); }
      if (res.status === 401 && json.code === 'auth_required') {
        location.href = '/entrar';
        throw Object.assign(new Error('Sessão expirada'), { status: 401 });
      }
      if (!res.ok && res.status !== 409) {
        throw Object.assign(new Error(json.error || 'Algo deu errado. Tente de novo.'), { status: res.status, code: json.code, ban: json.ban });
      }
      return { status: res.status, ...json };
    } catch (err) {
      if (err && err.name === 'AbortError') throw new Error('O servidor demorou demais para responder. Tente novamente.');
      if (err && Number.isInteger(err.status)) throw err;
      throw new Error('Não foi possível concluir a conexão. Verifique sua internet e tente novamente.');
    } finally {
      clearTimeout(timeout);
    }
  }
  // Ponte com o app Android (só existe dentro do APK).
  const native = window.NairboNative || null;
  const waiting = {};
  if (native) {
    const receive = (e) => {
      try {
        const m = JSON.parse(e.data);
        const done = waiting[m.type];
        if (done) { clearTimeout(done.timer); delete waiting[m.type]; done.resolve(m); }
      } catch { /* resposta nativa inválida */ }
    };
    if (typeof native.addEventListener === 'function') native.addEventListener('message', receive);
    else native.onmessage = receive;
  }
  const nativeCall = (msg) => new Promise((resolve, reject) => {
    if (!native) return reject(new Error('O login nativo não está disponível neste aplicativo.'));
    const timer = setTimeout(() => { delete waiting[msg.type]; reject(new Error('O Android não respondeu ao login do Google. Feche e abra o app e tente novamente.')); }, 30000);
    waiting[msg.type] = { resolve, reject, timer };
    try { native.postMessage(JSON.stringify(msg)); }
    catch (err) { clearTimeout(timer); delete waiting[msg.type]; reject(err); }
  });
  function setTheme(t) {
    try { localStorage.setItem('nb.theme', t); } catch { /* sem armazenamento */ }
    const apply = () => document.documentElement.setAttribute('data-theme', t);
    if (window.nbInfect && currentTheme() !== t) window.nbInfect(apply); else apply();
  }
  const currentTheme = () => document.documentElement.getAttribute('data-theme');
  function themeButton() {
    const b = h('button', { class: 'icon-btn', type: 'button', 'aria-label': 'Alternar tema claro e escuro', title: 'Alternar tema' });
    const paint = (t = currentTheme()) => b.replaceChildren(icon(t === 'dark' ? 'sun' : 'moon'));
    b.addEventListener('click', () => { const next = currentTheme() === 'dark' ? 'light' : 'dark'; setTheme(next); paint(next); b.dispatchEvent(new CustomEvent('nb:theme', { bubbles: true })); }); paint(); return b;
  }
  function hideSplash() { const s = document.querySelector('.splash'); if (s) { s.classList.add('done'); setTimeout(() => s.remove(), 400); } }

  // Texto claro para falhas de microfone e câmera, com o motivo que o navegador deu.
  function mediaError(e, what = 'o microfone') {
    const n = e && e.name, why = e && e.message ? ' (' + n + ': ' + e.message + ')' : '';
    if (n === 'NotAllowedError' || n === 'SecurityError') return (native ? 'O Android não liberou ' + what + '. Abra Configurações > Apps > Nairbo > Permissões e permita; depois feche e abra o app.' : 'Permita ' + what + ' no cadeado ao lado do endereço do site.') + why;
    if (n === 'NotFoundError' || n === 'OverconstrainedError') return 'Não encontrei ' + what + ' neste aparelho.' + why;
    if (n === 'NotReadableError') return 'Outro app está usando ' + what + '. Feche-o e tente de novo.' + why;
    return 'Não consegui acessar ' + what + '.' + why;
  }
  window.UI = { mediaError, native, nativeCall, h, svg, icon, loader, skeleton, busy, toast, modal, confirmBox, field, passwordField, api, setTheme, currentTheme, themeButton, hideSplash, append };
})();
