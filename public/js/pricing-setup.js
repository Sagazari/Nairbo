(function(){
  const status=document.getElementById('checkout-help');
  document.querySelectorAll('[data-plan]').forEach((button)=>{
    button.addEventListener('click',async()=>{
      const plan=button.dataset.plan;
      const original=button.innerHTML;
      button.disabled=true;button.textContent='Preparando checkout…';
      status.textContent='Conferindo o link seguro de contratação…';
      try{
        const response=await fetch('/api/kiwify/checkout?plan='+encodeURIComponent(plan),{headers:{accept:'application/json'},cache:'no-store'});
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