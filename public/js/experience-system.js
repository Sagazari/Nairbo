/* Nairbo Experience interactions — vanilla JS, progressive enhancement. */
(() => {
  'use strict';
  const root=document.documentElement;
  if(root.dataset.nxExperience==='1') return;
  root.dataset.nxExperience='1';
  const reduced=!!(window.matchMedia&&window.matchMedia('(prefers-reduced-motion: reduce)').matches);
  const revealSelector='.hero,.stmt,.sec,.how,.prod,.end,.auth-card,.auth-copy,.preview,.card,.sc,.pc,.ps,.panel,.stat,.tool-card,.wallet-card,.note-card,.shortcut,.room-card,.ban-card,.cards>article,.cards>div';
  const spotlightSelector='.card,.sc,.pc,.ps,.panel,.stat,.tool-card,.wallet-card,.note-card,.shortcut,.room-card,.preview,.auth-card,.ban-card';
  const magneticSelector='.hero .acts .btn,.nav .btn,.cta,[data-magnetic]';
  const seen=new WeakSet();
  let observer=null;
  if(!reduced&&'IntersectionObserver' in window){
    observer=new IntersectionObserver(entries=>{
      entries.forEach(entry=>{
        if(entry.isIntersecting){entry.target.classList.add('nx-visible');observer.unobserve(entry.target)}
      });
    },{threshold:.06,rootMargin:'0px 0px -24px 0px'});
  }
  function collect(scope,selector){
    const found=[];
    if(scope.nodeType===1&&scope.matches&&scope.matches(selector)) found.push(scope);
    if(scope.querySelectorAll) found.push(...scope.querySelectorAll(selector));
    return found;
  }
  function enhance(scope){
    if(!scope||!scope.querySelectorAll) return;
    collect(scope,revealSelector).forEach((el,index)=>{
      if(seen.has(el)) return;
      seen.add(el);
      el.setAttribute('data-nx-reveal','');
      if(index<4) el.style.setProperty('--nx-delay',(index%4)*45+'ms');
      if(reduced||!observer) el.classList.add('nx-visible');
      else observer.observe(el);
    });
    collect(scope,spotlightSelector).forEach(el=>el.setAttribute('data-nx-spotlight',''));
    if(!reduced) collect(scope,magneticSelector).forEach(el=>{
      if(el.dataset.nxMagneticReady) return;
      el.dataset.nxMagneticReady='1';
      el.setAttribute('data-nx-magnetic','');
      el.addEventListener('pointermove',ev=>{
        if(ev.pointerType!=='mouse'||window.matchMedia('(max-width: 760px)').matches) return;
        const r=el.getBoundingClientRect();
        const dx=(ev.clientX-r.left-r.width/2)/Math.max(r.width,1);
        const dy=(ev.clientY-r.top-r.height/2)/Math.max(r.height,1);
        el.style.transform='translate('+(dx*3)+'px,'+(dy*2)+'px)';
      },{passive:true});
      el.addEventListener('pointerleave',()=>{el.style.transform=''}, {passive:true});
    });
  }
  document.addEventListener('pointermove',ev=>{
    if(ev.pointerType!=='mouse'||!ev.target.closest) return;
    const card=ev.target.closest('[data-nx-spotlight]');
    if(!card) return;
    const r=card.getBoundingClientRect();
    card.style.setProperty('--nx-x',(ev.clientX-r.left)+'px');
    card.style.setProperty('--nx-y',(ev.clientY-r.top)+'px');
  },{passive:true});
  enhance(document);
  if('MutationObserver' in window){
    const mutations=new MutationObserver(records=>{
      records.forEach(record=>record.addedNodes.forEach(node=>{
        if(node.nodeType===1) enhance(node);
      }));
    });
    if(document.body) mutations.observe(document.body,{childList:true,subtree:true});
  }
  window.addEventListener('pageshow',()=>enhance(document),{passive:true});
})();
