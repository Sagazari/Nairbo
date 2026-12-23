/* Tela de entrada: nome e senha, criar conta, recuperar senha e Google. */
(function () {
  const { h, icon, loader, busy, api, passwordField, themeButton, hideSplash, native, nativeCall } = UI;
  const $ = (id) => document.getElementById(id);
  document.getElementById('splash-loader').replaceWith(loader('lg'));
  document.querySelectorAll('[data-icon]').forEach((s) => s.replaceWith(icon(s.dataset.icon)));
  $('theme-slot').replaceWith(themeButton());

  // Entrada do app Scup (APK só do Scup): mesma tela de login, com a cara e o texto do Scup.
  const scupMode = (() => { try { const q = new URLSearchParams(location.search).get('app'); if (q === 'scup') localStorage.setItem('nb.mode', 'scup'); else if (q === 'nairbo') localStorage.removeItem('nb.mode'); return localStorage.getItem('nb.mode') === 'scup'; } catch { return false; } })();
  if (scupMode) {
    document.body.classList.add('scup-auth'); document.title = 'Entrar no Scup';
    const cat = () => h('img', { class: 'scup-cat', src: '/assets/scup-cat.svg', alt: 'Scup', draggable: 'false' });
    document.querySelectorAll('.brand-link .logo').forEach((l) => l.replaceWith(h('span', { class: 'scup-brand' }, cat(), h('b', { text: 'Scup' }))));
    const q = (sel) => document.querySelector(sel);
    q('.auth-copy .eyebrow').textContent = 'Seu assistente';
    q('.auth-copy h1').replaceChildren('Oi, eu sou o Scup. ', h('span', { class: 'shine', text: 'Vamos conversar?' }));
    q('.auth-copy .lead').textContent = 'Tire dúvidas, escreva, estude e crie junto comigo. Envie arquivos e fotos, pesquise na web e conecte seus dados.';
    q('.auth-copy .ticks').replaceChildren(...['Conversas com letra grande e confortável de ler', 'Arquivos, fotos e câmera na conversa', 'Pesquisa na web e conectores', 'Modelos Atrium, Moud e Fathic, com esforço ajustável'].map((t) => h('li', {}, icon('check'), t)));
    q('.auth-copy').after(h('div', { class: 'scup-hero', 'aria-hidden': 'true' }, cat()));
    const pv = q('.preview'); if (pv) pv.remove();
    const gb = $('google-btn'); let flag = false; try { flag = localStorage.getItem('nb.scup.google') === '1'; } catch { /* ok */ }
    if (gb && !flag) { const or = q('.or'); gb.hidden = true; if (or) or.hidden = true; }
    const tl = q('#tab-login'); if (tl) tl.textContent = 'Entrar no Scup';
  }

  const lpw = passwordField('Senha', { autocomplete: 'current-password' }); $('l-pw-slot').replaceWith(lpw.el);
  const spw = passwordField('Senha', { autocomplete: 'new-password' }); $('s-pw-slot').replaceWith(spw.el);
  const spw2 = passwordField('Repita a senha', { autocomplete: 'new-password' }); $('s-pw2-slot').replaceWith(spw2.el);
  const fpw = passwordField('Nova senha', { autocomplete: 'new-password' }); $('f-pw-slot').replaceWith(fpw.el);

  const notice = $('notice');
  function say(text, ok) { notice.hidden = !text; notice.textContent = text || ''; notice.className = 'notice' + (ok ? ' ok' : ''); }
  const goBanned = (ban) => { const q = new URLSearchParams({ motivo: ban?.reason || 'Sua conta está suspensa.' }); if (ban?.banUntil) q.set('ate', new Date(ban.banUntil).toISOString()); if (ban?.permanent) q.set('permanente','1'); location.replace('/banido?' + q.toString()); };
  const ERROS = { google_off: 'O login com o Google ainda não foi ativado neste site.', google_negado: 'Você cancelou o login com o Google.', google_estado: 'O login com o Google expirou. Tente de novo.', google_falhou: 'O Google não confirmou o login. Tente de novo.' };
  const q = new URLSearchParams(location.search); if (q.get('erro') && ERROS[q.get('erro')]) say(ERROS[q.get('erro')]);

  // Abas
  const tabs = [$('tab-login'), $('tab-signup')]; const panels = { 'tab-login': $('panel-login'), 'tab-signup': $('panel-signup') };
  function show(id) {
    for (const t of tabs) { const on = t.id === id; t.setAttribute('aria-selected', String(on)); t.tabIndex = on ? 0 : -1; panels[t.id].hidden = !on; }
    $('panel-forgot').hidden = true; say('');
    if (id === 'tab-signup' && location.hash !== '#criar') history.replaceState(null, '', '#criar'); if (id === 'tab-login') history.replaceState(null, '', location.pathname + location.search);
  }
  tabs.forEach((t) => { t.addEventListener('click', () => show(t.id)); t.addEventListener('keydown', (e) => { if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') { const n = tabs[(tabs.indexOf(t) + 1) % 2]; n.focus(); show(n.id); } }); });
  if (location.hash === '#criar') show('tab-signup');

  // Google: avisa se ainda não foi configurado
  let googleOn = true;
  fetch('/api/config').then((r) => r.json()).then((c) => { googleOn = native ? Boolean(c.googleClientId) : c.google; c.google = googleOn; if (!c.google) $('google-btn').classList.add('is-off'); }).catch(() => {});
  $('google-btn').addEventListener('click', (e) => { if (!googleOn) { e.preventDefault(); say('O login com o Google ainda não foi ativado neste site. Use nome e senha por enquanto.'); } });
  if (native) {
    // Dentro do app o Google abre a escolha de conta do próprio Android, sem navegador.
    $('google-btn').addEventListener('click', (e) => {
      e.preventDefault(); if (!googleOn) return;
      busy($('google-btn'), async () => {
        try {
          const { nonce, clientId } = await api('GET', '/api/auth/google/nonce');
          const r = await nativeCall({ type: 'google', nonce, clientId });
          // O Android só diz "cancelado" tanto quando você volta quanto quando o Google recusa o app; mostramos os dois lados.
          const why = r.sha1 ? ' Se você escolheu uma conta e voltou para cá, o Google não aceitou este app: no Google Cloud, no cliente OAuth Android, confira o pacote ' + (r.package || 'com.nairbo.app') + ' e o SHA-1 ' + r.sha1 + '.' : '';
          if (r.cancelled) return say('Login com o Google cancelado.' + why + (r.detail ? ' (' + r.errorType + ': ' + r.detail + ')' : ''));
          if (!r.idToken) return say((r.error || 'O Google não confirmou o login. Tente de novo.') + why + (r.detail ? ' (' + r.errorType + ': ' + r.detail + ')' : ''));
          await api('POST', '/api/auth/google/native', { idToken: r.idToken });
          await nativeCall({ type: 'flushCookies' });
          let me = null;
          for (let attempt = 0; attempt < 8; attempt++) {
            me = await fetch('/api/me', { credentials: 'same-origin', cache: 'no-store' });
            if (me.ok) break;
            await new Promise((resolve) => setTimeout(resolve, 250));
          }
          if (!me || !me.ok) return say('O Google confirmou sua conta, mas a sessão não foi reconhecida pelo servidor. Tente novamente; seu acesso não foi alterado.');
          const accountData = await api('GET', '/api/data');
          const firstSetup = !accountData.data?.setup?.done;
          location.replace(firstSetup ? '/app#/setup' : '/app');
          await new Promise(() => {});
        } catch (err) { if (err.code === 'account_banned') return goBanned(err.ban); say(err.message); }
      });
    });
    // No app as telas vêm do próprio APK: quem já está conectado vai direto para dentro.
    fetch('/api/me', { credentials: 'same-origin' }).then((r) => { if (r.ok) location.replace('/app'); }).catch(() => {});
  }

  async function enter(path, body, btn) {
    await busy(btn, async () => {
      try { await api('POST', path, body); location.href = '/app'; await new Promise(() => {}); }
      catch (err) { if (err.code === 'account_banned') return goBanned(err.ban); if (err.status === 401 && path.includes('login')) say('Nome ou senha incorretos.'); else say(err.message); }
    });
  }
  $('panel-login').addEventListener('submit', (e) => {
    e.preventDefault(); const name = $('l-name').value.trim();
    if (!name || !lpw.input.value) return say('Digite seu nome e sua senha.');
    say(''); enter('/api/auth/login', { name, password: lpw.input.value }, e.submitter || e.target.querySelector('[type=submit]'));
  });

  // Força da senha
  spw.input.addEventListener('input', () => {
    const p = spw.input.value; let s = 0; if (p.length >= 8) s++; if (p.length >= 12) s++; if (/[a-z]/.test(p) && /[A-Z]/.test(p)) s++; if (/\d/.test(p)) s++; if (/[^\w\s]/.test(p)) s++;
    $('strength').dataset.level = String(p ? Math.min(4, Math.max(1, s - (p.length < 8 ? 1 : 0))) : 0);
  });
  $('panel-signup').addEventListener('submit', (e) => {
    e.preventDefault(); const name = $('s-name').value.trim(), pw = spw.input.value;
    if (name.length < 2) return say('Digite um nome com pelo menos 2 caracteres.');
    if (pw.length < 8 || !/\p{L}/u.test(pw) || !/\d/.test(pw)) return say('A senha precisa ter 8 caracteres ou mais, com letras e números.');
    if (pw !== spw2.input.value) return say('As senhas não são iguais.');
    if (!$('s-terms').checked) return say('Aceite os Termos e a Política de Privacidade para continuar.');
    say(''); enter('/api/auth/register', { name, password: pw }, e.submitter || e.target.querySelector('[type=submit]'));
  });

  // Recuperar senha
  $('forgot-open').addEventListener('click', () => { $('panel-login').hidden = true; $('panel-forgot').hidden = false; say(''); $('f-name').value = $('l-name').value; $('f-name').focus(); });
  $('forgot-back').addEventListener('click', () => show('tab-login'));
  $('panel-forgot').addEventListener('submit', (e) => {
    e.preventDefault(); const name = $('f-name').value.trim(); if (!name) return say('Digite o nome que você usa para entrar.');
    busy($('forgot-send'), async () => {
      try { await api('POST', '/api/password/forgot', { name }); say('Se existir uma conta com e-mail confirmado, o código chegou na caixa de entrada.', true); $('forgot-step2').hidden = false; $('f-code').focus(); }
      catch (err) { say(err.message); }
    });
  });
  $('forgot-reset').addEventListener('click', (e) => {
    busy(e.currentTarget, async () => {
      try { await api('POST', '/api/password/reset', { name: $('f-name').value.trim(), code: $('f-code').value.trim(), password: fpw.input.value }); show('tab-login'); say('Senha alterada. Entre com a nova senha.', true); }
      catch (err) { say(err.message); }
    });
  });
  hideSplash();
})();
