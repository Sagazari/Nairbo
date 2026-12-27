'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { createServer, loadConfig } = require('../src/server');

async function start() {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'nairbo-bots-'));
  const server = createServer(loadConfig({ NODE_ENV:'test', DATA_DIR:dir, SESSION_SECRET:'test-secret-for-bots' }));
  await new Promise(resolve => server.listen(0,'127.0.0.1',resolve));
  return { dir, server, base:'http://127.0.0.1:'+server.address().port, close:async()=>{await new Promise(resolve=>{server.closeAllConnections?.();server.close(resolve);});fs.rmSync(dir,{recursive:true,force:true});} };
}
const cookieOf = (response) => {
  const raw = response.headers.getSetCookie ? response.headers.getSetCookie() : [response.headers.get('set-cookie') || ''];
  return raw.map(x=>x.split(';')[0]).filter(Boolean).join('; ');
};
async function call(base,method,url,body,cookie,headers={}) {
  return fetch(base+url,{method,headers:{...(body===undefined?{}:{'content-type':'application/json'}),...(cookie?{cookie}:{}),...headers},body:body===undefined?undefined:JSON.stringify(body)});
}

test('NIB Studio: cria bot, publica comandos e autentica runtime',async()=>{
  const s=await start();
  try {
    const signup=await call(s.base,'POST','/api/auth/register',{name:'Bot Owner',password:'SenhaForte123', birthDate: '1990-01-01'});
    assert.equal(signup.status,201);
    const cookie=cookieOf(signup);
    const created=await call(s.base,'POST','/api/bots',{name:'Finance Assistant',username:'finance-assistant',bio:'Ajuda com relatórios.'},cookie);
    assert.equal(created.status,201);
    const data=await created.json();
    assert.match(data.token,/^nib_/);
    assert.ok(data.signingSecret);
    assert.equal(data.bot.name,'Finance Assistant');
    assert.equal('token' in data.bot,false);
    const id=data.bot.id;
    const command=await call(s.base,'POST','/api/bots/'+id+'/commands',{name:'/status',description:'Estado operacional',responseType:'card'},cookie);
    assert.equal(command.status,201);
    assert.equal((await command.json()).command.name,'status');
    const invalid=await call(s.base,'POST','/api/bots/'+id+'/commands',{name:'comando com espaços'},cookie);
    assert.equal(invalid.status,400);
    const noAuth=await call(s.base,'POST','/api/bot-runtime/'+id+'/ping',{});
    assert.equal(noAuth.status,401);
    const ping=await call(s.base,'POST','/api/bot-runtime/'+id+'/ping',{},null,{authorization:'Bearer '+data.token});
    assert.equal(ping.status,200);
    assert.equal((await ping.json()).online,true);
    const rotated=await call(s.base,'POST','/api/bots/'+id+'/credentials/reset',{},cookie);
    assert.equal(rotated.status,200);
    const credentials=await rotated.json();
    assert.match(credentials.token,/^nib_/);
    assert.ok(credentials.signingSecret);
    const oldTokenPing=await call(s.base,'POST','/api/bot-runtime/'+id+'/ping',{},null,{authorization:'Bearer '+data.token});
    assert.equal(oldTokenPing.status,401);
    const newTokenPing=await call(s.base,'POST','/api/bot-runtime/'+id+'/ping',{},null,{authorization:'Bearer '+credentials.token});
    assert.equal(newTokenPing.status,200);
    const scope=await call(s.base,'POST','/api/bots/'+id+'/permissions',{scopes:['dm.receive','messages.send']},cookie);
    assert.equal(scope.status,201);
    const updated=await call(s.base,'PATCH','/api/bots/'+id,{bio:'Assistente atualizado',settings:{allowDm:false}},cookie);
    assert.equal(updated.status,200);
    assert.equal((await updated.json()).bot.settings.allowDm,false);
    const listed=await call(s.base,'GET','/api/bots',undefined,cookie);
    assert.equal((await listed.json()).bots.length,1);
  } finally { await s.close(); }
});

test('NIB Studio: DMs respeitam a configuração de privacidade e os escopos',async()=>{
  const s=await start();
  try {
    const signup=await call(s.base,'POST','/api/auth/register',{name:'Owner DM',password:'SenhaForte123', birthDate: '1990-01-01'});
    const cookie=cookieOf(signup);
    const created=await call(s.base,'POST','/api/bots',{name:'Private Bot',username:'private-bot'},cookie);
    const bot=(await created.json()).bot;
    const denied=await call(s.base,'POST','/api/bots/'+bot.id+'/dms',{text:'Oi'},cookie);
    assert.equal(denied.status,403);
    const request=await call(s.base,'POST','/api/bots/'+bot.id+'/permissions',{scopes:['dm.receive']},cookie);
    assert.equal(request.status,201);
    const directory=await call(s.base,'GET','/api/bot-directory',undefined,cookie);
    assert.equal((await directory.json()).bots.length,0);
  } finally { await s.close(); }
});

const { createBotsStore } = require('../src/bots');

test('NIB Studio: instalação em Room, revisão sensível, DMs e revogação',()=>{
  const dir=fs.mkdtempSync(path.join(os.tmpdir(),'nib-store-'));
  try {
    const owner={id:'owner-1',name:'Dono do bot'};
    const roomAdmin={id:'room-admin',name:'Admin da Room'};
    const superAdmin={id:'super-admin',name:'Super Admin'};
    const member={id:'member-1',name:'Membro'};
    const users=new Map([[owner.id,owner],[roomAdmin.id,roomAdmin],[superAdmin.id,superAdmin],[member.id,member]]);
    const store=createBotsStore(dir,{users,isSuperAdmin:user=>user.id===superAdmin.id});
    const created=store.create(owner,{name:'Room Helper',username:'room-helper'});
    assert.equal(created.status,201);
    const roomId='abcdef0123456789';
    const installed=store.install(roomAdmin,created.bot.id,roomId,['rooms.read','commands.use','dm.receive','dm.send']);
    assert.equal(installed.status,201);
    assert.equal(installed.installed,true);
    assert.deepEqual(installed.pending,['dm.receive','dm.send']);
    assert.equal(store.directory('').length,0);
    assert.ok(store.runtimeConfigForRoom(created.bot.id,roomId));
    const approved=store.review(superAdmin,installed.request.id,true);
    assert.equal(approved.status,200);
    assert.equal(store.directory('').length,1);
    const incoming=store.addDm(member,created.bot.id,'Olá, bot!');
    assert.equal(incoming.status,201);
    const reply=store.replyAsOwner(owner,created.bot.id,incoming.message.id,'Olá! Como posso ajudar?');
    assert.equal(reply.status,201);
    assert.equal(store.dms(owner,created.bot.id).length,2);
    assert.equal(store.uninstallFromRoom(created.bot.id,roomId).status,200);
    assert.equal(store.runtimeConfigForRoom(created.bot.id,roomId),null);
  } finally {
    fs.rmSync(dir,{recursive:true,force:true});
  }
});


test('NIB Studio: imagens de perfil e banner dos bots aparecem na Room',()=>{
  const dir=fs.mkdtempSync(path.join(os.tmpdir(),'nib-bot-profile-'));
  try {
    const owner={id:'owner-profile',name:'Dono'};
    const store=createBotsStore(dir);
    const image='data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+jkioAAAAASUVORK5CYII=';
    const created=store.create(owner,{name:'Profile Bot',username:'profile-bot',avatar:image,banner:image});
    assert.equal(created.status,201);
    assert.equal(created.bot.avatar,image);
    assert.equal(created.bot.banner,image);
    const roomId='room-profile-123';
    assert.equal(store.install(owner,created.bot.id,roomId,['rooms.read','messages.send']).status,201);
    let installed=store.installedInRoom(roomId)[0];
    assert.equal(installed.avatar,image);
    assert.equal(installed.banner,image);
    assert.equal(installed.online,false);
    store.ping(store.authenticate({headers:{authorization:'Bearer '+created.token}},created.bot.id));
    installed=store.installedInRoom(roomId)[0];
    assert.equal(installed.online,true);
    const updated=store.update(owner,created.bot.id,{avatar:'',banner:image});
    assert.equal(updated.status,200);
    assert.equal(updated.bot.avatar,'');
    assert.equal(updated.bot.banner,image);
    assert.equal(store.create(owner,{name:'Bad Image',username:'bad-image',avatar:'data:image/svg+xml;base64,PHN2Zz4='}).status,400);
  } finally { fs.rmSync(dir,{recursive:true,force:true}); }
});
