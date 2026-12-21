/* Aplica o tema antes de pintar a página, para não piscar. */
(function () {
  var t; try { t = localStorage.getItem('nb.theme'); } catch (e) { /* sem armazenamento */ }
  if (t !== 'light' && t !== 'dark') t = 'light';
  document.documentElement.setAttribute('data-theme', t);
})();
