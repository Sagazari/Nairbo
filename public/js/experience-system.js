/* Nairbo Experience interactions — vanilla JS, progressive enhancement. */
(() => {
  'use strict';
  const root = document.documentElement;
  if (root.dataset.nxExperience === '1') return;
  root.dataset.nxExperience = '1';
  const reduced = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const revealSelector = '.hero,.stmt,.sec,.how,.prod,.end,.auth-card,.auth-copy,.preview,.card,.sc,.pc,.ps,.panel,.stat,.tool-card,.wallet-card,.note-card,.shortcut,.room-card,.ban-card,.cards>article,.cards>div';
  const spotlightSelector = '.card,.sc,.pc,.ps,.panel,.stat,.tool-card,.wallet-card,.note-card,.shortcut,.room-card,.preview,.auth-card,.ban-card';
  const magneticSelector = '.hero .acts .btn,.nav .btn,.cta,[data-magnetic]';
  const seen = new WeakSet();
  let observer = null;
  if (!reduced && 'IntersectionObserver' in window) {
    observer = new IntersectionObserver(entries => {
      entries.forEach(entry => {
        if (entry.isIntersecting) {
          entry.target.classList.add('nx-visible');
          observer.unobserve(entry.target);
        }
      });
    }, {threshold:0.08,rootMargin:'0px 0px -36px 0px'});
  }
  function enhance(scope) {
    if (!scope || !scope.querySelectorAll) return;
    scope.querySelectorAll(revealSelector).forEach((el, index) => {
      if (seen.has(el)) return;
      seen.add(el);
      if (!el.hasAttribute('data-nx-reveal')) el.setAttribute('data-nx-reveal','');
      if (index < 4) el.style.setProperty('--nx-delay', (index % 4) * 55 + 'ms');
      if (reduced || !observer) el.classList.add('nx-visible');
      else observer.observe(el);
    });
    scope.querySelectorAll(spotlightSelector).forEach(el => {
      if (!el.hasAttribute('data-nx-spotlight')) el.setAttribute('data-nx-spotlight','');
    });
    if (!reduced) scope.querySelectorAll(magneticSelector).forEach(el => {
      if (el.dataset.nxMagneticReady) return;
      el.dataset.nxMagneticReady = '1';
      el.setAttribute('data-nx-magnetic','');
      el.addEventListener('pointermove', ev => {
        if (ev.pointerType !== 'mouse' || window.matchMedia('(max-width: 760px)').matches) return;
        const r = el.getBoundingClientRect();
        const dx = (ev.clientX - r.left - r.width / 2) / Math.max(r.width,1);
        const dy = (ev.clientY - r.top - r.height / 2) / Math.max(r.height,1);
        el.style.transform = 'translate(' + (dx * 4) + 'px,' + (dy * 3) + 'px)';
      }, {passive:true});
      el.addEventListener('pointerleave', () => { el.style.transform = ''; }, {passive:true});
    });
  }
  function pointerSpotlight(ev) {
    const card = ev.target.closest('[data-nx-spotlight]');
    if (!card || ev.pointerType !== 'mouse') return;
    const r = card.getBoundingClientRect();
    card.style.setProperty('--nx-x', (ev.clientX-r.left)+'px');
    card.style.setProperty('--nx-y', (ev.clientY-r.top)+'px');
  }
  document.addEventListener('pointermove', pointerSpotlight, {passive:true});
  enhance(document);
  if ('MutationObserver' in window) {
    const mutations = new MutationObserver(records => {
      records.forEach(record => record.addedNodes.forEach(node => {
        if (node.nodeType === 1) {
          if (node.matches && node.matches(revealSelector)) enhance(node.parentNode || document);
          enhance(node);
        }
      }));
    });
    mutations.observe(document.body || document.documentElement, {childList:true,subtree:true});
  }
  window.addEventListener('pageshow', () => enhance(document), {passive:true});
})();
