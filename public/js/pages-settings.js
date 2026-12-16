/* Configurações: perfil, e-mail, aparência, segurança, dados e conta. */
(function () {
  const { h, icon, confirmBox, toast, passwordField, api, busy } = UI; const F = NB; const S = window.Store; const L = window.Lib;
  const Pages = (window.Pages = window.Pages || {});
  const section = (title, desc, ...body) => h('section', { class: 'panel set-sec' }, h('div', { class: 'set-head' }, h('h2', { text: title }), desc ? h('p', { class: 'muted', text: desc }) : null), ...body);
  const msg = () => h('p', { class: 'hint', role: 'status' });
  const say = (el, text, bad) => { el.textContent = text; el.className = 'hint ' + (bad ? 'neg' : 'pos'); };

  Pages.config = (ctx) => {
    const u = S.user; const root = h('div', { class: 'page narrow-page' });
    root.append(L.pageHeader('Configurações', 'Conta, aparência, segurança e dados.'));

    // Perfil
    const nameIn = h('input', { class: 'input', type: 'text', value: u.name, maxlength: 40, autocomplete: 'name' }); const pm = msg();
    root.append(section('Perfil', 'Como você aparece no app.', UI.field('Nome', nameIn, u.hasPassword ? 'É também o nome que você usa para entrar.' : 'Sua conta entra pelo Google.'),
      h('div', {}, L.btn('Salvar nome', { kind: 'primary', onclick: (e) => busy(e.currentTarget, async () => { try { const r = await api('POST', '/api/profile', { name: nameIn.value }); S.user = r.user; say(pm, 'Nome atualizado.'); document.dispatchEvent(new CustomEvent('nb:user')); } catch (err) { say(pm, err.message, true); } }) })), pm));

    // Foto de perfil
    const avatarFile = h('input', { type: 'file', accept: 'image/png,image/jpeg,image/webp', hidden: true });
    const avatarPreview = h('img', { class: 'profile-preview', src: u.avatar || '', alt: 'Foto de perfil', hidden: !u.avatar });
    const avatarStatus = msg();
    avatarFile.addEventListener('change', async () => {
      const f = avatarFile.files && avatarFile.files[0]; if (!f) return;
      if (f.size > 180 * 1024) { say(avatarStatus, 'A imagem precisa ter até 180 KB.', true); return; }
      if (!/^image\/(png|jpeg|webp)$/.test(f.type)) { say(avatarStatus, 'Use PNG, JPG ou WebP.', true); return; }
      const reader = new FileReader();
      reader.onload = async () => { try { const avatar = String(reader.result || ''); const r = await api('POST', '/api/profile', { name: nameIn.value, avatar }); S.user = r.user; avatarPreview.src = avatar; avatarPreview.hidden = false; say(avatarStatus, 'Foto de perfil atualizada.'); document.dispatchEvent(new CustomEvent('nb:user')); } catch (e) { say(avatarStatus, e.message, true); } };
      reader.readAsDataURL(f);
    });
    root.append(section('Foto de perfil', 'Escolha uma imagem que identifique sua conta.', h('div', { class: 'profile-edit' }, avatarPreview, L.btn('Escolher imagem', { kind: 'primary', ico: 'image', onclick: () => avatarFile.click() }), avatarFile), avatarStatus));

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
    root.append(section('Aparência e privacidade', null, h('div', { class: 'field' }, h('span', { class: 'label', text: 'Tema' }), L.segmented([['system', 'Automático'], ['light', 'Claro'], ['dark', 'Escuro']], th, (v) => { S.setPref('theme', v); UI.setTheme(v === 'system' ? (matchMedia('(prefers-color-scheme: light)').matches ? 'light' : 'dark') : v); try { if (v === 'system') localStorage.removeItem('nb.theme'); } catch { /* ok */ } ctx.rerender(); })),
      (() => { const c = h('input', { type: 'checkbox' }); c.checked = S.data.prefs.hide; c.addEventListener('change', () => { S.setPref('hide', c.checked); }); return h('label', { class: 'check' }, c, h('span', { text: 'Ocultar valores em reais por padrão (útil em lugares públicos)' })); })()));

    // Segurança
    if (u.hasPassword) {
      const cur = passwordField('Senha atual', { autocomplete: 'current-password' }), nw = passwordField('Nova senha', { autocomplete: 'new-password' }); const sm = msg();
      root.append(section('Senha', 'Ao trocar a senha, os outros aparelhos saem da conta.', cur.el, nw.el, h('div', {}, L.btn('Alterar senha', { kind: 'primary', onclick: (e) => busy(e.currentTarget, async () => { try { await api('POST', '/api/password/change', { current: cur.input.value, next: nw.input.value }); cur.input.value = nw.input.value = ''; say(sm, 'Senha alterada.'); } catch (err) { say(sm, err.message, true); } }) })), sm));
    }
    root.append(section('Sessões', 'Entrou em um aparelho que não é seu? Saia de todos.', h('div', { class: 'row-line gap' }, L.btn('Sair de todos os aparelhos', { ico: 'logout', onclick: async () => { if (await confirmBox('Sair de todos os aparelhos', 'Você continua nesta tela e os outros aparelhos precisam entrar de novo.', 'Sair dos outros')) { await api('POST', '/api/sessions/revoke', {}); toast('Pronto. Os outros aparelhos saíram.'); } } }))));

    root.append(section('Organização e IA', 'Dados da empresa, preferências regionais, instruções da IA e o que ela pode ver ficam no setup.', h('div', { class: 'row-line gap wrap' }, h('a', { class: 'btn btn-primary', href: '#/setup', text: 'Abrir setup' }))));

    root.append(section('Convites', 'Convites para participar de organizações e equipes.', h('p', { class: 'muted', text: 'Veja os convites recebidos e escolha se deseja participar.' }), h('a', { class: 'btn btn-primary', href: '#/convites', text: 'Ver meus convites' })));

    // Dados
    const file = h('input', { type: 'file', accept: 'application/json,.json', hidden: true, 'aria-label': 'Arquivo de backup' });
    file.addEventListener('change', async () => {
      const f = file.files[0]; if (!f) return; try {
        if (f.size > 4e6) throw new Error('Arquivo grande demais.'); const doc = JSON.parse(await f.text()); const data = doc && doc.data ? doc.data : doc; if (!data || typeof data !== 'object') throw new Error('Arquivo inválido.');
        if (!(await confirmBox('Importar backup', 'Isso substitui TODOS os dados atuais pelos do arquivo. Deseja continuar?', 'Substituir', true))) return; S.replaceAll(data); await S.flush(); toast('Backup importado.'); ctx.rerender();
      } catch (err) { toast(err.message || 'Não consegui ler o arquivo.', { error: true }); } file.value = '';
    });
    root.append(section('Seus dados', 'Leve tudo com você ou restaure um backup.', h('div', { class: 'row-line gap wrap' },
      L.btn('Baixar backup (JSON)', { ico: 'download', onclick: () => { L.download(`nairbo-backup-${F.today()}.json`, JSON.stringify({ app: 'nairbo', exportedAt: new Date().toISOString(), data: S.data }, null, 2), 'application/json'); toast('Backup baixado.'); } }),
      L.btn('Importar backup', { ico: 'upload', onclick: () => file.click() }), file)));

    // Zona de perigo
    root.append(section('Excluir conta', 'Apaga sua conta e todos os seus dados do servidor. Não dá para desfazer.', h('div', {}, L.btn('Excluir minha conta', { kind: 'danger', ico: 'trash', onclick: async () => {
      const fields = [{ name: 'confirm', label: 'Digite EXCLUIR para confirmar', required: true }]; if (u.hasPassword) fields.push({ name: 'password', label: 'Sua senha', required: true });
      const v = await L.formModal({ title: 'Excluir conta', submit: 'Excluir para sempre', fields }); if (!v) return;
      try { await api('POST', '/api/account/delete', { confirm: v.confirm, password: v.password }); try { localStorage.removeItem(S.cacheKey()); } catch { /* ok */ } location.href = '/'; } catch (err) { toast(err.message, { error: true }); }
    } }))));
    root.append(h('p', { class: 'muted center-text', text: `Nairbo 2.0 · conta criada em ${F.fmtDate(F.toISO(new Date(u.createdAt)))}` }));
    return root;
  };
})();
