(function(){
  const status=document.getElementById('checkout-help');
  document.querySelectorAll('[data-plan]').forEach((button)=>{
    button.addEventListener('click',async()=>{
      const plan=button.dataset.plan;
      const original=button.innerHTML;
      button.disabled=true;button.textContent='Verificando sua conta…';
      try{
        const meResponse=await fetch('/api/me',{headers:{accept:'application/json'},credentials:'same-origin',cache:'no-store'});
        if(!meResponse.ok){
          status.textContent='Entre na Nairbo primeiro. Depois, abra Planos novamente para concluir a contratação.';
          button.disabled=false;button.innerHTML=original;
          return;
        }
        const me=await meResponse.json().catch(()=>({}));
        if(!me.user||!me.user.email||!me.user.emailVerified){
          status.textContent='Antes de comprar, entre em Configurações na Nairbo e cadastre e confirme seu e-mail. Use esse mesmo endereço no checkout da Kiwify.';
          button.disabled=false;button.innerHTML=original;
          return;
        }
        button.textContent='Preparando checkout…';
        status.textContent='Conferindo o link seguro de contratação…';
        const response=await fetch('/api/kiwify/checkout?plan='+encodeURIComponent(plan),{headers:{accept:'application/json'},credentials:'same-origin',cache:'no-store'});
        const result=await response.json().catch(()=>({}));
        if(!response.ok||!result.url)throw new Error(result.error||'O checkout deste plano ainda não foi configurado.');
        const target=new URL(result.url);
        if(target.protocol!=='https:'||!['pay.kiwify.com.br','kiwify.app'].includes(target.hostname))throw new Error('O endereço de checkout não passou na validação de segurança.');
        window.location.assign(target.href);
      }catch(error){
        status.textContent=error.message||'Não foi possível abrir o checkout. Tente novamente.';
        button.disabled=false;button.innerHTML=original;
      }
    });
  });
})();