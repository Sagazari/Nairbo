/* Site institucional: menu mobile, entrada suave das seções e formulário de contato. */
(function () {
  // Endereços da página inicial antiga continuam levando ao lugar certo.
  if (location.pathname === '/' && location.hash) {
    const to = { '#fale-conosco': '/contato', '#produto': '/apresentacao#produto', '#modelos': '/apresentacao#modelos', '#planos': '/precos' }[location.hash];
    if (to) { location.replace(to); return; }
  }
  document.documentElement.classList.add('js');
  const $ = (s) => document.querySelector(s);
  document.querySelectorAll('[data-year]').forEach((el) => { el.textContent = new Date().getFullYear(); });

  const burger = $('.burger'), menu = $('#mnav');
  const setMenu = (open) => { menu.hidden = !open; burger.setAttribute('aria-expanded', String(open)); };
  burger.addEventListener('click', () => setMenu(menu.hidden));
  menu.addEventListener('click', (e) => { if (e.target.closest('a')) setMenu(false); });
  addEventListener('keydown', (e) => { if (e.key === 'Escape' && !menu.hidden) { setMenu(false); burger.focus(); } });

  const items = document.querySelectorAll('.reveal');
  if (!('IntersectionObserver' in window)) items.forEach((el) => el.classList.add('in'));
  else {
    const seen = new IntersectionObserver((list) => list.forEach((e) => { if (e.isIntersecting) { e.target.classList.add('in'); seen.unobserve(e.target); } }), { rootMargin: '0px 0px -40px 0px' });
    items.forEach((el) => seen.observe(el));
  }

  const form = $('#contato');
  if (form) form.addEventListener('submit', (e) => {
    e.preventDefault();
    const f = form.elements, status = $('#cst');
    const bad = [f.nome, f.email, f.mensagem].filter((i) => { const no = !i.value.trim() || !i.checkValidity(); i.setAttribute('aria-invalid', String(no)); return no; });
    if (bad.length) { status.textContent = 'Preencha o nome, um e-mail válido e a mensagem.'; bad[0].focus(); return; }
    const body = `Nome: ${f.nome.value.trim()}\nE-mail: ${f.email.value.trim()}\n\n${f.mensagem.value.trim()}`;
    location.href = `mailto:nairboinc@gmail.com?subject=${encodeURIComponent('Contato pelo site: ' + f.assunto.value)}&body=${encodeURIComponent(body)}`;
    status.textContent = 'Abrindo o seu aplicativo de e-mail. Se nada abrir, escreva para nairboinc@gmail.com.';
  });
})();
