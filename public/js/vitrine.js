/* Vitrine pública: filtro por categoria, "quero este item" e envio do formulário de contato. */
(function () {
  const chips = document.querySelectorAll('.v-chip');
  chips.forEach((chip) => chip.addEventListener('click', () => {
    chips.forEach((c) => c.classList.toggle('on', c === chip));
    document.querySelectorAll('.v-card').forEach((card) => { card.hidden = Boolean(chip.dataset.filter) && card.dataset.cat !== chip.dataset.filter; });
  }));
  const form = document.querySelector('.v-form'); if (!form) return;
  const status = form.querySelector('.v-status'), item = form.elements.item;
  document.querySelectorAll('[data-ask]').forEach((a) => a.addEventListener('click', () => { item.value = a.dataset.ask; }));
  form.addEventListener('submit', async (e) => {
    e.preventDefault(); const btn = form.querySelector('button[type=submit]');
    status.className = 'v-status'; status.textContent = '';
    if (form.elements.name.value.trim().length < 2) { status.className = 'v-status err'; status.textContent = 'Informe seu nome.'; return form.elements.name.focus(); }
    if (form.elements.phone.value.replace(/\D/g, '').length < 10) { status.className = 'v-status err'; status.textContent = 'Informe o WhatsApp com DDD.'; return form.elements.phone.focus(); }
    btn.disabled = true;
    try {
      const r = await fetch(`/api/vitrine/${form.dataset.slug}/lead`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(Object.fromEntries(new FormData(form))) });
      const j = await r.json().catch(() => ({}));
      if (!r.ok) throw new Error(j.error || 'Não foi possível enviar agora.');
      form.reset(); status.className = 'v-status ok'; status.textContent = 'Recebemos! Você será chamado no WhatsApp em breve.';
    } catch (err) { status.className = 'v-status err'; status.textContent = err.message; } finally { btn.disabled = false; }
  });
})();
