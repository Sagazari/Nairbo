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

    // Configurações empresariais e regionais (preferências locais nesta versão).
    const localGet = (key, fallback='') => { try { return localStorage.getItem('nairbo.setting.'+key) ?? fallback; } catch { return fallback; } };
    const localSave = (key, value) => { try { localStorage.setItem('nairbo.setting.'+key, value); } catch { /* armazenamento indisponível */ } };
    const phone = h('input', { class:'input', type:'tel', value:localGet('phone'), placeholder:'+55 83 9 0000-0000', autocomplete:'tel' });
    const company = h('input', { class:'input', value:localGet('company'), placeholder:'Nome legal ou comercial da organização' });
    const taxid = h('input', { class:'input', value:localGet('taxid'), placeholder:'Identificador fiscal (opcional)' });
    const department = h('input', { class:'input', value:localGet('department'), placeholder:'Ex.: Administração, Financeiro' });
    const country = h('select', { class:'input' }, ...[['BR','Brasil'],['US','Estados Unidos'],['PT','Portugal'],['GB','Reino Unido'],['ES','Espanha'],['FR','França'],['DE','Alemanha'],['CA','Canadá'],['MX','México'],['JP','Japão']].map(([v,t])=>h('option',{value:v,text:t,selected:localGet('country','BR')===v})));
    const currency = h('select', { class:'input' }, ...[['BRL','BRL · Real brasileiro'],['USD','USD · Dólar americano'],['EUR','EUR · Euro'],['GBP','GBP · Libra esterlina'],['CAD','CAD · Dólar canadense'],['JPY','JPY · Iene']].map(([v,t])=>h('option',{value:v,text:t,selected:localGet('currency','BRL')===v})));
    const timezone = h('select', { class:'input' }, ...[['America/Sao_Paulo','Brasília (UTC−03:00)'],['America/New_York','Nova York'],['Europe/Lisbon','Lisboa'],['Europe/London','Londres'],['Europe/Paris','Paris'],['Asia/Tokyo','Tóquio']].map(([v,t])=>h('option',{value:v,text:t,selected:localGet('timezone','America/Sao_Paulo')===v})));
    const orgMsg=msg();
    root.append(section('Organização', 'Identidade, contato e dados regionais usados nos documentos e fluxos da empresa.',
      UI.field('Nome da organização',company), UI.field('Identificador fiscal',taxid,'Ex.: CNPJ, EIN, VAT ou equivalente conforme o país.'), UI.field('Departamento padrão',department), UI.field('Telefone de contato',phone,'Inclua o código internacional do país. A validação por SMS ainda não está conectada.'),
      h('div',{class:'form-grid'},UI.field('País ou região',country),UI.field('Moeda principal',currency),UI.field('Fuso horário',timezone)),
      h('div',{},L.btn('Salvar configurações da organização',{kind:'primary',onclick:()=>{[['company',company],['taxid',taxid],['department',department],['phone',phone],['country',country],['currency',currency],['timezone',timezone]].forEach(([k,e])=>localSave(k,e.value));say(orgMsg,'Preferências salvas neste dispositivo. Para sincronizar entre membros, falta persistência empresarial no servidor.');}}),orgMsg)));

    const notifyOptions=[['email_security','Alertas de segurança por e-mail'],['email_activity','Resumo de atividades da organização'],['email_approvals','Solicitações de aprovação'],['email_billing','Faturas, pagamentos e cobrança'],['push_mentions','Menções e mensagens diretas'],['push_tasks','Prazos e tarefas atribuídas'],['digest_weekly','Resumo semanal para administradores']];
    const notifyNodes=notifyOptions.map(([key,label])=>{const c=h('input',{type:'checkbox'});c.checked=localGet(key,'true')==='true';c.addEventListener('change',()=>localSave(key,String(c.checked)));return h('label',{class:'check'},c,h('span',{text:label}));});
    root.append(section('Notificações e e-mail', 'Escolha quais eventos devem gerar alertas. O envio efetivo depende da configuração do serviço de e-mail e das preferências do usuário.',
      h('div',{class:'settings-checks'},...notifyNodes),h('p',{class:'callout',text:'E-mails de convite, alertas, relatórios e notificações precisam de templates, filas de envio, domínio autenticado (SPF/DKIM/DMARC) e provedor transacional configurado.'})));

    const policyOptions=[['require_mfa','Exigir autenticação em duas etapas'],['session_alerts','Alertar sobre novos dispositivos'],['restrict_exports','Restringir exportação de dados a administradores'],['room_approval','Exigir aprovação para criar salas privadas'],['webhook_admin','Somente administradores podem gerenciar webhooks'],['audit_changes','Registrar alterações administrativas'],['invite_domain','Restringir convites a domínios autorizados']];
    const policyNodes=policyOptions.map(([key,label])=>{const c=h('input',{type:'checkbox'});c.checked=localGet(key,'false')==='true';c.addEventListener('change',()=>localSave(key,String(c.checked)));return h('label',{class:'check'},c,h('span',{text:label}));});
    const domains=h('input',{class:'input',value:localGet('allowed_domains'),placeholder:'empresa.com, filial.com'});
    root.append(section('Acesso, permissões e salas', 'Políticas administrativas planejadas para organizações. As opções abaixo são preferências de interface e ainda não impõem bloqueios no servidor.',
      h('div',{class:'settings-checks'},...policyNodes),UI.field('Domínios permitidos para convites',domains,'Separe vários domínios por vírgula.'),L.btn('Salvar política de acesso',{kind:'primary',onclick:()=>{localSave('allowed_domains',domains.value);toast('Preferências locais salvas. As políticas ainda não estão aplicadas no backend.');}})));

    root.append(section('Preferências de trabalho', 'Personalize a experiência da organização.',
      ...[['default_role','Função padrão de novos membros',[['member','Membro'],['manager','Gestor'],['finance','Financeiro']]],['default_room','Visibilidade padrão de novas salas',[['private','Privada'],['org','Toda a organização'],['department','Por departamento']]],['date_format','Formato de data',[['DD/MM/YYYY','DD/MM/AAAA'],['MM/DD/YYYY','MM/DD/AAAA'],['YYYY-MM-DD','AAAA-MM-DD']]]].map(([key,label,opts])=>{const sel=h('select',{class:'input'},...opts.map(([v,t])=>h('option',{value:v,text:t,selected:localGet(key,opts[0][0])===v})));sel.addEventListener('change',()=>localSave(key,sel.value));return UI.field(label,sel);} )));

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
    root.append(h('p', { class: 'muted center-text', text: `Nairbo 1.0 · conta criada em ${F.fmtDate(F.toISO(new Date(u.createdAt)))}` }));
    return root;
  };
})();
