/* Suporte: vídeo ensinando a usar, perguntas frequentes e chamados. */
(function () {
  const { h, icon, toast, api, busy, field } = UI; const S = window.Store; const L = window.Lib; const P = window.Pages;

  // Capítulos do vídeo (segundos). Gerados junto com o vídeo por tools/tutorial.
  const CHAPTERS = /*chapters*/[[0,"Boas-vindas"],[6,"Início e menu"],[16,"Criar uma sala"],[24,"Canais e mensagens"],[33,"Convidar pessoas"],[41,"Funções e permissões"],[54,"Aceitar convites"],[59,"Foto de perfil"],[66,"Nairbo IA"],[74,"Finanças e rotina"],[81,"Planos e Entrar como Membro"],[88,"Suporte"],[97,"Feito pela Empathic"]]/*end*/;

  const FAQ = [
    ['Como convido alguém para uma sala?', 'Abra a sala, toque no ícone de convidar no topo, procure a pessoa pelo nome e toque em Convidar. Ela precisa ter uma conta neste site.'],
    ['Onde vejo os convites que recebi?', 'Em Configurações > Convites, no sino do topo ou em Planos > Entrar como membro.'],
    ['Como funcionam as permissões?', 'Cada sala tem Dono, Admin, Moderador e Membro. O dono escolhe o que cada função pode fazer em Configurações da sala > Permissões.'],
    ['Como coloco minha foto de perfil?', 'Em Configurações > Perfil, toque em Enviar foto.'],
    ['A IA pode criar salas para mim?', 'Sim. Peça, por exemplo: "crie a sala Time com um canal de avisos e um de conversa".'],
    ['Esqueci minha senha. E agora?', 'Na tela de entrada, use Esqueci minha senha. Funciona para contas com e-mail confirmado.'],
  ];
  const STATUS = { aberto: ['Aberto', 'warn'], respondido: ['Respondido', 'pos'], resolvido: ['Resolvido', ''] };
  const when = (ts) => new Date(ts).toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' });
  const clock = (s) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;
  let opened = '';

  P.suporte = async (ctx) => {
    let data = { tickets: [], categories: ['Dúvida'], team: false, staffed: false };
    try { data = await api('GET', '/api/support'); } catch (e) { toast(e.message, { error: true }); }

    const video = h('video', { class: 'tutorial', controls: true, playsinline: true, preload: 'metadata', poster: '/assets/tutorial.jpg?v=1' }, h('source', { src: '/assets/tutorial.mp4?v=1', type: 'video/mp4' }));
    const chapters = h('div', { class: 'chapters' }, CHAPTERS.map(([t, label]) => h('button', { type: 'button', class: 'chapter', onclick: () => { video.currentTime = t; video.play().catch(() => {}); video.scrollIntoView({ block: 'center', behavior: 'smooth' }); } }, h('span', { class: 'muted', text: clock(t) }), label)));

    const subject = h('input', { class: 'input', maxlength: 100, placeholder: 'Resuma em uma frase' });
    const category = h('select', { class: 'select' }, data.categories.map((c) => h('option', { value: c, text: c })));
    const text = h('textarea', { class: 'textarea', maxlength: 4000, placeholder: 'O que aconteceu? Em qual tela?' });
    const form = h('div', { class: 'form-grid' }, h('div', { class: 'span-2' }, field('Assunto', subject)), h('div', { class: 'span-2' }, field('Tipo', category)), h('div', { class: 'span-2' }, field('Descrição', text)),
      h('div', { class: 'span-2' }, L.btn('Abrir chamado', { kind: 'primary', ico: 'send', onclick: (e) => busy(e.currentTarget, async () => { try { const r = await api('POST', '/api/support', { subject: subject.value, category: category.value, text: text.value }); opened = r.id; toast('Chamado aberto.'); ctx.rerender(); } catch (err) { toast(err.message, { error: true }); } }) })));

    const ticket = (t) => {
      const [label, tone] = STATUS[t.status] || STATUS.aberto;
      const reply = h('textarea', { class: 'textarea compact', maxlength: 4000, placeholder: 'Escreva sua resposta', 'aria-label': 'Resposta' });
      const act = async (path, body) => { try { await api('POST', `/api/support/${t.id}/${path}`, body || {}); opened = t.id; window.Rooms.notifications().catch(() => {}); ctx.rerender(); } catch (e) { toast(e.message, { error: true }); } };
      const d = h('details', { class: 'ticket' }, h('summary', {}, h('div', { class: 'grow' }, h('b', { text: t.subject }), h('span', { class: 'muted', text: `${t.from ? t.from + ' · ' : ''}${t.category} · ${when(t.updatedAt)}` })), t.unread && !data.team ? h('span', { class: 'tag warn', text: 'Nova resposta' }) : null, h('span', { class: 'tag ' + tone, text: label })),
        h('div', { class: 'thread' }, t.messages.map((m) => h('div', { class: 'bubble' + (m.team ? ' team' : '') }, h('b', { text: m.team ? 'Suporte Nairbo' : t.from || 'Você' }), h('p', { text: m.text }), h('time', { class: 'muted', text: when(m.ts) })))),
        reply, h('div', { class: 'row-line gap' }, t.status !== 'resolvido' ? L.btn('Marcar como resolvido', { small: true, ico: 'check', onclick: () => act('resolve') }) : h('span'), L.btn('Responder', { small: true, kind: 'primary', onclick: () => { if (reply.value.trim()) act('reply', { text: reply.value }); } })));
      d.open = opened === t.id;
      d.addEventListener('toggle', () => { if (d.open) { opened = t.id; if (t.unread && !data.team) api('POST', `/api/support/${t.id}/read`, {}).then(() => window.Rooms.notifications()).catch(() => {}); } });
      return d;
    };

    const voiceText = h('textarea', { class: 'textarea', maxlength: 5000, placeholder: 'Digite uma frase para ouvir a voz da Nairbo…', rows: 3 });
    const voiceStatus = h('p', { class: 'muted', text: 'Voz natural em português, gerada pela ElevenLabs.' });
    const voiceAudio = h('audio', { controls: true, hidden: true, class: 'voice-audio' });
    let voiceUrl = '';
    const voiceButton = h('button', { type: 'button', class: 'btn btn-primary', onclick: async (e) => {
      const value = voiceText.value.trim();
      if (!value) { voiceText.focus(); return; }
      e.currentTarget.disabled = true; voiceStatus.textContent = 'Preparando o áudio…';
      try {
        const response = await fetch('/api/voice/speech', { method: 'POST', credentials: 'same-origin', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ text: value, voice: (() => { try { return localStorage.getItem('nb.voice') || undefined; } catch { return undefined; } })() }) });
        if (!response.ok) { const err = await response.json().catch(() => ({})); throw new Error(err.error || 'Não foi possível gerar a voz.'); }
        const blob = await response.blob();
        if (voiceUrl) URL.revokeObjectURL(voiceUrl);
        voiceUrl = URL.createObjectURL(blob); voiceAudio.src = voiceUrl; voiceAudio.hidden = false;
        await voiceAudio.play().catch(() => {});
        voiceStatus.textContent = 'Áudio pronto.';
      } catch (err) { voiceStatus.textContent = err.message || 'Erro ao gerar áudio.'; }
      finally { e.currentTarget.disabled = false; }
    } }, icon('volume-2'), 'Ouvir em voz alta');
    const voiceCard = L.card('Converse por voz com a Nairbo', h('div', { class: 'form-grid' },
      h('div', { class: 'span-2' }, h('p', { class: 'muted', text: 'Experimente a voz da Nairbo. A conversa por microfone e as respostas automáticas serão conectadas na próxima etapa.' })),
      h('div', { class: 'span-2' }, voiceText),
      h('div', { class: 'span-2 row-line gap wrap center' }, voiceButton, voiceStatus),
      h('div', { class: 'span-2' }, voiceAudio)));
    const node = h('div', { class: 'page' },
      h('section', { class: 'support-hero' }, h('h1', { text: 'Como podemos ajudar?' }), h('p', { class: 'muted', text: 'Assista ao guia, veja as respostas rápidas ou fale com a gente.' }),
        h('div', { class: 'row-line gap wrap center' }, h('a', { class: 'btn btn-primary', href: '#/ia' }, icon('spark'), 'Perguntar à Nairbo IA'), h('button', { type: 'button', class: 'btn btn-ghost', onclick: () => subject.scrollIntoView({ block: 'center', behavior: 'smooth' }) }, icon('mail'), 'Abrir um chamado'))),
      L.card('Aprenda a usar a Nairbo', h('div', { class: 'video-wrap' }, video, chapters)),
      h('div', { class: 'two-col' },
        L.card('Perguntas frequentes', h('div', {}, FAQ.map(([q, a]) => h('details', { class: 'faq' }, h('summary', { text: q }), h('p', { class: 'muted', text: a }))))),
        L.card('Novo chamado', h('div', {}, data.staffed ? null : h('p', { class: 'callout', text: 'A equipe de atendimento ainda não foi configurada neste site. Seu chamado fica registrado.' }), form))),
      L.card(data.team ? 'Chamados recebidos' : 'Meus chamados', data.tickets.length ? h('div', { class: 'tickets' }, data.tickets.map(ticket)) : h('p', { class: 'muted', text: 'Nenhum chamado ainda.' })),
      voiceCard,
      h('section', { class: 'made-by' }, h('img', { src: '/assets/empathic.jpg', alt: 'Empathic', width: 96, height: 96 }), h('div', {}, h('b', { text: 'Feito pela Empathic' }), h('p', { class: 'muted', text: 'Gabryel Nascimento (CEO) · Igor Marques (COO) · Davi Novais (CMO) · Rafael Washington (CCO)' }))));
    node.dataset.title = 'Suporte';
    return node;
  };
})();
