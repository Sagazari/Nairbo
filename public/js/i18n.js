/* Tradução da interface. Mensagens e conteúdo da conversa com a IA nunca são alterados. */
(function () {
  const dictionaries = {
    en: {
      'Nairbo IA':'Nairbo AI','Criar imagem':'Create image','Início':'Home','Lançamentos':'Transactions','Carteiras':'Wallets','Orçamentos':'Budgets','Metas':'Goals','Contas a pagar':'Bills','Relatórios':'Reports','Tarefas':'Tasks','Notas':'Notes','Hábitos':'Habits','Compras':'Shopping','Foco':'Focus','Ferramentas':'Tools','Salas':'Rooms','Suporte':'Support','Planos':'Plans','Configurações':'Settings','Finanças':'Finance','Rotina':'Routine','Equipe':'Team','Comercial':'Sales','Automação':'Automation','Administração':'Administration','Chaves API':'APIKeys','Criar':'Create','Nova sala':'New room','Conversa com a IA':'Chat with AI','Lançamento':'Transaction','Conta a pagar':'Bill','Chamado de suporte':'Support ticket','Suas salas':'Your rooms','Áreas':'Sections','Ver perfil':'View profile','Buscar na Nairbo':'Search Nairbo','Todos os apps':'All apps','Avisos':'Notifications','Menu da conta':'Account menu','Foto e perfil':'Photo and profile','Ocultar valores':'Hide amounts','Mostrar valores':'Show amounts','Sair':'Sign out','Busca rápida':'Quick search','Ir para uma tela, ferramenta ou ação':'Go to a page, tool, or action','Nada encontrado.':'Nothing found.','Algo deu errado':'Something went wrong','Não consegui abrir esta tela. Tente de novo.':'Could not open this page. Try again.','Salvo':'Saved','Salvando':'Saving','Sem conexão. Vai salvar quando voltar.':'Offline. Changes will sync when you reconnect.','Erro ao salvar':'Save error',
      'Perfil':'Profile','Convites':'Invitations','Aparência':'Appearance','Segurança':'Security','Dados':'Data','Como você aparece no app.':'How you appear in the app.','Trocar foto':'Change photo','Enviar foto':'Upload photo','Remover':'Remove','Salvar nome':'Save name','Nome':'Name','Aparecer na busca quando alguém procurar meu nome para convidar':'Allow people to find me by name when inviting','Salas para as quais você foi chamado.':'Rooms you have been invited to.','E-mail':'Email','Confirmado':'Verified','Não confirmado':'Not verified','Não informado':'Not provided','Nenhum e-mail':'No email','Tema':'Theme','Automático':'System','Claro':'Light','Escuro':'Dark','Idioma e voz':'Language and voice','Idioma':'Language','Variante regional do português brasileiro':'Brazilian Portuguese regional accent','Senha':'Password','Senha atual':'Current password','Nova senha':'New password','Alterar senha':'Change password','Sessões':'Sessions','Sair de todos os aparelhos':'Sign out of all devices','Organização e IA':'Organization and AI','Abrir setup':'Open setup','Seus dados':'Your data','Baixar backup (JSON)':'Download backup (JSON)','Importar backup':'Import backup','Excluir conta':'Delete account','Excluir minha conta':'Delete my account','Idioma salvo.':'Language saved.',
      'Conecte lojas, aplicativos e sistemas externos à sua conta Nairbo.':'Connect stores, apps, and external systems to your Nairbo account.','Sua chave dá acesso para criar lançamentos financeiros na sua conta. Nunca compartilhe a chave no navegador ou em repositórios públicos.':'Your key can create financial transactions in your account. Never expose it in browser code or public repositories.','Ex.: Minha loja virtual':'e.g. My online store','Criar chave API':'Create API key','Criar uma nova chave':'Create a new key','Escolha um nome para identificar onde ela será utilizada.':'Choose a name to identify where it will be used.','Nome da chave':'Key name','Comece a integrar':'Start integrating','Quando uma compra for confirmada no seu sistema, envie um lançamento para a Nairbo.':'When a purchase is confirmed in your system, send a transaction to Nairbo.','Endpoint para registrar uma entrada ou saída:':'Endpoint to register an income or expense:','Exemplo de corpo JSON:':'Example JSON body:','amount é informado em reais. external_id evita registrar a mesma venda duas vezes. Se wallet_id não for informado, a primeira carteira ativa será utilizada.':'amount is in BRL. external_id prevents duplicate sales. If wallet_id is omitted, the first active wallet is used.','A integração deve ser feita no servidor da loja, depois de confirmar o pagamento. Não coloque sua chave API em JavaScript público.':'Integrate on your store server after confirming payment. Never put your API key in public JavaScript.','Suas chaves':'Your keys','As chaves são exibidas parcialmente. O segredo completo só aparece no momento da criação.':'Keys are partially hidden. The full secret is shown only when created.','Você ainda não criou nenhuma chave API.':'You have not created any API keys yet.','Ativa':'Active','Revogada':'Revoked','Último uso: ':'Last used: ','Criada em ':'Created: ','Nunca utilizada':'Never used','Sua chave API foi criada':'Your API key was created','Copie e guarde agora. Por segurança, a chave completa não será mostrada novamente.':'Copy and save it now. For security, the full key will not be shown again.','Copiar chave':'Copy key','Chave API revogada.':'API key revoked.','Revogar':'Revoke','Pensando':'Thinking','Analisando':'Analyzing','Raciocínio profundo':'Deep reasoning','Raciocínio rápido':'Quick reasoning','Pesquisando':'Researching','Pesquisando na web':'Researching the web','Criando':'Creating','Gerando':'Generating','Escrevendo':'Writing','Conectando':'Connecting'
    },
    es: {'Início':'Inicio','Lançamentos':'Movimientos','Carteiras':'Carteras','Orçamentos':'Presupuestos','Metas':'Metas','Contas a pagar':'Cuentas por pagar','Relatórios':'Informes','Tarefas':'Tareas','Notas':'Notas','Hábitos':'Hábitos','Compras':'Compras','Foco':'Enfoque','Ferramentas':'Herramientas','Salas':'Salas','Suporte':'Soporte','Planos':'Planes','Configurações':'Configuración','Finanças':'Finanzas','Rotina':'Rutina','Equipe':'Equipo','Comercial':'Comercial','Automação':'Automatización','Chaves API':'APIKeys','Criar':'Crear','Nova sala':'Nueva sala','Suas salas':'Tus salas','Áreas':'Áreas','Perfil':'Perfil','Convites':'Invitaciones','Aparência':'Apariencia','Segurança':'Seguridad','Dados':'Datos','Idioma':'Idioma','Idioma e voz':'Idioma y voz','Tema':'Tema','Automático':'Automático','Claro':'Claro','Escuro':'Oscuro','Senha':'Contraseña','Sessões':'Sesiones','Seus dados':'Tus datos','Excluir conta':'Eliminar cuenta','Criar chave API':'Crear clave API','Suas chaves':'Tus claves','Ativa':'Activa','Revogada':'Revocada'},
    fr: {'Início':'Accueil','Lançamentos':'Transactions','Carteiras':'Portefeuilles','Orçamentos':'Budgets','Metas':'Objectifs','Contas a pagar':'Factures','Relatórios':'Rapports','Tarefas':'Tâches','Notas':'Notes','Hábitos':'Habitudes','Compras':'Achats','Foco':'Concentration','Ferramentas':'Outils','Salas':'Salons','Suporte':'Assistance','Planos':'Offres','Configurações':'Paramètres','Finanças':'Finances','Rotina':'Routine','Equipe':'Équipe','Comercial':'Commercial','Automação':'Automatisation','Chaves API':'APIKeys','Criar':'Créer','Nova sala':'Nouveau salon','Suas salas':'Vos salons','Áreas':'Sections','Perfil':'Profil','Convites':'Invitations','Aparência':'Apparence','Segurança':'Sécurité','Dados':'Données','Idioma':'Langue','Idioma e voz':'Langue et voix','Tema':'Thème','Automático':'Automatique','Claro':'Clair','Escuro':'Sombre','Senha':'Mot de passe','Sessões':'Sessions','Seus dados':'Vos données','Excluir conta':'Supprimer le compte','Criar chave API':'Créer une clé API','Suas chaves':'Vos clés','Ativa':'Active','Revogada':'Révoquée'},
    de: {'Início':'Startseite','Lançamentos':'Buchungen','Carteiras':'Konten','Orçamentos':'Budgets','Metas':'Ziele','Contas a pagar':'Rechnungen','Relatórios':'Berichte','Tarefas':'Aufgaben','Notas':'Notizen','Hábitos':'Gewohnheiten','Compras':'Einkäufe','Foco':'Fokus','Ferramentas':'Werkzeuge','Salas':'Räume','Suporte':'Support','Planos':'Pläne','Configurações':'Einstellungen','Finanças':'Finanzen','Rotina':'Routine','Equipe':'Team','Comercial':'Vertrieb','Automação':'Automatisierung','Chaves API':'APIKeys','Criar':'Erstellen','Nova sala':'Neuer Raum','Suas salas':'Deine Räume','Áreas':'Bereiche','Perfil':'Profil','Convites':'Einladungen','Aparência':'Darstellung','Segurança':'Sicherheit','Dados':'Daten','Idioma':'Sprache','Idioma e voz':'Sprache und Stimme','Tema':'Design','Automático':'Automatisch','Claro':'Hell','Escuro':'Dunkel','Senha':'Passwort','Sessões':'Sitzungen','Seus dados':'Deine Daten','Excluir conta':'Konto löschen','Criar chave API':'API-Schlüssel erstellen','Suas chaves':'Deine Schlüssel','Ativa':'Aktiv','Revogada':'Widerrufen'}
  };
  let language='pt-BR';
  const reverse = new Map();
  for (const dict of Object.values(dictionaries)) for (const [a,b] of Object.entries(dict)) reverse.set(b,a);
  const skip = (node) => {
    const el = node.nodeType === 1 ? node : node.parentElement;
    return !el || el.closest('.msg, .md, .thinking, .steps, .error-log, script, style, code, pre, textarea, input, select, [contenteditable="true"]');
  };
  function t(value) {
    const raw=String(value??'');
    if(language==='pt-BR') return reverse.get(raw) || raw;
    const dict=dictionaries[language] || dictionaries.en;
    return dict[raw] || raw;
  }
  const original = new WeakMap();
  function translateText(node) {
    if(skip(node)) return;
    const current=node.nodeValue;
    const base=reverse.get(current) || original.get(node) || current;
    original.set(node,base);
    const translated=t(base);
    if(current!==translated) node.nodeValue=translated;
  }
  function translateElement(el) {
    if(!el || el.nodeType!==1 || skip(el)) return;
    const walker=document.createTreeWalker(el,NodeFilter.SHOW_TEXT);
    const nodes=[]; while(walker.nextNode()) nodes.push(walker.currentNode);
    nodes.forEach(translateText);
    for(const attr of ['placeholder','title','aria-label']) {
      if(el.hasAttribute(attr)) { const val=el.getAttribute(attr); const base=reverse.get(val)||val; const translated=t(base); if(val!==translated) el.setAttribute(attr,translated); }
    }
  }
  const api={
    t,
    setLanguage(value) {
      language=String(value||'pt-BR');
      document.documentElement.lang=language;
      document.documentElement.dir=['ar','he','fa','ur'].includes(language.split('-')[0])?'rtl':'ltr';
      translateElement(document.body);
    },
    toEnglishStatus(value) {
      let s=String(value||'').trim().replace(/[.…]+$/,'');
      const pairs=[[/^pensando/i,'Thinking'],[/raciocínio profundo/i,'Deep reasoning'],[/raciocínio rápido/i,'Quick reasoning'],[/analisando/i,'Analyzing'],[/pesquisando/i,'Researching'],[/criando/i,'Creating'],[/gerando/i,'Generating'],[/escrevendo/i,'Writing'],[/conectando/i,'Connecting'],[/reconectando/i,'Reconnecting'],[/preparando/i,'Preparing'],[/planejando/i,'Planning'],[/executando/i,'Running'],[/finalizando/i,'Finishing']];
      for(const [re,label] of pairs) if(re.test(s)) return label;
      return s;
    }
  };
  window.I18n=api;
  const observer=new MutationObserver((records)=>{
    for(const record of records) {
      if(record.type==='characterData') translateText(record.target);
      for(const node of record.addedNodes||[]) {
        if(node.nodeType===3) translateText(node);
        else if(node.nodeType===1) translateElement(node);
      }
    }
  });
  observer.observe(document.documentElement,{subtree:true,childList:true,characterData:true});
})();