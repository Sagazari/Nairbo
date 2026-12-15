const $=s=>document.querySelector(s),$$=s=>[...document.querySelectorAll(s)],sl=ms=>new Promise(r=>setTimeout(r,ms));
const RM=matchMedia('(prefers-reduced-motion:reduce)').matches;
$('#y').textContent=new Date().getFullYear();
const links=$('#links'),menu=$('#menu');
menu.onclick=()=>menu.setAttribute('aria-expanded',links.classList.toggle('open'));
links.querySelectorAll('a').forEach(a=>a.onclick=()=>{links.classList.remove('open');menu.setAttribute('aria-expanded','false')});
/* barras do hero */
const bars=$('#bars'),N=30;
for(let i=0;i<N;i++){const t=i/(N-1),c=document.createElement('div');c.className='col';
c.style.cssText=`--h:${14+86*Math.pow(t,1.35)}%;--d:${.5+i*.035}s;--c:hsl(${44-28*t} 100% ${60-8*t}%)`;c.innerHTML='<i></i>';bars.append(c)}
const fills=$$('#bars i');let mx=0,last=-9e3,heroOn=true;
$('#inicio').addEventListener('pointermove',e=>{const r=bars.getBoundingClientRect();mx=(e.clientX-r.left)/r.width*N;last=performance.now()});
new IntersectionObserver(e=>heroOn=e[0].isIntersecting).observe($('#inicio'));
function tick(t){if(heroOn){const idx=t-last<1800?mx:((t/85)%(N+18))-9;
fills.forEach((f,i)=>{const d=(i+.5-idx)/3.2;f.style.transform=`scaleY(${.7+.3*Math.exp(-d*d)})`})}requestAnimationFrame(tick)}
if(!RM)requestAnimationFrame(tick);
/* texto que acende com o scroll */
const st=$('#st');st.innerHTML=st.textContent.trim().split(' ').map(w=>`<span>${w}</span>`).join(' ');
const ws=[...st.children];
function sp(){const r=st.getBoundingClientRect(),p=Math.min(1,Math.max(0,(innerHeight*.85-r.top)/(r.height+innerHeight*.2))),n=Math.round(p*ws.length);ws.forEach((w,i)=>w.classList.toggle('on',i<n))}
addEventListener('scroll',sp,{passive:true});addEventListener('resize',sp);sp();
/* app: lançamentos aparecendo no painel */
const S=[['u','> Saldo total'],['a','R$ 4.299,50'],['c','Mercado           -R$ 200,50'],['c','Salário           +R$ 3.000,00'],['c','Internet (vence em 3 dias)'],['c','Meta viagem        68%'],['a','Tudo no seu painel do mês.']];
let tok=0;const term=$('#term'),ch=$$('.chips span');
async function run(){const my=++tok;
if(RM){term.textContent=S.map(s=>s[1]).join('\n');ch.forEach(c=>c.classList.add('on'));return}
while(my===tok){term.textContent='';ch.forEach(c=>c.classList.remove('on'));
for(const [k,x] of S){const d=document.createElement('div'),cur=document.createElement('i');d.className='l '+k;cur.className='cur';d.append(cur);term.append(d);
ch[k==='u'||k==='a'?0:(x.startsWith('Meta')?2:1)].classList.add('on');
for(const c of x){if(my!==tok)return;d.insertBefore(document.createTextNode(c),cur);await sl(k==='c'?18:28)}
cur.remove();await sl(k==='c'?420:520)}
ch[2].classList.add('on');await sl(4200)}}
new IntersectionObserver(e=>{if(e[0].isIntersecting){if(!term.textContent)run();else if(tok<0)run()}else{tok=-1;term.textContent=''}},{threshold:.3}).observe($('#win'));
/* padrão da rotina */
$('#pat').replaceChildren(...Array.from({length:24},()=>{const i=document.createElement('i');i.style.setProperty('--d',`-${(Math.random()*3.4).toFixed(2)}s`);return i}));
/* etapas */
const steps=$$('.step');
const so=new IntersectionObserver(es=>es.forEach(e=>{if(e.isIntersecting){steps.forEach(s=>s.classList.toggle('act',s===e.target));$('#cnt').textContent='0'+(steps.indexOf(e.target)+1)}}),{rootMargin:'-45% 0px -45% 0px'});
steps.forEach(s=>so.observe(s));
/* brilho do rodapé */
const end=$('.end');end.addEventListener('pointermove',e=>{const r=end.getBoundingClientRect();end.style.setProperty('--mx',e.clientX-r.left+'px');end.style.setProperty('--my',e.clientY-r.top+'px')});
/* roteador: início e contato */
const V=['fale-conosco'];const TT={'fale-conosco':'Fale conosco'};let cur='home';
function show(v){$$('[data-view]').forEach(m=>m.hidden=m.dataset.view!==v);document.title=(TT[v]?TT[v]+' | ':'')+'Nairbo | Tecnologia que abre caminhos';cur=v}
let first=true;
function route(){const h=location.hash.slice(1),tv=V.includes(h)?h:(h==='contato'?cur:'home');
const apply=()=>{show(tv);const el=!V.includes(h)&&h&&document.getElementById(h);el?el.scrollIntoView():scrollTo({top:0,behavior:'instant'});sp()};
if(first||RM||tv===cur){first=false;apply()}else{$('#wipe').classList.add('go');setTimeout(apply,430);setTimeout(()=>$('#wipe').classList.remove('go'),1000)}}
addEventListener('hashchange',route);
document.addEventListener('pointermove',e=>{const g=e.target.closest&&e.target.closest('.glass,.win');if(g){const r=g.getBoundingClientRect();g.style.setProperty('--gx',e.clientX-r.left+'px');g.style.setProperty('--gy',e.clientY-r.top+'px')}},{passive:true});
try{sessionStorage.setItem('ni','1')}catch(e){}
setTimeout(()=>{$('#intro')&&$('#intro').remove();document.documentElement.classList.remove('pi')},2900);
/* marca em 3D no hero */
const mk=$('#mark'),mi=document.createElement('div');mi.className='in';
for(let i=0;i<14;i++){const l=document.createElement('i');l.style.transform=`translateZ(${-i*5}px)`;if(i)l.style.filter='brightness(.3)';mi.append(l)}mk.append(mi);
let px=0,py=0;$('#inicio').addEventListener('pointermove',e=>{px=e.clientX/innerWidth-.5;py=e.clientY/innerHeight-.5},{passive:true});
function spin(t){if(cur==='home'&&heroOn)mi.style.transform=`rotateY(${Math.sin(t/1800)*22+px*40}deg) rotateX(${-py*26}deg)`;requestAnimationFrame(spin)}
if(!RM)requestAnimationFrame(spin);
route();
/* tema, progresso de rolagem, cursor e botões magnéticos */
const EMAIL='nairboinc@gmail.com';
$('#tg').onclick=()=>{const r=document.documentElement,n=r.dataset.theme==='dark'?'light':'dark';r.dataset.theme=n;try{localStorage.setItem('nb.theme',n)}catch(e){}};
addEventListener('scroll',()=>{const d=document.documentElement;d.style.setProperty('--sp',Math.min(1,scrollY/Math.max(1,d.scrollHeight-innerHeight)))},{passive:true});
if(matchMedia('(hover:hover) and (pointer:fine)').matches&&!RM){const c=$('#cu');let x=0,y=0,tx=0,ty=0;
addEventListener('pointermove',e=>{tx=e.clientX;ty=e.clientY;document.body.classList.add('cx');c.style.opacity=1;c.classList.toggle('big',!!e.target.closest('a,button,input,select,textarea'))},{passive:true});
(function l(){x+=(tx-x)*.2;y+=(ty-y)*.2;c.style.transform=`translate(${x}px,${y}px)`;requestAnimationFrame(l)})();
$$('.btn').forEach(b=>{b.addEventListener('pointermove',e=>{const r=b.getBoundingClientRect();b.style.transform=`translate(${(e.clientX-r.left-r.width/2)*.2}px,${(e.clientY-r.top-r.height/2)*.3}px)`});b.addEventListener('pointerleave',()=>b.style.transform='')})}
try{if(!localStorage.getItem('ck'))setTimeout(()=>$('#ckb').hidden=false,3400)}catch(e){}
$('#ckok').onclick=()=>{$('#ckb').hidden=true;try{localStorage.setItem('ck','1')}catch(e){}};
const b2=$('#b2');for(let i=0;i<24;i++){const t=i/23,c=document.createElement('div');c.style.cssText=`--h:${16+84*Math.pow(t,1.35)}%;--i:${i};--c:hsl(${44-28*t} 100% ${60-8*t}%)`;b2.append(c)}
new IntersectionObserver(e=>{if(e[0].isIntersecting)b2.classList.add('in')},{threshold:.4}).observe(b2);
$('#csend').onclick=()=>{const n=$('#cn').value.trim(),e=$('#ce').value.trim(),m=$('#cm').value.trim(),s=$('#cs').value,st2=$('#cst');
if(!n||!/\S+@\S+\.\S+/.test(e)||!m){st2.textContent='Preencha o nome, um e-mail válido e a mensagem.';return}
const body=`Nome: ${n}\nE-mail: ${e}\nAssunto: ${s}\n\n${m}`;
location.href=`mailto:${EMAIL}?subject=${encodeURIComponent('Contato pelo site: '+s)}&body=${encodeURIComponent(body)}`;st2.textContent='Abrindo o seu app de e-mail.'};
