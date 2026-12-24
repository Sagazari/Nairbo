/* Growth toolkit: local-first helpers; integrations open the official service and never fake a connection. */
(function(){
 const {h,icon,toast}=UI, P=window.Pages=(window.Pages||{});
 const field=(label,el)=>UI.field(label,el);
 P.growth=()=>{
  const root=h('div',{class:'page growth-page'});
  root.append(UI.pageHeader('Marketing e presença','Ferramentas práticas para preparar seu site, melhorar sua presença digital e planejar conteúdo.'));
  const name=h('input',{class:'input',placeholder:'Nome da empresa',value:'Nairbo'});
  const url=h('input',{class:'input',placeholder:'https://seusite.com.br',type:'url'});
  const desc=h('textarea',{class:'input',rows:3,placeholder:'O que sua empresa oferece? público, produtos e diferenciais.'});
  const site=h('section',{class:'panel'},h('div',{class:'panel-head'},h('h2',{text:'Presença preparada para IA'}),h('span',{class:'tag',text:'llms.txt'})),field('Empresa',name),field('Site',url),field('Descrição e serviços',desc));
  const output=h('textarea',{class:'input',rows:12,readonly:true});
  const generate=h('button',{class:'btn btn-primary',type:'button',text:'Gerar llms.txt',onclick:()=>{
   const u=url.value.trim().replace(/\/$/,'');if(!name.value.trim()||!u||!/^https?:\/\//i.test(u)){toast('Informe o nome e uma URL válida.',{error:true});return;}
   output.value='# '+name.value.trim()+'\n\n> '+desc.value.trim()+'\n\n## Site\n- Página inicial: '+u+'\n- Sobre: '+u+'/sobre\n- Produtos e serviços: '+u+'/servicos\n- Contato: '+u+'/contato\n- Documentação: '+u+'/docs\n\n## Orientações\n- Use as páginas oficiais como fonte primária.\n- Diferencie fatos publicados de estimativas.\n- Não invente preços, avaliações ou funcionalidades.\n';
  }});
  const copy=h('button',{class:'btn',type:'button',text:'Copiar texto',onclick:()=>{if(!output.value)return toast('Gere o arquivo primeiro.',{error:true});navigator.clipboard?.writeText(output.value).then(()=>toast('Texto copiado.')).catch(()=>{output.select();document.execCommand('copy');toast('Texto copiado.');});}});
  const download=h('button',{class:'btn',type:'button',text:'Baixar .txt',onclick:()=>{if(!output.value)return toast('Gere o arquivo primeiro.',{error:true});const a=document.createElement('a'),b=new Blob([output.value],{type:'text/plain;charset=utf-8'});a.href=URL.createObjectURL(b);a.download='llms.txt';a.click();URL.revokeObjectURL(a.href);}});
  const file=h('section',{class:'panel'},h('h2',{text:'Arquivo llms.txt'}),h('p',{class:'muted',text:'Crie um resumo estruturado do seu negócio para facilitar a descoberta e a leitura por ferramentas de IA. Revise os caminhos antes de publicar.'}),h('div',{class:'page-actions'},generate,copy,download),output);
  const checks=[['Título e descrição únicos em cada página','SEO'],['Páginas Sobre, Contato e serviços atualizadas','Conteúdo'],['HTTPS ativo e sem conteúdo misto','Segurança'],['Layout utilizável em celular','Experiência'],['Imagens com texto alternativo','Acessibilidade'],['Política de privacidade e cookies claras','Confiança'],['Dados estruturados coerentes com o conteúdo','SEO'],['Sitemap.xml e robots.txt acessíveis','Indexação']];
  const score=h('strong',{text:'0 de 8 itens revisados'}),list=h('div',{class:'growth-checks'});
  const update=()=>{const n=list.querySelectorAll('input:checked').length;score.textContent=n+' de 8 itens revisados';};
  list.append(...checks.map(([label,tag])=>{const input=h('input',{type:'checkbox'});input.addEventListener('change',update);return h('label',{class:'check'},input,h('span',{},h('b',{text:label}),h('small',{class:'muted',text:tag})));}));
  const audit=h('section',{class:'panel'},h('div',{class:'panel-head'},h('h2',{text:'Checklist de qualidade do site'}),score),h('p',{class:'muted',text:'Revisão manual guiada. Para medições técnicas, abra os verificadores oficiais.'}),list,h('div',{class:'page-actions'},h('a',{class:'btn',href:'https://pagespeed.web.dev/',target:'_blank',rel:'noopener',text:'PageSpeed Insights ↗'}),h('a',{class:'btn',href:'https://search.google.com/search-console',target:'_blank',rel:'noopener',text:'Search Console ↗'}),h('a',{class:'btn',href:'https://search.google.com/test/rich-results',target:'_blank',rel:'noopener',text:'Rich Results ↗'})));
  const prompt=h('textarea',{class:'input',rows:6,placeholder:'Descreva produto, público e objetivo da campanha.'});
  const channel=h('select',{class:'select'},[['reels','Reels / TikTok'],['youtube','YouTube'],['linkedin','LinkedIn'],['blog','Artigo de blog'],['ads','Anúncio']].map(([v,t])=>h('option',{value:v,text:t})));
  const result=h('textarea',{class:'input',rows:8,readonly:true});
  const content=h('section',{class:'panel'},h('h2',{text:'Briefing de conteúdo com IA'}),field('Canal',channel),field('Produto, público e objetivo',prompt),h('button',{class:'btn btn-primary',type:'button',text:'Montar briefing',onclick:()=>{if(!prompt.value.trim())return toast('Descreva o que deseja divulgar.',{error:true});result.value='Crie uma peça para '+channel.options[channel.selectedIndex].text+'.\n\nContexto: '+prompt.value.trim()+'\n\nEntregue: 3 ganchos iniciais, roteiro com abertura-desenvolvimento-CTA, legenda, título, descrição acessível e 5 variações. Tom claro, específico e sem promessas não comprovadas. Sugira cenas e elementos visuais. Evite clichês e hashtags genéricas.';}}),result,h('button',{class:'btn',type:'button',text:'Copiar briefing',onclick:()=>navigator.clipboard?.writeText(result.value).then(()=>toast('Briefing copiado.'))}));
  root.append(site,file,audit,content);root.dataset.title='Marketing e presença';return root;
 };
})();
