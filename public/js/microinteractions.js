/* Microinterações progressivas e leves. Não interfere em dados nem navegação. */
(function () {
  'use strict';
  const reduced = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const finePointer = window.matchMedia && window.matchMedia('(hover: hover) and (pointer: fine)').matches;
  const revealSelector = '.page-head, .panel, .app-tile, .tool-card, .metric-card';
  function enhance(root) {
    if (!root || !root.querySelectorAll) return;
    const nodes = root.querySelectorAll(revealSelector);
    if (!reduced && 'IntersectionObserver' in window) {
      nodes.forEach(node => {
        if (node.dataset.nbReveal) return;
        node.dataset.nbReveal = 'true';
        node.classList.add('nb-reveal-pending');
        observer.observe(node);
      });
    }
    if (finePointer) nodes.forEach(node => { if (!node.hasAttribute('data-nb-spotlight')) node.setAttribute('data-nb-spotlight',''); });
  }
  const observer = !reduced && 'IntersectionObserver' in window ? new IntersectionObserver(entries => {
    entries.forEach(entry => {
      if (!entry.isIntersecting) return;
      entry.target.classList.remove('nb-reveal-pending');
      entry.target.classList.add('nb-reveal-in');
      observer.unobserve(entry.target);
    });
  }, { threshold: 0.06, rootMargin: '0px 0px -24px 0px' }) : null;
  if (finePointer) document.addEventListener('pointermove', event => {
    const card = event.target.closest('[data-nb-spotlight]');
    if (!card) return;
    const rect = card.getBoundingClientRect();
    card.style.setProperty('--nb-x', (event.clientX - rect.left) + 'px');
    card.style.setProperty('--nb-y', (event.clientY - rect.top) + 'px');
  }, { passive:true });
  const main = document.getElementById('main');
  if (main) {
    enhance(main);
    new MutationObserver(records => records.forEach(record => record.addedNodes.forEach(node => {
      if (node.nodeType === 1) { if (node.matches && node.matches(revealSelector)) enhance({querySelectorAll:() => [node]}); enhance(node); }
    }))).observe(main, { childList:true, subtree:true });
  }
  window.NairboMotion = { refresh: () => enhance(main) };
})();
