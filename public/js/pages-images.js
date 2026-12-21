/* Nairbo Image Studio — Gemini principal com Cloudflare como fallback automático. */
(function () {
  const { h, icon, toast, api } = UI;
  const P = (window.Pages = window.Pages || {});

  P.imagens = async () => {
    const prompt = h('textarea', { class: 'imagegen-prompt', rows: 4, maxlength: 2500, placeholder: 'Descreva a imagem que você quer criar…', 'aria-label': 'Descrição da imagem' });
    const ratio = h('select', { class: 'input imagegen-ratio', 'aria-label': 'Proporção da imagem' },
      ...[['1:1','Quadrada'],['16:9','Paisagem 16:9'],['9:16','Retrato 9:16'],['3:2','Paisagem 3:2'],['2:3','Retrato 2:3'],['4:3','Paisagem 4:3'],['3:4','Retrato 3:4']].map(([v,l]) => h('option',{value:v,text:l})));
    const generate = h('button', { type: 'button', class: 'btn btn-primary imagegen-submit' }, icon('spark'), 'Gerar imagem');
    const stage = h('section', { class: 'imagegen-stage is-empty', 'aria-live': 'polite' },
      h('div', { class: 'imagegen-placeholder' }, h('span', { class: 'imagegen-shimmer' }), h('span', { class: 'imagegen-placeholder-mark' }, icon('camera')), h('span', { class: 'imagegen-placeholder-text', text: 'Sua imagem aparecerá aqui' })));
    const status = h('p', { class: 'imagegen-status', role: 'status', text: 'Descreva sua ideia para começar.' });
    const actions = h('div', { class: 'imagegen-actions' });
    const EXAMPLES = ['Um gato astronauta flutuando em uma estação espacial, estilo cinematográfico', 'Logotipo minimalista de uma cafeteria, traços limpos, fundo claro', 'Cozinha aconchegante ao amanhecer, luz suave, fotografia realista', 'Ilustração plana de uma cidade futurista ao pôr do sol'];
    const examples = h('div', { class: 'imagegen-examples' }, h('small', { text: 'Ideias para começar' }), h('div', { class: 'chips' }, EXAMPLES.map((t) => h('button', { type: 'button', class: 'chip', text: t.split(',')[0], title: t, onclick: () => { prompt.value = t; prompt.focus(); } }))));
    const gallery = h('div', { class: 'imagegen-gallery', 'aria-label': 'Imagens desta sessão' });
    const node = h('section', { class: 'page imagegen-page' },
      h('header', { class: 'imagegen-header' }, h('span', { class: 'imagegen-eyebrow', text: 'NAIRBO STUDIO' }), h('h1', { text: 'Crie qualquer imagem.' }), h('p', { text: 'Descreva a ideia e veja o resultado na hora.' })),
      h('div', { class: 'imagegen-split' },
        h('div', { class: 'imagegen-side' }, h('div', { class: 'panel imagegen-controls' }, h('label', { class: 'imagegen-label', text: 'O que você quer criar?' }), prompt, h('label', { class: 'imagegen-label', text: 'Proporção' }), ratio, generate), examples),
        h('div', { class: 'imagegen-main' }, stage, status, actions, gallery)));
    node.dataset.title = 'Criar imagem';

    let busy = false, currentUrl = '';
    const setBusy = (value) => {
      busy = value; generate.disabled = value;
      generate.replaceChildren(value ? h('span', { class: 'imagegen-button-spinner' }) : icon('spark'), value ? 'Criando imagem…' : 'Gerar imagem');
      stage.classList.toggle('is-loading', value);
    };
    async function run() {
      const text = prompt.value.trim();
      if (!text || busy) { if (!text) { prompt.focus(); toast('Descreva a imagem primeiro.'); } return; }
      stage.className = 'imagegen-stage is-loading';
      stage.replaceChildren(h('div', { class: 'imagegen-placeholder' }, h('span', { class: 'imagegen-shimmer' }), h('span', { class: 'imagegen-placeholder-mark' }, icon('camera')), h('span', { class: 'imagegen-placeholder-text', text: 'Criando sua imagem…' })));
      actions.replaceChildren(); status.textContent = 'Preparando a criação…';
      setBusy(true);
      try {
        status.textContent = 'Tentando Gemini; se a cota acabar, o Cloudflare assume automaticamente…';
        const result = await api('POST', '/api/ai/image', { prompt: text, aspectRatio: ratio.value });
        const binary = atob(result.image); const bytes = new Uint8Array(binary.length); for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i); const blob = new Blob([bytes], { type: result.mimeType });
        currentUrl = URL.createObjectURL(blob);
        const image = h('img', { class: 'imagegen-result', src: currentUrl, alt: text });
        image.addEventListener('load', () => { stage.classList.remove('is-loading'); stage.classList.add('has-image'); status.textContent = result.description || ('Imagem criada' + (result.provider ? ' com ' + result.provider : '') + '.'); }, { once: true });
        stage.replaceChildren(image);
        const download = h('a', { class: 'btn btn-secondary', href: currentUrl, download: 'nairbo-imagem.' + (result.mimeType === 'image/jpeg' ? 'jpg' : result.mimeType === 'image/webp' ? 'webp' : 'png') }, icon('download'), 'Baixar imagem');
        const again = h('button', { type: 'button', class: 'btn btn-ghost', onclick: run }, icon('spark'), 'Gerar outra');
        actions.replaceChildren(download, again);
        const th = h('button', { type: 'button', class: 'imagegen-thumb', 'aria-label': 'Ver imagem: ' + text.slice(0, 60) }, h('img', { src: currentUrl, alt: '' })); const keep = currentUrl; th.addEventListener('click', () => { image.src = keep; download.href = keep; }); gallery.prepend(th); while (gallery.children.length > 8) gallery.lastChild.remove(); currentUrl = '';
      } catch (error) {
        stage.className = 'imagegen-stage is-error';
        stage.replaceChildren(h('div', { class: 'imagegen-error' }, icon('alert-circle'), h('b', { text: 'Não foi possível gerar a imagem' }), h('p', { text: error.message || 'Tente novamente.' }), h('button', { type: 'button', class: 'btn btn-secondary', onclick: run }, icon('spark'), 'Tentar novamente')));
        status.textContent = 'A geração não foi concluída.';
      } finally { setBusy(false); }
    }
    generate.addEventListener('click', run);
    prompt.addEventListener('keydown', (e) => { if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') run(); });
    return node;
  };
})();
