'use strict';
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const { ensureDir, readJsonFile, writeJsonAtomic, newId } = require('./util');

const SCOPES = [
  'rooms.read', 'messages.read', 'messages.send', 'commands.use',
  'members.read', 'members.invite', 'messages.manage', 'rooms.manage',
  'dm.receive', 'dm.send', 'finance.read', 'business.read'
];
const clean = (v, max) => String(v == null ? '' : v).trim().slice(0, max);
const hash = (v) => crypto.createHash('sha256').update(String(v)).digest('hex');
const safeUrl = (v) => {
  const s = clean(v, 500);
  if (!s) return '';
  try { const u = new URL(s); return ['https:', 'http:'].includes(u.protocol) ? u.toString() : ''; } catch { return ''; }
};

function safeImage(v) {
  const value = clean(v, 2_000_000);
  if (!value) return '';
  if (/^https?:\/\//i.test(value)) return safeUrl(value);
  const match = /^data:(image\/(?:png|jpeg|webp));base64,([A-Za-z0-9+/]+={0,2})$/.exec(value);
  if (!match) return null;
  const data = Buffer.from(match[2], 'base64');
  if (!data.length || data.length > 1024 * 1024) return null;
  const valid = match[1] === 'image/png' ? data.subarray(0,8).equals(Buffer.from([137,80,78,71,13,10,26,10]))
    : match[1] === 'image/jpeg' ? data[0] === 0xff && data[1] === 0xd8 && data[data.length-2] === 0xff && data[data.length-1] === 0xd9
    : data.length >= 12 && data.toString('ascii',0,4) === 'RIFF' && data.toString('ascii',8,12) === 'WEBP';
  return valid ? value : null;
}

function createBotsStore(dataDir, { isSuperAdmin = () => false, users = null } = {}) {
  const dir = path.join(dataDir, 'bots'); ensureDir(dir);
  const file = path.join(dir, 'registry.json');
  const state = readJsonFile(file, null) || { bots: {}, reviews: [], dms: [] };
  if (!state.bots) state.bots = {};
  if (!Array.isArray(state.reviews)) state.reviews = [];
  if (!Array.isArray(state.verificationRequests)) state.verificationRequests = [];
  if (!Array.isArray(state.dms)) state.dms = [];
  const save = () => writeJsonAtomic(file, state);
  const owns = (user, bot) => Boolean(user && bot && (bot.ownerId === user.id || isSuperAdmin(user)));
  const publicBot = (b) => ({
    id:b.id, name:b.name, username:b.username, bio:b.bio,
    avatar:b.avatar, banner:b.banner || '', verified:Boolean(b.verified), business:Boolean(b.business), settings:b.settings || {allowInvites:false,allowDm:true,showStatus:true,allowRoomAdd:true},
    commands:b.commands.map(({ name, description, responseType, enabled }) => ({ name, description, responseType, enabled })),
    requestedScopes:b.requestedScopes, grantedScopes:b.grantedScopes, rooms:b.rooms || [],
    runtimeUrl:b.runtimeUrl, online:Boolean(b.settings?.showStatus!==false && b.lastSeenAt && Date.now()-b.lastSeenAt < 90_000),
    lastSeenAt:b.settings?.showStatus===false?null:(b.lastSeenAt || null), createdAt:b.createdAt, updatedAt:b.updatedAt
  });
  function create(user, body) {
    if(body.business && !isSuperAdmin(user)) return { status:403, error:'Somente o Super Admin pode criar bots Business Empresariais.' };
    const name = clean(body.name, 48), username = clean(body.username || name.toLowerCase().replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,''), 32).toLowerCase();
    if (name.length < 2 || !/^[a-z0-9][a-z0-9-]{1,30}$/.test(username)) return { status:400, error:'Informe um nome e um identificador válido (letras, números e hífen).' };
    if (Object.values(state.bots).some(b => b.username === username)) return { status:409, error:'Esse identificador já está em uso.' };
    const token = 'nib_' + crypto.randomBytes(32).toString('base64url');
    const secret = crypto.randomBytes(32).toString('base64url');
    const now = Date.now(), id = newId(8);
    const avatar = safeImage(body.avatar), banner = safeImage(body.banner);
    if (body.avatar && avatar === null) return { status:400, error:'Envie uma foto PNG, JPG ou WEBP de até 1 MB.' };
    if (body.banner && banner === null) return { status:400, error:'Envie um banner PNG, JPG ou WEBP de até 1 MB.' };
    const bot = {
      id, ownerId:user.id, name, username, bio:clean(body.bio,280), avatar:avatar || '', banner:banner || '',
      verified:false, business:Boolean(body.business && isSuperAdmin(user)), settings:{allowInvites:false,allowDm:true,showStatus:true,allowRoomAdd:true},
      commands:[], requestedScopes:[], grantedScopes:['commands.use'], rooms:[], roomScopes:{}, roomOwners:{}, runtimeUrl:safeUrl(body.runtimeUrl),
      tokenHash:hash(token), signingSecret:secret, lastSeenAt:0, createdAt:now, updatedAt:now
    };
    state.bots[id]=bot; save();
    return { status:201, bot:publicBot(bot), token, signingSecret:secret };
  }
  function list(user) { return Object.values(state.bots).filter(b => owns(user,b)).sort((a,b)=>b.updatedAt-a.updatedAt).map(publicBot); }
  function directory(query=''){const q=clean(query,80).toLowerCase();return Object.values(state.bots).filter(b=>b.grantedScopes.includes('dm.receive')&&b.grantedScopes.includes('dm.send')&&b.settings?.allowDm!==false&&(!q||(b.name+' '+b.username).toLowerCase().includes(q))).slice(0,50).map(b=>({id:b.id,name:b.name,username:b.username,bio:b.bio,avatar:b.avatar,banner:b.banner||'',bio:b.bio,verified:Boolean(b.verified),business:Boolean(b.business),online:Boolean(b.settings?.showStatus!==false&&b.lastSeenAt&&Date.now()-b.lastSeenAt<90000),lastSeenAt:b.settings?.showStatus===false?null:(b.lastSeenAt||null)}));}
  function catalog(query=''){const q=clean(query,80).toLowerCase();return Object.values(state.bots).filter(b=>b.settings?.allowRoomAdd!==false&&(!q||(b.name+' '+b.username).toLowerCase().includes(q))).slice(0,100).map(b=>({id:b.id,name:b.name,username:b.username,bio:b.bio,avatar:b.avatar,verified:Boolean(b.verified),business:Boolean(b.business),online:Boolean(b.lastSeenAt&&Date.now()-b.lastSeenAt<90000)}));}
  function findByUsername(username){const q=clean(username,40).replace(/^@/,'').toLowerCase();const b=Object.values(state.bots).find(x=>x.username===q||x.name.toLowerCase()===q);return b?publicBot(b):null;}
  function get(user,id) { const b=state.bots[id]; return owns(user,b)?publicBot(b):null; }
  function update(user,id,body) {
    const b=state.bots[id]; if(!owns(user,b)) return {status:404,error:'Bot não encontrado.'};
    if(body.name!==undefined){const v=clean(body.name,48);if(v.length<2)return{status:400,error:'O nome precisa ter pelo menos 2 caracteres.'};b.name=v;}
    if(body.bio!==undefined)b.bio=clean(body.bio,280);
    if(body.avatar!==undefined){const v=safeImage(body.avatar);if(body.avatar && v===null)return{status:400,error:'Envie uma imagem PNG, JPG ou WEBP de até 1 MB.'};b.avatar=v || ''; }\n    if(body.banner!==undefined){const v=safeImage(body.banner);if(body.banner && v===null)return{status:400,error:'Envie um banner PNG, JPG ou WEBP de até 1 MB.'};b.banner=v || '';}
    if(body.runtimeUrl!==undefined){const v=safeUrl(body.runtimeUrl);if(body.runtimeUrl && !v)return{status:400,error:'O endpoint precisa usar HTTP ou HTTPS.'};b.runtimeUrl=v;}
    if(body.settings&&typeof body.settings==='object'){b.settings={...(b.settings||{}),allowInvites:Boolean(body.settings.allowInvites),allowDm:body.settings.allowDm!==false,showStatus:body.settings.showStatus!==false,allowRoomAdd:body.settings.allowRoomAdd!==false};}
    if(body.username!==undefined){const v=clean(body.username,32).toLowerCase();if(!/^[a-z0-9][a-z0-9-]{1,30}$/.test(v))return{status:400,error:'Identificador inválido.'};if(Object.values(state.bots).some(x=>x.id!==id&&x.username===v))return{status:409,error:'Identificador já utilizado.'};b.username=v;}
    b.updatedAt=Date.now();save();return{status:200,bot:publicBot(b)};
  }
  function remove(user,id){const b=state.bots[id];if(!owns(user,b))return false;delete state.bots[id];state.reviews=state.reviews.filter(x=>x.botId!==id);state.verificationRequests=state.verificationRequests.filter(x=>x.botId!==id);state.dms=state.dms.filter(x=>x.botId!==id);save();return true;}
  function resetCredentials(user,id){const b=state.bots[id];if(!owns(user,b))return{status:404,error:'Bot não encontrado.'};const token='nib_'+crypto.randomBytes(32).toString('base64url');const signingSecret=crypto.randomBytes(32).toString('base64url');b.tokenHash=hash(token);b.signingSecret=signingSecret;b.lastSeenAt=0;b.updatedAt=Date.now();save();return{status:200,token,signingSecret};}
  function addCommand(user,id,body){
    const b=state.bots[id];if(!owns(user,b))return{status:404,error:'Bot não encontrado.'};
    const name=clean(body.name,32).toLowerCase().replace(/^\/+/, '');
    if(!/^[a-z0-9][a-z0-9_-]{1,30}$/.test(name))return{status:400,error:'Use um comando com 2 a 31 caracteres, sem espaços.'};
    if(b.commands.some(c=>c.name===name))return{status:409,error:'Esse comando já existe.'};
    const item={id:newId(8),name,description:clean(body.description,100),responseType:['text','card'].includes(body.responseType)?body.responseType:'text',enabled:body.enabled!==false,createdAt:Date.now()};
    b.commands.push(item);b.updatedAt=Date.now();save();return{status:201,command:item};
  }
  function removeCommand(user,id,commandId){const b=state.bots[id];if(!owns(user,b))return false;const before=b.commands.length;b.commands=b.commands.filter(c=>c.id!==commandId);if(before===b.commands.length)return false;b.updatedAt=Date.now();save();return true;}
  function install(user,id,roomId,scopes){
    const b=state.bots[id];if(!b)return{status:404,error:'Bot não encontrado.'};
    const rid=clean(roomId,40);if(!rid)return{status:400,error:'Selecione uma Room.'};
    if(b.settings?.allowRoomAdd===false)return{status:403,error:'Este bot não permite solicitações para entrar em Rooms.'};
    const requested=[...new Set((Array.isArray(scopes)?scopes:[]).filter(s=>SCOPES.includes(s)))];if(!requested.length)return{status:400,error:'Selecione ao menos uma permissão.'};
    const sensitive=new Set(['members.read','members.invite','messages.manage','rooms.manage','dm.receive','dm.send','finance.read','business.read']);
    const immediate=requested.filter(s=>!sensitive.has(s));const review=requested.filter(s=>sensitive.has(s));
    b.rooms=[...new Set([...(b.rooms||[]),rid])];b.roomScopes=b.roomScopes||{};b.roomOwners=b.roomOwners||{};b.roomOwners[rid]=user.id;b.roomScopes[rid]=[...new Set([...(b.roomScopes[rid]||[]),...immediate])];
    b.grantedScopes=[...new Set([...b.grantedScopes,...immediate])];
    let request=null;if(review.length){request={id:newId(8),botId:id,ownerId:user.id,roomId:rid,scopes:review,status:'pending',createdAt:Date.now(),reviewedAt:null};state.reviews.unshift(request);b.requestedScopes=[...new Set([...b.requestedScopes,...review])];}
    b.updatedAt=Date.now();save();return{status:201,installed:true,roomId:rid,granted:immediate,pending:review,request};
  }
  function uninstall(user,id,roomId){const b=state.bots[id];if(!owns(user,b))return{status:404,error:'Bot não encontrado.'};return uninstallFromRoom(id,roomId);}
  function uninstallFromRoom(id,roomId){const b=state.bots[id];if(!b||!(b.rooms||[]).includes(roomId))return{status:404,error:'Bot não instalado nesta Room.'};b.rooms=b.rooms.filter(x=>x!==roomId);if(b.roomScopes)delete b.roomScopes[roomId];if(b.roomOwners)delete b.roomOwners[roomId];state.reviews=state.reviews.map(r=>r.botId===id&&r.roomId===roomId&&r.status==='pending'?{...r,status:'revoked',reviewedAt:Date.now()}:r);b.updatedAt=Date.now();save();return{status:200,ok:true};}
  function requestScopes(user,id,scopes,roomId=''){
    const b=state.bots[id];if(!owns(user,b))return{status:404,error:'Bot não encontrado.'};
    if(roomId && b.settings?.allowRoomAdd===false)return{status:403,error:'Este bot não permite solicitações para entrar em Rooms.'};
    const requested=[...new Set((Array.isArray(scopes)?scopes:[]).filter(s=>SCOPES.includes(s)))];
    if(!requested.length)return{status:400,error:'Selecione ao menos uma permissão válida.'};
    const review={id:newId(8),botId:id,ownerId:user.id,roomId:clean(roomId,40),scopes:requested,status:'pending',createdAt:Date.now(),reviewedAt:null};
    state.reviews.unshift(review);b.requestedScopes=[...new Set([...b.requestedScopes,...requested])];b.updatedAt=Date.now();save();return{status:201,request:review};
  }
  function reviews(user){if(!isSuperAdmin(user))return null;return state.reviews.map(r=>({...r,bot:state.bots[r.botId]?{id:r.botId,name:state.bots[r.botId].name,username:state.bots[r.botId].username}:null}));}
  function review(user,id,approved){if(!isSuperAdmin(user))return{status:403,error:'Somente o Super Admin pode analisar permissões globais.'};const r=state.reviews.find(x=>x.id===id);if(!r)return{status:404,error:'Solicitação não encontrada.'};if(r.status!=='pending')return{status:409,error:'Esta solicitação já foi analisada.'};r.status=approved?'approved':'rejected';r.reviewedAt=Date.now();const b=state.bots[r.botId];if(b&&approved){b.grantedScopes=[...new Set([...b.grantedScopes,...r.scopes])];if(r.roomId){b.rooms=[...new Set([...(b.rooms||[]),r.roomId])];b.roomOwners=b.roomOwners||{};b.roomOwners[r.roomId]=r.ownerId;b.roomScopes=b.roomScopes||{};b.roomScopes[r.roomId]=[...new Set([...(b.roomScopes[r.roomId]||[]),...r.scopes])];}}save();return{status:200,request:r};}
  function requestVerification(user,id,reason){
    const b=state.bots[id];if(!owns(user,b))return{status:404,error:'Bot não encontrado.'};
    if(b.verified)return{status:409,error:'Este bot já está verificado.'};
    if(state.verificationRequests.some(x=>x.botId===id&&x.status==='pending'))return{status:409,error:'Já existe uma solicitação de verificação em análise.'};
    const request={id:newId(8),botId:id,ownerId:user.id,reason:clean(reason,500),status:'pending',createdAt:Date.now(),reviewedAt:null};state.verificationRequests.unshift(request);save();return{status:201,request};
  }
  function verificationReviews(user){if(!isSuperAdmin(user))return null;return state.verificationRequests.map(r=>({...r,bot:state.bots[r.botId]?{id:r.botId,name:state.bots[r.botId].name,username:state.bots[r.botId].username}:null}));}
  function reviewVerification(user,id,approved){if(!isSuperAdmin(user))return{status:403,error:'Somente o Super Admin pode verificar bots.'};const r=state.verificationRequests.find(x=>x.id===id);if(!r)return{status:404,error:'Solicitação não encontrada.'};if(r.status!=='pending')return{status:409,error:'Esta solicitação já foi analisada.'};r.status=approved?'approved':'rejected';r.reviewedAt=Date.now();const b=state.bots[r.botId];if(b&&approved){b.verified=true;b.updatedAt=Date.now();}save();return{status:200,request:r};}
  function installedInRoom(roomId){return Object.values(state.bots).filter(b=>(b.rooms||[]).includes(roomId)).map(b=>({id:b.id,name:b.name,username:b.username,bio:b.bio,avatar:b.avatar,banner:b.banner||'',online:Boolean(b.settings?.showStatus!==false&&b.lastSeenAt&&Date.now()-b.lastSeenAt<90000),verified:Boolean(b.verified),business:Boolean(b.business),commands:((b.roomScopes||{})[roomId]||[]).includes('commands.use')?b.commands.filter(c=>c.enabled).map(c=>({name:c.name,description:c.description,responseType:c.responseType})):[],scopes:(b.roomScopes||{})[roomId]||[]}));}
  function runtimeConfig(user,id){const b=state.bots[id];return owns(user,b)?{runtimeUrl:b.runtimeUrl,signingSecret:b.signingSecret,grantedScopes:b.grantedScopes,commands:b.commands}:null;}
  function runtimeConfigForRoom(id,roomId){const b=state.bots[id];if(!b||(b.rooms||[]).indexOf(roomId)<0)return null;const scopes=(b.roomScopes||{})[roomId]||[];return scopes.includes('commands.use')?{runtimeUrl:b.runtimeUrl,signingSecret:b.signingSecret,commands:b.commands,scopes,ownerId:b.ownerId,posterId:(b.roomOwners||{})[roomId]||b.ownerId,name:b.name,verified:b.verified,business:b.business}:null;}
  function authenticate(req,id){const b=state.bots[id];const match=/^Bearer\s+(.+)$/i.exec(String(req.headers.authorization||''));if(!b||!match||hash(match[1])!==b.tokenHash)return null;return b;}
  function ping(bot){bot.lastSeenAt=Date.now();save();return{ok:true,online:true,serverTime:Date.now()};}
  function addDm(user,id,text){
    const b=state.bots[id];if(!b||!b.grantedScopes.includes('dm.receive')||b.settings?.allowDm===false)return{status:403,error:'Este bot não está autorizado a receber DMs.'};
    const body=clean(text,4000);if(!body)return{status:400,error:'Escreva uma mensagem.'};
    const item={id:newId(8),botId:id,userId:user.id,author:'user',userName:users?.get(user.id)?.name||user.name||'Usuário',text:body,createdAt:Date.now()};
    state.dms.push(item);state.dms=state.dms.slice(-5000);save();return{status:201,message:item};
  }
  function dms(user,id){const b=state.bots[id];if(!owns(user,b))return null;return state.dms.filter(x=>x.botId===id).slice(-500);}
  function conversation(user,id){const b=state.bots[id];if(!b)return null;return state.dms.filter(x=>x.botId===id&&x.userId===user.id).slice(-200);}
  function runtimeDms(bot){return state.dms.filter(x=>x.botId===bot.id&&x.author==='user').slice(-200);}
  function replyAsOwner(user,id,messageId,text){const bot=state.bots[id];if(!owns(user,bot))return{status:404,error:'Bot não encontrado.'};if(!bot.grantedScopes.includes('dm.send')||bot.settings?.allowDm===false)return{status:403,error:'O bot ainda não possui permissão para responder DMs.'};return replyDm(bot,messageId,text);}
  function replyDm(bot,messageId,text){const original=state.dms.find(x=>x.id===messageId&&x.botId===bot.id&&x.author==='user');if(!original)return{status:404,error:'Mensagem não encontrada.'};const body=clean(text,4000);if(!body)return{status:400,error:'Resposta vazia.'};const item={id:newId(8),botId:bot.id,userId:original.userId,author:'bot',userName:bot.name,text:body,createdAt:Date.now()};state.dms.push(item);state.dms=state.dms.slice(-5000);save();return{status:201,message:item};}
  return { create,list,directory,catalog,findByUsername,get,update,remove,resetCredentials,addCommand,removeCommand,install,uninstall,uninstallFromRoom,requestScopes,reviews,review,requestVerification,verificationReviews,reviewVerification,authenticate,runtimeConfig,runtimeConfigForRoom,installedInRoom,ping,addDm,dms,conversation,runtimeDms,replyDm,replyAsOwner,scopes:SCOPES,publicBot };
}
module.exports={createBotsStore,SCOPES};
