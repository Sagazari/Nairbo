'use strict';
const fs=require('node:fs'); const path=require('node:path');
const {ensureDir,readJsonFile,writeJsonAtomic,newId}=require('./util');
function createOrgStore(dataDir){
 const dir=path.join(dataDir,'organizations'); ensureDir(dir); const file=()=>path.join(dir,'data.json');
 let state=readJsonFile(file())||{orgs:[],invites:[],tickets:[]};
 const save=()=>writeJsonAtomic(file(),state);
 const id=()=>newId(8);
 const org=(id)=>state.orgs.find(x=>x.id===id)||null;
 const member=(o,uid)=>o&&o.members.find(x=>x.userId===uid)||null;
 const can=(o,uid,permission)=>{const m=member(o,uid);return Boolean(m&&(m.role==='owner'||m.permissions?.includes(permission)||m.permissions?.includes('*')));};
 return {
  list(uid){return state.orgs.filter(o=>member(o,uid)).map(o=>({...o,members:o.members.map(m=>({...m}))}));},
  get,\n  can(uid,oid,permission){return can(org(oid),uid,permission);},\n  create(uid,name,description){const now=Date.now();const o={id:id(),name,description,ownerId:uid,createdAt:now,members:[{userId:uid,role:'owner',permissions:['*'],joinedAt:now}],channels:[{id:id(),name:'geral',kind:'chat',topic:'Conversa da equipe',messages:[]}],image:'',};state.orgs.push(o);save();return o;},
  update(uid,oid,patch){const o=org(oid);if(!o||!can(o,uid,'manage_settings'))return null; if(patch.name)o.name=patch.name.slice(0,60);if(typeof patch.description==='string')o.description=patch.description.slice(0,240);if(typeof patch.image==='string'&&patch.image.length<300000)o.image=patch.image;save();return o;},
  invite(uid,oid,target,role='member'){const o=org(oid);if(!o||!can(o,uid,'manage_members')||member(o,target))return null;const old=state.invites.find(i=>i.orgId===oid&&i.to===target&&i.status==='pending');if(old)return old;const i={id:id(),orgId:oid,from:uid,to:target,role:['admin','member','viewer'].includes(role)?role:'member',status:'pending',createdAt:Date.now()};state.invites.push(i);save();return i;},
  invites(uid){return state.invites.filter(i=>i.to===uid||org(i.orgId)?.ownerId===uid).map(i=>({...i,organization:org(i.orgId)?{id:org(i.orgId).id,name:org(i.orgId).name,image:org(i.orgId).image}:null}));},
  respond(uid,iid,accept){const i=state.invites.find(x=>x.id===iid&&x.to===uid&&x.status==='pending');if(!i)return null;const o=org(i.orgId);i.status=accept?'accepted':'declined';i.respondedAt=Date.now();if(accept&&o&&!member(o,uid))o.members.push({userId:uid,role:i.role,permissions:i.role==='admin'?['manage_members','manage_channels','manage_settings']:['read','write'],joinedAt:Date.now()});save();return i;},
  removeMember(uid,oid,target){const o=org(oid);if(!o||!can(o,uid,'manage_members')||o.ownerId===target)return false;o.members=o.members.filter(m=>m.userId!==target);save();return true;},
  setRole(uid,oid,target,role,permissions){const o=org(oid);if(!o||!can(o,uid,'manage_members')||o.ownerId===target||!member(o,target))return false;const m=member(o,target);m.role=['admin','member','viewer'].includes(role)?role:'member';m.permissions=Array.isArray(permissions)?permissions.filter(x=>['read','write','manage_members','manage_channels','manage_settings'].includes(x)):(m.role==='admin'?['read','write','manage_members','manage_channels','manage_settings']:m.role==='viewer'?['read']:['read','write']);save();return true;},
  addChannel(uid,oid,name,kind,topic){const o=org(oid);if(!o||!can(o,uid,'manage_channels'))return null;const c={id:id(),name:name.slice(0,40),kind:['chat','announcements','files','tasks'].includes(kind)?kind:'chat',topic:(topic||'').slice(0,160),messages:[]};o.channels.push(c);save();return c;},
  post(uid,oid,cid,text){const o=org(oid),m=member(o,uid),c=o?.channels.find(x=>x.id===cid);if(!m||!c||!can(o,uid,'write')||!['chat','announcements'].includes(c.kind))return null;const msg={id:id(),userId:uid,text:text.slice(0,3000),createdAt:Date.now()};c.messages.push(msg);c.messages=c.messages.slice(-500);save();return msg;},
  createTicket(uid,title,category,description){const t={id:id(),userId:uid,title:title.slice(0,120),category:category.slice(0,40),status:'Aberto',messages:[{id:id(),userId:uid,text:description.slice(0,3000),createdAt:Date.now()}],createdAt:Date.now(),updatedAt:Date.now()};state.tickets.push(t);save();return t;},
  tickets(uid){return state.tickets.filter(t=>t.userId===uid);},
  reply(uid,tid,text){const t=state.tickets.find(x=>x.id===tid&&x.userId===uid);if(!t||['Resolvido','Encerrado'].includes(t.status))return null;t.messages.push({id:id(),userId:uid,text:text.slice(0,3000),createdAt:Date.now()});t.status='Aguardando resposta';t.updatedAt=Date.now();save();return t;}
 };
 function get(oid){return org(oid);}
}
module.exports={createOrgStore};
