/* Nairbo Calls — chamadas LiveKit com controles reais de áudio, câmera e tela. */
(function () {
  'use strict';
  const h = (tag, attrs = {}, ...children) => {
    const el = document.createElement(tag);
    Object.entries(attrs).forEach(([k,v]) => {
      if (k === 'class') el.className = v;
      else if (k === 'text') el.textContent = v;
      else if (k.startsWith('on')) el.addEventListener(k.slice(2).toLowerCase(), v);
      else if (v !== null && v !== undefined) el.setAttribute(k, String(v));
    });
    children.flat().filter(Boolean).forEach(c => el.append(c.nodeType ? c : document.createTextNode(String(c))));
    return el;
  };
  const svg = (name) => {
    const paths = {
      mic:'M12 2a3 3 0 0 0-3 3v6a3 3 0 0 0 6 0V5a3 3 0 0 0-3-3ZM5 10v1a7 7 0 0 0 14 0v-1M12 18v4m-4 0h8',
      muted:'M2 2l20 20M9 9v2a3 3 0 0 0 5.1 2.1M15 9V5a3 3 0 0 0-5.8-1M5 10v1a7 7 0 0 0 12 5M12 18v4m-4 0h8',
      volume:'M11 5 6 9H3v6h3l5 4V5ZM15.5 8.5a5 5 0 0 1 0 7m3-10a9 9 0 0 1 0 13',
      screen:'M3 4h18v13H3zM8 21h8m-4-4v4',
      video:'M3 6h13v12H3zM16 10l5-3v10l-5-3',
      phone:'M22 16.9v3a2 2 0 0 1-2.2 2 19.8 19.8 0 0 1-8.6-3.1 19.4 19.4 0 0 1-6-6A19.8 19.8 0 0 1 2.1 4.2 2 2 0 0 1 4.1 2h3a2 2 0 0 1 2 1.7l.5 3a2 2 0 0 1-.6 1.7L7.7 9.7a16 16 0 0 0 6 6l1.3-1.3a2 2 0 0 1 1.7-.6l3 .5a2 2 0 0 1 1.3 2.6',
      close:'M18 6 6 18M6 6l12 12'
    };
    const ns='http://www.w3.org/2000/svg', s=document.createElementNS(ns,'svg');
    s.setAttribute('viewBox','0 0 24 24'); s.setAttribute('aria-hidden','true'); s.classList.add('nb-call-icon');
    const p=document.createElementNS(ns,'path'); p.setAttribute('d',paths[name]||paths.close); p.setAttribute('fill','none'); p.setAttribute('stroke','currentColor'); p.setAttribute('stroke-width','1.8'); p.setAttribute('stroke-linecap','round'); p.setAttribute('stroke-linejoin','round'); s.append(p); return s;
  };
  let room = null, lkRoom = null, localStream = null, screenOn = false, cameraOn = false, muted = false, speakerOn = true, modal = null, participantsEl = null, statusEl = null, audioEl = null;
  const notify = (message, error=false) => window.UI?.toast?.(message,{error});
  const escapeText = (s) => String(s || '').replace(/[&<>"]/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
  async function apiToken(roomId) {
    const r = await fetch('/api/calls/token',{method:'POST',headers:{'Content-Type':'application/json'},credentials:'same-origin',body:JSON.stringify({roomId})});
    const data = await r.json().catch(()=>({}));
    if(!r.ok) throw new Error(data.error || 'Não foi possível preparar a chamada.');
    return data;
  }
  function button(iconName,label,handler,kind='') {
    const b=h('button',{type:'button',class:'nb-call-control '+kind,'aria-label':label,title:label,onclick:handler});
    b.append(svg(iconName),h('span',{text:label})); return b;
  }
  function participantCard(p) {
    const meta=(()=>{try{return JSON.parse(p.metadata||'{}')}catch{return {}}})();
    const name=meta.name || p.name || p.identity || 'Participante';
    const initial=name.trim().slice(0,1).toUpperCase() || '?';
    const card=h('div',{class:'nb-call-person','data-identity':p.identity});
    const avatar=h('div',{class:'nb-call-avatar',text:initial});
    const label=h('div',{class:'nb-call-person-name',text:name});
    if(meta.verified) label.append(h('span',{class:'nb-call-verify',title:'Verify Nairbo','aria-label':'Verificado'},'✓'));
    card.append(avatar,label,h('small',{class:'nb-call-speaking',text:p.isSpeaking?'Falando':'Conectado'}));
    return card;
  }
  function renderParticipants() {
    if(!participantsEl || !lkRoom) return;
    const all=[lkRoom.localParticipant,...Array.from(lkRoom.remoteParticipants.values())];
    participantsEl.replaceChildren(...all.map(participantCard));
  }
  function setStatus(text){ if(statusEl) statusEl.textContent=text; }
  async function setSpeaker() {
    if (!audioEl || typeof audioEl.setSinkId !== 'function') {
      notify('Neste aparelho, a saída de áudio é controlada pelo sistema. Use o seletor de áudio do Android para escolher o viva-voz.');
      return;
    }
    try {
      if (typeof navigator.mediaDevices?.selectAudioOutput === 'function') {
        const device = await navigator.mediaDevices.selectAudioOutput();
        await audioEl.setSinkId(device.deviceId);
        speakerOn = true;
      } else {
        await audioEl.setSinkId('');
        speakerOn = true;
        notify('Saída de áudio padrão selecionada. O navegador controla se o som sai pelo alto-falante.');
      }
      const b=modal?.querySelector('[data-control="speaker"]'); if(b) b.classList.toggle('active',speakerOn);
    } catch (e) {
      if (e.name !== 'NotAllowedError' && e.name !== 'AbortError') notify('Não foi possível alterar a saída de áudio.',true);
    }
  }
  async function toggleMute() {
    if(!lkRoom) return;
    muted=!muted; await lkRoom.localParticipant.setMicrophoneEnabled(!muted);
    const b=modal.querySelector('[data-control="mute"]'); b?.classList.toggle('active',muted);
    b?.replaceChildren(svg(muted?'muted':'mic'),h('span',{text:muted?'Ativar microfone':'Mutar'}));
  }
  async function toggleCamera() {
    if(!lkRoom) return;
    cameraOn=!cameraOn;
    try { await lkRoom.localParticipant.setCameraEnabled(cameraOn); }
    catch(e){cameraOn=false;notify(e.message||'Não foi possível ativar a câmera.',true);}
    const b=modal.querySelector('[data-control="camera"]'); b?.classList.toggle('active',cameraOn);
  }
  async function toggleScreen() {
    if(!lkRoom) return;
    try {
      screenOn=!screenOn;
      await lkRoom.localParticipant.setScreenShareEnabled(screenOn);
      const b=modal.querySelector('[data-control="screen"]'); b?.classList.toggle('active',screenOn);
      setStatus(screenOn?'Você está compartilhando sua tela.':'Compartilhamento encerrado.');
    } catch(e){screenOn=false;notify(e.message||'Compartilhamento de tela indisponível neste aparelho/navegador.',true);}
  }
  async function leave() {
    if(lkRoom){ try{await lkRoom.localParticipant.setScreenShareEnabled(false);}catch{} try{await lkRoom.disconnect();}catch{} }
    lkRoom=null; screenOn=false; cameraOn=false; muted=false;
    modal?.remove(); modal=null; room=null;
  }
  function openShell(roomName) {
    modal=h('section',{class:'nb-call-overlay','aria-label':'Nairbo Calls'});
    const panel=h('div',{class:'nb-call-panel'});
    const top=h('header',{class:'nb-call-top'},h('div',{},h('b',{text:'Nairbo Calls'}),h('span',{text:roomName})),h('button',{class:'nb-call-close',type:'button','aria-label':'Fechar chamada',onclick:leave},svg('close')));
    statusEl=h('p',{class:'nb-call-status',text:'Conectando à chamada…'});
    participantsEl=h('div',{class:'nb-call-participants'});
    const controls=h('footer',{class:'nb-call-controls'});
    const mute=button('mic','Mutar',toggleMute); mute.dataset.control='mute';
    const speaker=button('volume','Viva-voz',setSpeaker); speaker.dataset.control='speaker'; speaker.classList.add('active');
    const camera=button('video','Câmera',toggleCamera); camera.dataset.control='camera';
    const screen=button('screen','Compartilhar tela',toggleScreen); screen.dataset.control='screen';
    const hang=button('phone','Sair',leave,'danger');
    controls.append(mute,speaker,camera,screen,hang);
    panel.append(top,statusEl,participantsEl,controls);
    modal.append(panel); document.body.append(modal);
    modal.addEventListener('click',e=>{if(e.target===modal) leave();});
  }
  async function open(roomId, roomName) {
    if(lkRoom) { notify('Você já está em uma chamada.'); return; }
    if(!window.LivekitClient) { notify('O módulo de chamadas não carregou. Atualize a página.',true); return; }
    openShell(roomName||'Sala');
    try {
      const token=await apiToken(roomId);
      const {Room,RoomEvent,Track}=window.LivekitClient;
      lkRoom=new Room({adaptiveStream:true,dynacast:true});
      lkRoom.on(RoomEvent.ParticipantConnected,renderParticipants);
      lkRoom.on(RoomEvent.ParticipantDisconnected,renderParticipants);
      lkRoom.on(RoomEvent.ActiveSpeakersChanged,renderParticipants);
      lkRoom.on(RoomEvent.TrackSubscribed,(track,publication,participant)=>{
        const el=track.attach(); el.autoplay=true; el.playsInline=true;
        if(track.kind==='audio'){el.style.display='none';modal.append(el);audioEl=el;}
        else {el.className='nb-call-video';participantsEl.append(el);}
      });
      lkRoom.on(RoomEvent.TrackUnsubscribed,(track)=>track.detach().forEach(el=>el.remove()));
      lkRoom.on(RoomEvent.Disconnected,()=>{setStatus('Chamada desconectada.');});
      await lkRoom.connect(token.url,token.token);
      await lkRoom.localParticipant.setMicrophoneEnabled(true);
      setStatus('Conectado · '+(lkRoom.remoteParticipants.size+1)+' participante(s)');
      renderParticipants();
    } catch(e) {
      setStatus('Não foi possível entrar na chamada.');
      notify(e.message||'Falha ao conectar à chamada.',true);
      await leave();
    }
  }
  window.NairboCalls={open,leave};
})();