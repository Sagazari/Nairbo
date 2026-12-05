/* Tema (mesma chave do app) e animação de abertura, antes de pintar a página. */
(function () {
  var t; try { t = localStorage.getItem('nb.theme'); } catch (e) { /* sem armazenamento */ }
  if (t !== 'light' && t !== 'dark') t = window.matchMedia && window.matchMedia('(prefers-color-scheme: light)').matches ? 'light' : 'dark';
  document.documentElement.setAttribute('data-theme', t);
  try { if (!sessionStorage.getItem('ni') && !matchMedia('(prefers-reduced-motion:reduce)').matches) document.documentElement.classList.add('pi'); } catch (e) { /* ok */ }
})();
