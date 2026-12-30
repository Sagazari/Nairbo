(()=>{'use strict';
const menu=document.querySelector('[data-bs-menu]'),mobile=document.querySelector('[data-bs-mobile]');
if(menu&&mobile){menu.addEventListener('click',()=>{const open=mobile.classList.toggle('open');menu.setAttribute('aria-expanded',String(open));});mobile.querySelectorAll('a').forEach(a=>a.addEventListener('click',()=>{mobile.classList.remove('open');menu.setAttribute('aria-expanded','false')}));}
const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches;
const items=[...document.querySelectorAll('.bs-reveal')];
if(!reduced&&'IntersectionObserver'in window){const io=new IntersectionObserver(entries=>entries.forEach(e=>{if(e.isIntersecting){e.target.classList.add('visible');io.unobserve(e.target)}}),{threshold:.12});items.forEach(el=>io.observe(el));}else items.forEach(el=>el.classList.add('visible'));
const year=document.querySelector('[data-bs-year]');if(year)year.textContent=new Date().getFullYear();
})();