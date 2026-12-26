/* Configurações: perfil, e-mail, aparência, segurança, dados e conta. */
(function () {
  const { h, icon, confirmBox, toast, passwordField, api, busy } = UI; const F = NB; const S = window.Store; const L = window.Lib;
  const Pages = (window.Pages = window.Pages || {});
  const section = (title, desc, ...body) => h('section', { class: 'panel set-sec' }, h('div', { class: 'set-head' }, h('h2', { text: title }), desc ? h('p', { class: 'muted', text: desc }) : null), ...body);
  const msg = () => h('p', { class: 'hint', role: 'status' });
  const say = (el, text, bad) => { el.textContent = text; el.className = 'hint ' + (bad ? 'neg' : 'pos'); };

  Pages.config = (ctx) => {
    const u = S.user; const root = h('div', { class: 'page narrow-page' });
    const R = window.Rooms;
    const jump = (id, label, ico, badge) => h('button', { type: 'button', class: 'set-tab', onclick: () => root.querySelector('#set-' + id).scrollIntoView({ behavior: 'smooth', block: 'start' }) }, icon(ico), label, badge ? h('span', { class: 'badge', text: String(badge) }) : null);
    root.append(L.pageHeader('Configurações', 'Perfil, convites, aparência, segurança e dados.'), h('nav', { class: 'set-tabs sticky', 'aria-label': 'Seções' }, jump('perfil', 'Perfil', 'user'), jump('convites', 'Convites', 'mail', R.invites.length), jump('aparencia', 'Aparência', 'sun'), jump('conectores', 'Conectores', 'plug'), jump('seguranca', 'Segurança', 'lock'), jump('dados', 'Dados', 'cloud')));
    const anchor = (el, id) => { el.id = 'set-' + id; return el; };

    // Foto de perfil: recorta o centro em um quadrado e reduz antes de enviar.
    const b64 = (f) => new Promise((ok, no) => { const r = new FileReader(); r.onload = () => ok(String(r.result).split(',')[1]); r.onerror = () => no(new Error('Não consegui ler o arquivo.')); r.readAsDataURL(f); });
    const photo = h('input', { type: 'file', accept: u.premium ? 'image/png,image/jpeg,image/webp,image/gif' : 'image/png,image/jpeg,image/webp', hidden: true, 'aria-label': 'Foto de perfil' }); const fm = msg();
    const refreshMe = async () => { S.user = (await api('GET', '/api/me')).user; document.dispatchEvent(new CustomEvent('nb:user')); ctx.rerender(); };
    photo.addEventListener('change', async () => {
      const f = photo.files[0]; photo.value = ''; if (!f) return;
      try {
        if (f.type === 'image/gif') { if (!u.premium) throw new Error('GIF na foto é um benefício Premium.'); await api('POST', '/api/avatar', { data: await b64(f) }); toast('Foto atualizada.'); return await refreshMe(); }
        const bmp = await createImageBitmap(f); const side = Math.min(bmp.width, bmp.height);
        const c = h('canvas', { width: 320, height: 320 }); const g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, 320, 320); g.drawImage(bmp, (bmp.width - side) / 2, (bmp.height - side) / 2, side, side, 0, 0, 320, 320);
        await api('POST', '/api/avatar', { data: c.toDataURL('image/jpeg', 0.88).split(',')[1] }); toast('Foto atualizada.'); await refreshMe();
      } catch (err) { say(fm, err.message || 'Não consegui ler essa imagem.', true); }
    });
    const found = h('input', { type: 'checkbox', class: 'switch' }); found.checked = u.discoverable !== false;
    found.addEventListener('change', async () => { try { await api('POST', '/api/discoverable', { on: found.checked }); S.user.discoverable = found.checked; } catch (err) { toast(err.message, { error: true }); } });
    const photoRow = h('div', { class: 'photo-row' }, window.People.avatar(u, 'xl'), h('div', {}, h('div', { class: 'row-line gap wrap' }, L.btn(u.avatar ? 'Trocar foto' : 'Enviar foto', { kind: 'primary', ico: 'camera', onclick: () => photo.click() }), u.avatar ? L.btn('Remover', { onclick: async () => { try { await api('DELETE', '/api/avatar'); await refreshMe(); } catch (err) { say(fm, err.message, true); } } }) : null), h('p', { class: 'hint', text: 'PNG, JPG ou WEBP. Aparece nas salas e nos convites.' }), fm), photo);


    // Banner, pronomes, bio e cores (cores e GIF são Premium).
    const bm = msg(); const banIn = h('input', { type: 'file', accept: u.premium ? 'image/png,image/jpeg,image/webp,image/gif' : 'image/png,image/jpeg,image/webp', hidden: true, 'aria-label': 'Banner' });
    const banPrev = h('div', { class: 'set-prof-banner' }); if (u.banner) banPrev.style.setProperty('background-image', `url("${u.banner}")`);
    banIn.addEventListener('change', async () => {
      const f = banIn.files[0]; banIn.value = ''; if (!f) return;
      try {
        if (f.type === 'image/gif') { if (!u.premium) throw new Error('GIF no banner é um benefício Premium.'); await api('POST', '/api/banner', { data: await b64(f) }); }
        else { const bmp = await createImageBitmap(f); const c = h('canvas', { width: 960, height: 320 }); const g = c.getContext('2d'); const k = Math.max(960 / bmp.width, 320 / bmp.height); const w = bmp.width * k, hh = bmp.height * k; g.drawImage(bmp, (960 - w) / 2, (320 - hh) / 2, w, hh); await api('POST', '/api/banner', { data: c.toDataURL('image/jpeg', 0.86).split(',')[1] }); }
        toast('Banner atualizado.'); await refreshMe();
      } catch (err) { say(bm, err.message || 'Não consegui ler essa imagem.', true); }
    });
    const pron = h('input', { class: 'input', type: 'text', maxlength: 24, value: u.pronouns || '', placeholder: 'ele/dele, ela/dela…' });
    const bio = h('textarea', { class: 'input', rows: 3, maxlength: 300, placeholder: 'Conte um pouco sobre você' }); bio.value = u.bio || '';
    const c1 = h('input', { type: 'color', value: u.color1 || '#E34400', disabled: !u.premium, 'aria-label': 'Cor 1 do perfil' }); const c2 = h('input', { type: 'color', value: u.color2 || '#7a2300', disabled: !u.premium, 'aria-label': 'Cor 2 do perfil' });
    const extra = h('div', { class: 'stack' }, h('div', { class: 'field-label', text: 'Banner' }), banPrev,
      h('div', { class: 'row-line gap wrap' }, L.btn(u.banner ? 'Trocar banner' : 'Enviar banner', { ico: 'image', onclick: () => banIn.click() }), u.banner ? L.btn('Remover', { onclick: async () => { try { await api('DELETE', '/api/banner'); await refreshMe(); } catch (err) { say(bm, err.message, true); } } }) : null), banIn,
      UI.field('Pronomes', pron), UI.field('Descrição', bio),
      h('div', { class: 'row-line gap wrap' }, h('span', { text: 'Cores do perfil (degradê)' }), c1, c2, u.premium ? null : h('span', { class: 'prem-note', text: 'Premium: GIF na foto e no banner, cores e degradê.' })),
      L.btn('Salvar perfil', { kind: 'primary', onclick: (e) => busy(e.currentTarget, async () => { try { await api('POST', '/api/profile/extra', { pronouns: pron.value, bio: bio.value, color1: u.premium ? c1.value : '', color2: u.premium ? c2.value : '' }); say(bm, 'Perfil salvo.'); await refreshMe(); } catch (err) { say(bm, err.message, true); } }) }), bm);

    // Perfil
    const nameIn = h('input', { class: 'input', type: 'text', value: u.name, maxlength: 40, autocomplete: 'name' }); const pm = msg();
    root.append(anchor(section('Perfil', 'Como você aparece no app.', photoRow, UI.field('Nome', nameIn, u.hasPassword ? 'É também o nome que você usa para entrar.' : 'Sua conta entra pelo Google.'),
      h('div', {}, L.btn('Salvar nome', { kind: 'primary', onclick: (e) => busy(e.currentTarget, async () => { try { const r = await api('POST', '/api/profile', { name: nameIn.value }); S.user = r.user; say(pm, 'Nome atualizado.'); document.dispatchEvent(new CustomEvent('nb:user')); } catch (err) { say(pm, err.message, true); } }) })), pm,
      extra,
      h('label', { class: 'check' }, found, h('span', { text: 'Aparecer na busca quando alguém procurar meu nome para convidar' }))), 'perfil'));

    // Convites recebidos para salas
    const invitesBox = h('div', {}, window.People.inviteList(ctx.go, ctx.rerender));
    root.append(anchor(section('Convites', 'Salas para as quais você foi chamado.', invitesBox), 'convites'));
    R.notifications(true).then(() => invitesBox.replaceChildren(window.People.inviteList(ctx.go, ctx.rerender))).catch(() => {});

    // Notificações de chamada (diagnóstico)
    const pushOut = h('div', { class: 'muted', text: 'Verificando…' });
    const pushTest = L.btn('Enviar notificação de teste', { onclick: (e) => busy(e.currentTarget, async () => { try { await api('POST', '/api/push/test', {}); say(pushOut, 'Teste enviado. Deve aparecer no celular em alguns segundos.'); } catch (er) { say(pushOut, er.message); } }) });
    api('GET', '/api/push/status').then((r) => { pushOut.textContent = (r.configured ? 'Servidor: pronto para enviar. ' : 'Servidor: ' + r.reason + ' ') + (r.devices ? `Aparelhos registrados: ${r.devices}.` : 'Nenhum aparelho registrado ainda (abra o app instalado e aceite a permissão).'); }).catch(() => { pushOut.textContent = 'Não foi possível verificar.'; });
    root.append(anchor(section('Notificações de chamada', 'Avisos de ligação com o app fechado. Se não chegam, aqui você vê o que falta.', pushOut, h('div', {}, pushTest)), 'notificacoes'));

    // E-mail
    const needMail = !u.email || !u.emailVerified;
    const emailIn = h('input', { class: 'input', type: 'email', value: u.email, maxlength: 120, autocomplete: 'email', placeholder: 'voce@exemplo.com' }); const em = msg(); const codeBox = h('div', { class: 'form-grid', hidden: true });
    const codeIn = h('input', { class: 'input', type: 'text', inputmode: 'numeric', maxlength: 6, autocomplete: 'one-time-code', placeholder: '000000' });
    codeBox.append(UI.field('Código enviado ao seu e-mail', codeIn), h('div', {}, L.btn('Confirmar código', { kind: 'primary', onclick: (e) => busy(e.currentTarget, async () => { try { const r = await api('POST', '/api/email/verify', { code: codeIn.value }); S.user = r.user; toast('E-mail confirmado.'); ctx.rerender(); } catch (err) { say(em, err.message, true); } }) })));
    const status = u.email ? (u.emailVerified ? h('span', { class: 'tag pos', text: 'Confirmado' }) : h('span', { class: 'tag warn', text: 'Não confirmado' })) : h('span', { class: 'tag', text: 'Não informado' });
    root.append(section('E-mail', 'Opcional. Necessário para recuperar a senha e receber o resumo do mês por e-mail.', h('div', { class: 'row-line' }, h('b', { text: u.email || 'Nenhum e-mail' }), status),
      needMail ? h('p', { class: 'callout', text: S.mail ? 'Informe seu e-mail e confirme com o código que enviaremos.' : 'O envio de e-mails ainda não foi ativado neste site. Você pode guardar o e-mail, mas ele só será confirmado quando o envio estiver configurado.' }) : null,
      UI.field('E-mail', emailIn), h('div', { class: 'row-line gap' }, L.btn(u.email ? 'Trocar e-mail' : 'Salvar e-mail', { kind: 'primary', onclick: (e) => busy(e.currentTarget, async () => { try { const r = await api('POST', '/api/email/start', { email: emailIn.value }); if (r.sent) { codeBox.hidden = false; say(em, 'Enviamos um código para ' + emailIn.value.trim() + '.'); codeIn.focus(); } else { const me = await api('GET', '/api/me'); S.user = me.user; say(em, 'E-mail salvo. A confirmação depende do envio de e-mails, que ainda não está ativo.'); } } catch (err) { say(em, err.message, true); } }) }), u.email && !u.google ? L.btn('Remover', { onclick: async () => { try { const r = await api('POST', '/api/email/remove', {}); S.user = r.user; ctx.rerender(); } catch (err) { say(em, err.message, true); } } }) : null), em, codeBox));

    // Aparência e privacidade
    const th = S.data.prefs.theme || 'system';
    // Voz do Scup: escolha entre as vozes pt-BR disponíveis e ouça uma prévia.
    const voiceSel = h('select', { class: 'select', 'aria-label': 'Voz do Scup' }, h('option', { value: '', text: 'Carregando vozes…' }));
    const voiceMsg = h('p', { class: 'muted' });
    api('GET', '/api/voice/voices').then((r) => {
      let saved = ''; try { saved = localStorage.getItem('nb.voice') || ''; } catch { /* sem armazenamento */ }
      voiceSel.replaceChildren(h('option', { value: '', text: 'Padrão do Nairbo' }), ...(r.voices || []).map((v) => h('option', { value: v.id, text: v.name + (v.gender ? ' · ' + v.gender : ''), selected: v.id === saved })));
      if (!(r.voices || []).length) voiceMsg.textContent = 'Nenhuma voz disponível. Confira a MURF_API_KEY no servidor.';
    }).catch(() => { voiceSel.replaceChildren(h('option', { value: '', text: 'Padrão do Nairbo' })); });
    voiceSel.addEventListener('change', () => { try { if (voiceSel.value) localStorage.setItem('nb.voice', voiceSel.value); else localStorage.removeItem('nb.voice'); } catch { /* ok */ } });
    const preview = L.btn('Ouvir prévia', { onclick: async () => {
      try {
        const r = await fetch('/api/voice/speech', { method: 'POST', credentials: 'same-origin', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ text: 'Oi! Eu sou o Scup. Hoje você gastou cento e vinte reais, e ainda sobram trezentos para o mês. Quer ver os detalhes?', voice: voiceSel.value || undefined }) });
        if (!r.ok) throw new Error((await r.json().catch(() => ({}))).error || 'Não consegui gerar a prévia.');
        new Audio(URL.createObjectURL(await r.blob())).play();
      } catch (e) { toast(e.message, { error: true }); }
    } });
    root.append(anchor(section('Voz do Scup', 'Escolha a voz que fala com você. A escolha fica salva neste aparelho.', UI.field('Voz', voiceSel), preview, voiceMsg), 'voz'));
    root.append(anchor(section('Aparência e privacidade', null, h('div', { class: 'field' }, h('span', { class: 'label', text: 'Tema' }), L.segmented([['system', 'Automático'], ['light', 'Claro'], ['dark', 'Escuro']], th, (v) => { S.setPref('theme', v); UI.setTheme(v === 'system' ? (matchMedia('(prefers-color-scheme: light)').matches ? 'light' : 'dark') : v); try { if (v === 'system') localStorage.removeItem('nb.theme'); } catch { /* ok */ } ctx.rerender(); })),
      (() => { const c = h('input', { type: 'checkbox' }); c.checked = S.data.prefs.hide; c.addEventListener('change', () => { S.setPref('hide', c.checked); }); return h('label', { class: 'check' }, c, h('span', { text: 'Ocultar valores em reais por padrão (útil em lugares públicos)' })); })()), 'aparencia'));

    // Idioma da interface e personalidade regional da Nairbo.
    const languages = [['pt-BR','Português (Brasil)'],['en','English'],['es','Español'],['fr','Français'],['de','Deutsch']];
    const language = h('select', { class: 'input', 'aria-label': 'Idioma da Nairbo' });
    for (const [value,label] of languages) language.append(h('option',{value,text:label}));
    language.value = S.data.prefs.language || 'pt-BR';
    language.addEventListener('change',()=>{S.setPref('language',language.value);if(window.I18n)window.I18n.setLanguage(language.value);toast(language.value==='pt-BR'?'Idioma salvo.':'Language saved.');});
    const regions = [['neutro','Brasileiro neutro'],['nordeste','Nordeste'],['paraiba','Paraíba'],['pernambuco','Pernambuco'],['bahia','Bahia'],['ceara','Ceará'],['norte','Norte'],['sudeste','Sudeste'],['sul','Sul']];
    const region = h('select',{class:'input','aria-label':'Variante regional da fala'});
    for(const [value,label] of regions)region.append(h('option',{value,text:label}));
    region.value=S.data.prefs.voiceRegion||'neutro';
    region.addEventListener('change',()=>{S.setPref('voiceRegion',region.value);toast('Preferência regional salva.');});
    root.append(section('Idioma e voz','Escolha o idioma da interface e o jeito de conversar da Nairbo.',h('div',{class:'field'},h('span',{class:'label',text:'Idioma'}),language),h('div',{class:'field'},h('span',{class:'label',text:'Variante regional do português brasileiro'}),region),h('p',{class:'muted',text:'O nome Nairbo não muda. A variante regional orienta as expressões e o vocabulário; a pronúncia depende da voz Benedict da Murf, configurada no servidor.'})));
    
    // Segurança
    if (u.hasPassword) {
      const cur = passwordField('Senha atual', { autocomplete: 'current-password' }), nw = passwordField('Nova senha', { autocomplete: 'new-password' }); const sm = msg();
      root.append(section('Senha', 'Ao trocar a senha, os outros aparelhos saem da conta.', cur.el, nw.el, h('div', {}, L.btn('Alterar senha', { kind: 'primary', onclick: (e) => busy(e.currentTarget, async () => { try { await api('POST', '/api/password/change', { current: cur.input.value, next: nw.input.value }); cur.input.value = nw.input.value = ''; say(sm, 'Senha alterada.'); } catch (err) { say(sm, err.message, true); } }) })), sm));
    }
    root.append(anchor(section('Sessões', 'Entrou em um aparelho que não é seu? Saia de todos.', h('div', { class: 'row-line gap' }, L.btn('Sair de todos os aparelhos', { ico: 'logout', onclick: async () => { if (await confirmBox('Sair de todos os aparelhos', 'Você continua nesta tela e os outros aparelhos precisam entrar de novo.', 'Sair dos outros')) { await api('POST', '/api/sessions/revoke', {}); toast('Pronto. Os outros aparelhos saíram.'); } } }))), 'seguranca'));

    root.append(section('Organização e IA', 'Dados da empresa, preferências regionais, instruções da IA e o que ela pode ver ficam no setup.', h('div', { class: 'row-line gap wrap' }, h('a', { class: 'btn btn-primary', href: '#/setup', text: 'Abrir setup' }))));\n    root.append(anchor(section('Conectores', 'Gerencie integrações prontas e conectores manuais usados pelo Scup, incluindo servidores MCP locais.', h('p', { class: 'muted', text: 'Adicione serviços externos, configure endpoints e verifique a disponibilidade das bridges locais.' }), h('div', { class: 'row-line gap wrap' }, h('a', { class: 'btn btn-primary', href: '#/integracoes', text: 'Abrir central de conectores' }))), 'conectores'));

    // Dados
    const file = h('input', { type: 'file', accept: 'application/json,.json', hidden: true, 'aria-label': 'Arquivo de backup' });
    file.addEventListener('change', async () => {
      const f = file.files[0]; if (!f) return; try {
        if (f.size > 4e6) throw new Error('Arquivo grande demais.'); const doc = JSON.parse(await f.text()); const data = doc && doc.data ? doc.data : doc; if (!data || typeof data !== 'object') throw new Error('Arquivo inválido.');
        if (!(await confirmBox('Importar backup', 'Isso substitui TODOS os dados atuais pelos do arquivo. Deseja continuar?', 'Substituir', true))) return; S.replaceAll(data); await S.flush(); toast('Backup importado.'); ctx.rerender();
      } catch (err) { toast(err.message || 'Não consegui ler o arquivo.', { error: true }); } file.value = '';
    });
    root.append(anchor(section('Seus dados', 'Leve tudo com você ou restaure um backup.', h('div', { class: 'row-line gap wrap' },
      L.btn('Baixar backup (JSON)', { ico: 'download', onclick: () => { L.download(`nairbo-backup-${F.today()}.json`, JSON.stringify({ app: 'nairbo', exportedAt: new Date().toISOString(), data: S.data }, null, 2), 'application/json'); toast('Backup baixado.'); } }),
      L.btn('Importar backup', { ico: 'upload', onclick: () => file.click() }), file)), 'dados'));

    // Zona de perigo
    root.append(section('Excluir conta', 'Apaga sua conta e todos os seus dados do servidor. Não dá para desfazer.', h('div', {}, L.btn('Excluir minha conta', { kind: 'danger', ico: 'trash', onclick: async () => {
      const fields = [{ name: 'confirm', label: 'Digite EXCLUIR para confirmar', required: true }]; if (u.hasPassword) fields.push({ name: 'password', label: 'Sua senha', required: true });
      const v = await L.formModal({ title: 'Excluir conta', submit: 'Excluir para sempre', fields }); if (!v) return;
      try { await api('POST', '/api/account/delete', { confirm: v.confirm, password: v.password }); try { localStorage.removeItem(S.cacheKey()); } catch { /* ok */ } location.href = '/'; } catch (err) { toast(err.message, { error: true }); }
    } }))));
    root.append(h('p', { class: 'muted center-text', text: `Nairbo 2.0 · conta criada em ${F.fmtDate(F.toISO(new Date(u.createdAt)))}` }));
    if (ctx.param) setTimeout(() => { const t = root.querySelector('#set-' + CSS.escape(ctx.param)); if (t) t.scrollIntoView({ block: 'start' }); }, 60);
    return root;
  };
})();
