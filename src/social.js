'use strict';
// Salas compartilhadas (membros, funções, permissões, convites, canais e mensagens), foto de perfil,
// busca de pessoas e chamados de suporte. Tudo é conferido no servidor: a tela só mostra o que já é permitido.
const fs = require('node:fs');
const path = require('node:path');
const { newId, writeJsonAtomic, readJsonFile, ensureDir, sendJson, readJson, createLimiter } = require('./util');
const { loginKey } = require('./users');
const { CHANNEL_KINDS } = require('./data');

const COLORS = ['orange', 'ink', 'green', 'blue', 'purple', 'red', 'teal', 'gold'];
const ROLES = ['member', 'mod', 'admin', 'owner'];
const PERMS = ['manageRoom', 'manageChannels', 'invite', 'kick', 'send', 'announce', 'moderate'];
const defaultPerms = () => ({
  admin: Object.fromEntries(PERMS.map((p) => [p, true])),
  mod: { manageRoom: false, manageChannels: false, invite: true, kick: false, send: true, announce: true, moderate: true },
  member: { manageRoom: false, manageChannels: false, invite: false, kick: false, send: true, announce: false, moderate: false },
});
const TEMPLATES = {
  geral: [['anuncios', 'anuncios', 'Informações'], ['conversa', 'chat', 'Conversas'], ['imagens', 'imagens', 'Conteúdo'], ['arquivos', 'arquivos', 'Conteúdo']],
  projeto: [['avisos', 'anuncios', 'Informações'], ['discussão', 'chat', 'Conversas'], ['entregas', 'tarefas', 'Trabalho'], ['referências', 'imagens', 'Conteúdo'], ['documentos', 'arquivos', 'Conteúdo']],
  financeiro: [['comunicados', 'anuncios', 'Informações'], ['conversa', 'chat', 'Conversas'], ['pendências', 'tarefas', 'Trabalho'], ['comprovantes', 'arquivos', 'Conteúdo']],
  marketing: [['campanhas', 'anuncios', 'Informações'], ['ideias', 'chat', 'Conversas'], ['criativos', 'imagens', 'Conteúdo'], ['calendário', 'tarefas', 'Trabalho']],
  suporte: [['incidentes', 'anuncios', 'Informações'], ['atendimento', 'chat', 'Conversas'], ['fila', 'tarefas', 'Trabalho']],
  vazia: [],
};
const MAX_MEMBERS = 100, MAX_OWNED = 30, MAX_CHANNELS = 50, MAX_POSTS = 500, MAX_AVATAR = 2 * 1024 * 1024;
const CATEGORIES = ['Dúvida', 'Problema', 'Sugestão', 'Conta e acesso', 'Cobrança'];

const clip = (v, max) => String(v ?? '').replace(/[\u0000-\u0008\u000b-\u001f]/g, '').trim().slice(0, max);
const norm = (s) => String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim();
const fail = (error, status = 400) => ({ error, status });
const rank = (role) => ROLES.indexOf(role);

function createSocial({ dataDir, users, files, store, mailer, env = {}, isVerified = () => false, isPremium = () => false, sendCallPush = async () => {} }) {
  const roomDir = path.join(dataDir, 'rooms'), avatarDir = path.join(dataDir, 'avatars'), supportDir = path.join(dataDir, 'support');
  ensureDir(roomDir); ensureDir(avatarDir); ensureDir(supportDir);
  const inviteFile = path.join(dataDir, 'invites.json');
  const dmFile = path.join(dataDir, 'direct-messages.json');
  const presenceFile = path.join(dataDir, 'presence.json');
  const dms = readJsonFile(dmFile, []);
  const presence = readJsonFile(presenceFile, {});
  const saveDms = () => writeJsonAtomic(dmFile, dms);
  const savePresence = () => writeJsonAtomic(presenceFile, presence);
  const rooms = new Map(), tickets = new Map();
  for (const f of fs.readdirSync(roomDir)) { if (!f.endsWith('.json')) continue; const r = readJsonFile(path.join(roomDir, f)); if (r && r.id) rooms.set(r.id, r); }
  for (const f of fs.readdirSync(supportDir)) { if (!f.endsWith('.json')) continue; const t = readJsonFile(path.join(supportDir, f)); if (t && t.id) tickets.set(t.id, t); }
  let invites = readJsonFile(inviteFile, []);
  const save = (room) => { room.rev = (room.rev || 0) + 1; rooms.set(room.id, room); writeJsonAtomic(path.join(roomDir, `${room.id}.json`), room); return room; };
  const drop = (room) => { rooms.delete(room.id); fs.rmSync(path.join(roomDir, `${room.id}.json`), { force: true }); setInvites(invites.filter((i) => i.room !== room.id)); };
  // ----- caixa de avisos: menções e chamadas tocando -----
  const inboxFile = path.join(dataDir, 'inbox.json');
  let inbox = readJsonFile(inboxFile, {}); const rings = new Map();
  const saveInbox = () => writeJsonAtomic(inboxFile, inbox);
  function mentionTargets(room, uid, text) {
    const hit = []; const low = ' ' + text.toLowerCase() + ' ';
    for (const mid of Object.keys(room.members)) {
      if (mid === uid) continue; const u = users.get(mid); if (!u || !u.name) continue;
      const tag = '@' + u.name.toLowerCase(); let i = low.indexOf(tag);
      while (i >= 0) { const next = low[i + tag.length]; if (!next || !/[\p{L}\p{N}_]/u.test(next)) { hit.push(mid); break; } i = low.indexOf(tag, i + 1); }
    }
    return hit;
  }
  function notifyMentions(room, c, uid, text, ids) {
    if (!ids.length) return; const from = users.get(uid); const now = Date.now();
    for (const t of ids) {
      const list = (inbox[t] || []).filter((n) => now - n.ts < 7 * 86400_000);
      list.push({ id: newId(6), kind: 'mention', room: room.id, roomName: room.name, channel: c.id, channelName: c.name, from: from ? person(from) : { name: '?' }, text: text.slice(0, 200), ts: now });
      inbox[t] = list.slice(-40);
    }
    saveInbox();
  }
  const myInbox = (uid) => (inbox[uid] || []);
  const activeRings = (uid) => [...rings.values()].filter((r) => Date.now() - r.ts < 45_000 && r.to.has(uid) && !r.gone.has(uid)).map((r) => ({ key: r.key, title: r.title, from: r.from, ts: r.ts }));
  function ring(uid, key, title) {
    const acc = callAccess(uid, key); if (!acc) return fail('Sem acesso a esta chamada.', 403);
    const old = rings.get(key); if (old && Date.now() - old.ts < 60_000) return { ok: true, repeated: true };
    const to = new Set(Object.keys(acc.room.members).filter((x) => x !== uid));
    const callTitle = String(title || acc.label).slice(0, 80);
    const caller = person(users.get(uid));
    rings.set(key, { key, title: callTitle, from: caller, ts: Date.now(), to, gone: new Set() });
    for (const targetId of to) {
      const target = users.get(targetId);
      if (target) Promise.resolve(sendCallPush(target, { key, title: callTitle, from: caller })).catch(() => {});
    }
    for (const [k, r] of rings) if (Date.now() - r.ts > 120_000) rings.delete(k);
    return { ok: true };
  }
  function setInvites(list) { invites = list; writeJsonAtomic(inviteFile, invites); }

  const L = { search: createLimiter({ max: 60, windowMs: 60_000 }), post: createLimiter({ max: 60, windowMs: 60_000 }), invite: createLimiter({ max: 40, windowMs: 3_600_000 }), ticket: createLimiter({ max: 8, windowMs: 3_600_000 }) };

  // ----- pessoas -----
  // Fotos salvas pela versão anterior ficaram como data URL na própria conta: continuam valendo.
  const avatarUrl = (u) => (!u || !u.avatar ? '' : typeof u.avatar === 'string' ? u.avatar : `/api/avatar/${u.id}?v=${u.avatar.v}`);
  const bannerUrl = (u) => (u && u.banner ? `/api/banner/${u.id}?v=${u.banner.v}` : '');
  const prem = (u) => Boolean(u && isPremium(u));
  const person = (u) => ({ id: u.id, name: u.name, avatar: avatarUrl(u), verified: Boolean(isVerified(u)), premium: prem(u), pronouns: (u.pronouns || '').slice(0, 24), color1: prem(u) ? (u.color1 || '') : '', color2: prem(u) ? (u.color2 || '') : '' });
  const fullProfile = (u) => ({ ...person(u), banner: bannerUrl(u), bio: u.bio || '', createdAt: u.createdAt });
  const HEX = /^#[0-9a-fA-F]{6}$/;
  function search(uid, q) {
    const key = loginKey(q);
    if (key.length < 2) return [];
    return users.all().filter((u) => u.id !== uid && !u.hidden && loginKey(u.name).includes(key))
      .sort((a, b) => Number(!loginKey(a.name).startsWith(key)) - Number(!loginKey(b.name).startsWith(key)) || a.name.localeCompare(b.name))
      .slice(0, 10).map(person);
  }

  // ----- permissões -----
  const roleOf = (room, uid) => room.members[uid]?.role || null;
  const can = (room, uid, perm) => { const role = roleOf(room, uid); return role === 'owner' || Boolean(role && room.perms[role]?.[perm]); };
  const permsOf = (room, uid) => Object.fromEntries(PERMS.map((p) => [p, can(room, uid, p)]));
  const roomsOf = (uid) => [...rooms.values()].filter((r) => r.members[uid]).sort((a, b) => a.createdAt - b.createdAt);
  function need(uid, id, perm) {
    const room = rooms.get(id);
    if (!room || !room.members[uid]) return fail('Sala não encontrada.', 404); // quem não é membro nem sabe que existe
    if (perm && !can(room, uid, perm)) return fail('Sua função nesta sala não permite isso.', 403);
    return { room };
  }

  // ----- salas e canais -----
  const channelOf = (c, extra = {}) => ({ id: newId(6), name: clip(c.name, 40) || 'canal', kind: CHANNEL_KINDS.includes(c.kind) ? c.kind : 'chat', topic: clip(c.topic, 200), locked: Boolean(c.locked), category: clip(c.category, 30) || 'Conversas', ...extra });
  function createRoom(uid, b) {
    const name = clip(b.name, 40);
    if (!name) return fail('Dê um nome para a sala.');
    if (roomsOf(uid).filter((r) => r.members[uid].role === 'owner').length >= MAX_OWNED) return fail(`Você já tem ${MAX_OWNED} salas.`);
    const list = Array.isArray(b.channels) ? b.channels : (TEMPLATES[b.template] || TEMPLATES.geral).map(([n, kind, category]) => ({ name: n, kind, category }));
    const room = { id: newId(8), name, desc: clip(b.desc, 200), color: COLORS.includes(b.color) ? b.color : 'orange', owner: uid, createdAt: Date.now(), rev: 0, members: { [uid]: { role: 'owner', at: Date.now() } }, perms: defaultPerms(), channels: list.slice(0, MAX_CHANNELS).map((c) => channelOf(c)), posts: [] };
    return { room: save(room) };
  }
  const summary = (room, uid) => ({ id: room.id, name: room.name, desc: room.desc, color: room.color, image: room.image || '', role: roleOf(room, uid), perms: permsOf(room, uid), members: Object.keys(room.members).length, channels: room.channels, rev: room.rev });
  function view(uid, id, channelId) {
    const r = need(uid, id); if (r.error) return r;
    const { room } = r;
    const members = Object.entries(room.members).map(([mid, m]) => { const u = users.get(mid); return u ? { ...person(u), role: m.role } : null; }).filter(Boolean).sort((a, b) => rank(b.role) - rank(a.role) || a.name.localeCompare(b.name));
    const channel = room.channels.find((c) => c.id === channelId) || room.channels[0];
    const posts = channel ? room.posts.filter((p) => p.channel === channel.id).map((p) => { const u = users.get(p.by); return { id: p.id, channel: p.channel, text: p.text, ts: p.ts, pinned: p.pinned, done: p.done, by: p.by, bot: p.bot, botName: p.bot ? (p.botName || 'Scup') : '', botVerified: Boolean(p.botVerified), botBusiness: Boolean(p.botBusiness), botAvatar: p.bot ? (p.botAvatar || '') : '', author: p.bot ? (p.botName || 'Scup') : u ? u.name : p.name, avatar: p.bot ? '' : avatarUrl(u), verified: Boolean(!p.bot && u && isVerified(u)), premium: Boolean(!p.bot && prem(u)), pronouns: !p.bot && u ? (u.pronouns || '') : '', file: p.file ? `/api/rooms/${room.id}/files/${p.id}` : '', fileName: p.fileName }; }) : [];
    const pending = can(room, uid, 'invite') ? invites.filter((i) => i.room === id).map((i) => { const u = users.get(i.to); return u ? { id: i.id, ts: i.ts, user: person(u) } : null; }).filter(Boolean) : [];
    return { ...summary(room, uid), channel: channel ? channel.id : '', memberList: members, posts, invites: pending, rolePerms: room.perms };
  }
  function updateRoom(uid, id, b) {
    const r = need(uid, id, 'manageRoom'); if (r.error) return r;
    if (b.name !== undefined) { const n = clip(b.name, 40); if (!n) return fail('Dê um nome para a sala.'); r.room.name = n; }
    if (b.desc !== undefined) r.room.desc = clip(b.desc, 200);
    if (COLORS.includes(b.color)) r.room.color = b.color;
    if (b.image !== undefined) {
      if (b.image === '') r.room.image = '';
      else {
        const match = typeof b.image === 'string' && /^data:(image\/(?:png|jpeg|webp));base64,([A-Za-z0-9+/]+={0,2})$/.exec(b.image);
        if (!match) return fail('Use uma imagem PNG, JPG ou WEBP.');
        const buf = Buffer.from(match[2], 'base64');
        if (buf.length > MAX_AVATAR || imageType(buf) !== match[1]) return fail('Imagem inválida ou grande demais.');
        r.room.image = b.image;
      }
    }
    save(r.room); return { ok: true };
  }
  function removeRoom(uid, id) {
    const r = need(uid, id); if (r.error) return r;
    if (roleOf(r.room, uid) !== 'owner') return fail('Só o dono pode excluir a sala.', 403);
    drop(r.room); return { ok: true };
  }
  function saveChannel(uid, id, channelId, b) {
    const r = need(uid, id, 'manageChannels'); if (r.error) return r;
    const { room } = r;
    if (!channelId) {
      if (room.channels.length >= MAX_CHANNELS) return fail('Limite de canais atingido.');
      if (!clip(b.name, 40)) return fail('Dê um nome para o canal.');
      const c = channelOf(b); room.channels.push(c); save(room); return { ok: true, channel: c.id };
    }
    const c = room.channels.find((x) => x.id === channelId); if (!c) return fail('Canal não encontrado.', 404);
    if (b.name !== undefined && clip(b.name, 40)) c.name = clip(b.name, 40);
    if (CHANNEL_KINDS.includes(b.kind)) c.kind = b.kind;
    if (b.topic !== undefined) c.topic = clip(b.topic, 200);
    if (b.category !== undefined) c.category = clip(b.category, 30) || 'Conversas';
    if (b.locked !== undefined) c.locked = Boolean(b.locked);
    save(room); return { ok: true, channel: c.id };
  }
  function removeChannel(uid, id, channelId) {
    const r = need(uid, id, 'manageChannels'); if (r.error) return r;
    r.room.channels = r.room.channels.filter((c) => c.id !== channelId); r.room.posts = r.room.posts.filter((p) => p.channel !== channelId);
    save(r.room); return { ok: true };
  }

  // ----- mensagens -----
  function canPost(room, uid, c) {
    if (c.locked && !can(room, uid, 'manageChannels')) return 'Canal trancado.';
    if (!can(room, uid, c.kind === 'anuncios' ? 'announce' : 'send')) return c.kind === 'anuncios' ? 'Sua função não publica anúncios.' : 'Sua função não envia mensagens.';
    return '';
  }
  function post(uid, id, channelId, b, { bot = false, botName = '', botVerified = false, botBusiness = false, botAvatar = '' } = {}) {
    const r = need(uid, id); if (r.error) return r;
    const { room } = r;
    const c = room.channels.find((x) => x.id === channelId); if (!c) return fail('Canal não encontrado.', 404);
    const why = canPost(room, uid, c); if (why) return fail(why, 403);
    const text = clip(b.text, 4000);
    let file = '', fileName = '';
    if (b.file) { const f = files.get(uid, String(b.file)); if (!f) return fail('Arquivo não encontrado.'); file = String(b.file); fileName = f.name.slice(0, 120); }
    if (!text && !file) return fail('Escreva uma mensagem.');
    const p = { id: newId(8), channel: c.id, text, file, fileName, by: uid, name: users.get(uid)?.name || '', bot, botName: bot ? clip(botName, 40) : '', botVerified: Boolean(bot && botVerified), botBusiness: Boolean(bot && botBusiness), botAvatar: bot ? clip(botAvatar, 2_000_000) : '', ts: Date.now(), pinned: false, done: false };
    room.posts.push(p);
    const inChannel = room.posts.filter((x) => x.channel === c.id);
    if (inChannel.length > MAX_POSTS) { const old = inChannel.find((x) => !x.pinned) || inChannel[0]; room.posts.splice(room.posts.indexOf(old), 1); }
    save(room); if (!bot) notifyMentions(room, c, uid, text, mentionTargets(room, uid, text)); return { ok: true, id: p.id };
  }
  function updatePost(uid, id, postId, b) {
    const r = need(uid, id); if (r.error) return r;
    const p = r.room.posts.find((x) => x.id === postId); if (!p) return fail('Mensagem não encontrada.', 404);
    if (b.pinned !== undefined) { if (!can(r.room, uid, 'moderate')) return fail('Sua função não fixa mensagens.', 403); p.pinned = Boolean(b.pinned); }
    if (b.done !== undefined) { if (!can(r.room, uid, 'send')) return fail('Sua função não permite isso.', 403); p.done = Boolean(b.done); }
    save(r.room); return { ok: true };
  }
  function removePost(uid, id, postId) {
    const r = need(uid, id); if (r.error) return r;
    const p = r.room.posts.find((x) => x.id === postId); if (!p) return fail('Mensagem não encontrada.', 404);
    if (p.by !== uid && !can(r.room, uid, 'moderate')) return fail('Só quem escreveu ou a moderação pode excluir.', 403);
    r.room.posts = r.room.posts.filter((x) => x !== p); save(r.room); return { ok: true };
  }

  // ----- convites e membros -----
  function invite(uid, id, userId) {
    const r = need(uid, id, 'invite'); if (r.error) return r;
    const target = users.get(String(userId));
    if (!target) return fail('Conta não encontrada.', 404);
    if (r.room.members[target.id]) return fail('Essa pessoa já está na sala.', 409);
    if (invites.some((i) => i.room === id && i.to === target.id)) return fail('Essa pessoa já foi convidada.', 409);
    if (Object.keys(r.room.members).length >= MAX_MEMBERS) return fail('A sala está cheia.');
    setInvites([...invites, { id: newId(8), room: id, from: uid, to: target.id, ts: Date.now() }]);
    r.room.rev++; return { ok: true };
  }
  const myInvites = (uid) => invites.filter((i) => i.to === uid && rooms.has(i.room)).map((i) => { const room = rooms.get(i.room), from = users.get(i.from); return { id: i.id, ts: i.ts, room: { id: room.id, name: room.name, desc: room.desc, color: room.color, members: Object.keys(room.members).length }, from: from ? person(from) : null }; }).sort((a, b) => b.ts - a.ts);
  function answerInvite(uid, inviteId, accept) {
    const i = invites.find((x) => x.id === inviteId && x.to === uid);
    if (!i) return fail('Convite não encontrado.', 404);
    const room = rooms.get(i.room);
    setInvites(invites.filter((x) => x !== i));
    if (!room) return fail('Essa sala não existe mais.', 404);
    if (accept) { if (Object.keys(room.members).length >= MAX_MEMBERS) return fail('A sala está cheia.'); room.members[uid] = { role: 'member', at: Date.now() }; save(room); }
    return { ok: true, room: accept ? room.id : '' };
  }
  function cancelInvite(uid, id, inviteId) {
    const r = need(uid, id, 'invite'); if (r.error) return r;
    setInvites(invites.filter((i) => !(i.id === inviteId && i.room === id))); save(r.room); return { ok: true };
  }
  function setRole(uid, id, memberId, role) {
    const r = need(uid, id, 'manageRoom'); if (r.error) return r;
    const mine = rank(roleOf(r.room, uid)), theirs = rank(roleOf(r.room, memberId));
    if (theirs < 0) return fail('Essa pessoa não está na sala.', 404);
    if (!['member', 'mod', 'admin'].includes(role)) return fail('Função inválida.');
    if (theirs >= mine || rank(role) >= mine) return fail('Você só muda funções abaixo da sua.', 403);
    r.room.members[memberId].role = role; save(r.room); return { ok: true };
  }
  function removeMember(uid, id, memberId) {
    const r = need(uid, id); if (r.error) return r;
    const { room } = r;
    if (!room.members[memberId]) return fail('Essa pessoa não está na sala.', 404);
    if (memberId === uid) {
      if (roleOf(room, uid) === 'owner') return fail('O dono não pode sair. Exclua a sala ou passe a posse para outra pessoa.', 403);
    } else {
      if (!can(room, uid, 'kick')) return fail('Sua função não remove pessoas.', 403);
      if (rank(roleOf(room, memberId)) >= rank(roleOf(room, uid))) return fail('Você só remove funções abaixo da sua.', 403);
    }
    delete room.members[memberId]; save(room); return { ok: true };
  }
  function transfer(uid, id, memberId) {
    const r = need(uid, id); if (r.error) return r;
    if (roleOf(r.room, uid) !== 'owner') return fail('Só o dono passa a posse.', 403);
    if (!r.room.members[memberId] || memberId === uid) return fail('Escolha outro membro.');
    r.room.members[uid].role = 'admin'; r.room.members[memberId].role = 'owner'; r.room.owner = memberId; save(r.room); return { ok: true };
  }
  function setPerms(uid, id, input) {
    const r = need(uid, id); if (r.error) return r;
    if (roleOf(r.room, uid) !== 'owner') return fail('Só o dono edita as permissões.', 403);
    for (const role of ['admin', 'mod', 'member']) for (const p of PERMS) if (input?.[role] && typeof input[role][p] === 'boolean') r.room.perms[role][p] = input[role][p];
    save(r.room); return { ok: true };
  }

  // Salas antigas viviam no documento de dados de cada conta. Passam para cá uma vez, com a pessoa como dona.
  function migrate(uid) {
    const { data, rev } = store.read(uid);
    if (!data.rooms.length) return;
    for (const old of data.rooms) {
      const chans = data.channels.filter((c) => c.room === old.id);
      const made = createRoom(uid, { name: old.name, desc: old.desc, color: old.color, channels: chans.map((c) => ({ ...c, category: c.kind === 'chat' ? 'Conversas' : 'Conteúdo' })) });
      if (made.error) return;
      const map = new Map(chans.slice(0, MAX_CHANNELS).map((c, i) => [c.id, made.room.channels[i].id]));
      made.room.posts = data.posts.filter((p) => map.has(p.channel)).map((p) => ({ id: newId(8), channel: map.get(p.channel), text: p.text || '', file: p.file && files.get(uid, p.file) ? p.file : '', fileName: p.fileName || '', by: uid, name: p.by || '', bot: p.by === 'Nairbo IA', ts: p.ts, pinned: Boolean(p.pinned), done: Boolean(p.done) }));
      save(made.room);
    }
    const now = Date.now();
    for (const it of [...data.rooms, ...data.channels, ...data.posts]) data.deleted[it.id] = now;
    data.rooms = []; data.channels = []; data.posts = [];
    store.write(uid, data, rev);
  }

  // ----- foto de perfil -----
  const imageType = (b) => (b.length > 8 && b.readUInt32BE(0) === 0x89504e47 ? 'image/png' : b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff ? 'image/jpeg' : b.toString('latin1', 0, 4) === 'RIFF' && b.toString('latin1', 8, 12) === 'WEBP' ? 'image/webp' : b.toString('latin1', 0, 3) === 'GIF' ? 'image/gif' : '');
  function setAvatar(user, buf) {
    if (buf.length > MAX_AVATAR) return fail('A foto passa de 2 MB.');
    const mime = imageType(buf); if (!mime) return fail('Use uma imagem PNG, JPG ou WEBP.');
    if (mime === 'image/gif' && !prem(user)) return fail('GIF na foto é um benefício Premium.', 403);
    fs.writeFileSync(path.join(avatarDir, user.id), buf, { mode: 0o600 });
    user.avatar = { v: Date.now(), mime }; users.save(user); return { ok: true };
  }
  function removeAvatar(user) { fs.rmSync(path.join(avatarDir, user.id), { force: true }); delete user.avatar; users.save(user); return { ok: true }; }
  function setBanner(user, buf) {
    if (buf.length > 3 * 1024 * 1024) return fail('O banner passa de 3 MB.');
    const mime = imageType(buf); if (!mime) return fail('Use uma imagem PNG, JPG, WEBP ou GIF.');
    if (mime === 'image/gif' && !prem(user)) return fail('GIF no banner é um benefício Premium.', 403);
    fs.writeFileSync(path.join(avatarDir, user.id + '.banner'), buf, { mode: 0o600 });
    user.banner = { v: Date.now(), mime }; users.save(user); return { ok: true };
  }
  function removeBanner(user) { fs.rmSync(path.join(avatarDir, user.id + '.banner'), { force: true }); delete user.banner; users.save(user); return { ok: true }; }
  function serveBanner(id, res) {
    const u = users.get(id); if (!u || !u.banner) return sendJson(res, 404, { error: 'Sem banner.' });
    let buf; try { buf = fs.readFileSync(path.join(avatarDir, u.id + '.banner')); } catch { return sendJson(res, 404, { error: 'Sem banner.' }); }
    res.writeHead(200, { 'Content-Type': u.banner.mime, 'Content-Length': buf.length, 'Cache-Control': 'private, max-age=86400' }); res.end(buf);
  }
  function setExtra(user, b) {
    user.pronouns = clip(b.pronouns, 24); user.bio = clip(b.bio, 300);
    if (prem(user)) { user.color1 = HEX.test(b.color1) ? b.color1 : ''; user.color2 = HEX.test(b.color2) ? b.color2 : ''; }
    users.save(user); return { ok: true };
  }
  function serveAvatar(id, res) {
    const u = users.get(id); if (!u || !u.avatar) return sendJson(res, 404, { error: 'Sem foto.' });
    let buf; try { buf = fs.readFileSync(path.join(avatarDir, u.id)); } catch { return sendJson(res, 404, { error: 'Sem foto.' }); }
    res.writeHead(200, { 'Content-Type': u.avatar.mime, 'Content-Length': buf.length, 'Cache-Control': 'private, max-age=86400' }); res.end(buf);
  }

  // ----- suporte -----
  const supportEmails = String(env.SUPPORT_EMAILS || '').split(',').map((e) => e.trim().toLowerCase()).filter(Boolean);
  const isSupport = (u) => Boolean(u.emailVerified && u.email && supportEmails.includes(u.email));
  const saveTicket = (t) => { tickets.set(t.id, t); writeJsonAtomic(path.join(supportDir, `${t.id}.json`), t); };
  const ticketView = (t, team) => ({ id: t.id, subject: t.subject, category: t.category, status: t.status, createdAt: t.createdAt, updatedAt: t.updatedAt, unread: team ? t.status === 'aberto' : Boolean(t.unread), messages: t.messages, ...(team ? { from: users.get(t.user)?.name || 'Conta removida' } : {}) });
  const listTickets = (user) => { const team = isSupport(user); return { team, staffed: supportEmails.length > 0, tickets: [...tickets.values()].filter((t) => team || t.user === user.id).sort((a, b) => b.updatedAt - a.updatedAt).slice(0, 200).map((t) => ticketView(t, team)) }; };
  function openTicket(user, b) {
    const subject = clip(b.subject, 100), text = clip(b.text, 4000);
    if (!subject || text.length < 5) return fail('Preencha o assunto e a descrição.');
    if ([...tickets.values()].filter((t) => t.user === user.id && t.status !== 'resolvido').length >= 20) return fail('Você já tem muitos chamados abertos.');
    const t = { id: newId(6), user: user.id, subject, category: CATEGORIES.includes(b.category) ? b.category : CATEGORIES[0], status: 'aberto', createdAt: Date.now(), updatedAt: Date.now(), unread: false, messages: [{ team: false, text, ts: Date.now() }] };
    saveTicket(t);
    if (mailer.enabled) for (const to of supportEmails) mailer.send({ to, subject: `Novo chamado: ${subject}`, text: `${user.name} abriu um chamado (${t.category}):\n\n${text}` }).catch(() => {});
    return { ok: true, id: t.id };
  }
  function ticketFor(user, id) { const t = tickets.get(id); return t && (t.user === user.id || isSupport(user)) ? t : null; }
  function replyTicket(user, id, text) {
    const t = ticketFor(user, id); if (!t) return fail('Chamado não encontrado.', 404);
    const body = clip(text, 4000); if (!body) return fail('Escreva uma mensagem.');
    if (t.messages.length >= 100) return fail('Este chamado está longo demais. Abra um novo.');
    const team = isSupport(user) && t.user !== user.id;
    t.messages.push({ team, text: body, ts: Date.now() }); t.status = team ? 'respondido' : 'aberto'; t.unread = team; t.updatedAt = Date.now(); saveTicket(t);
    const owner = users.get(t.user);
    if (team && mailer.enabled && owner?.emailVerified) mailer.send({ to: owner.email, subject: `Resposta do suporte: ${t.subject}`, text: `${body}\n\nAbra a Nairbo > Suporte para continuar a conversa.` }).catch(() => {});
    return { ok: true };
  }
  function ticketAction(user, id, action) {
    const t = ticketFor(user, id); if (!t) return fail('Chamado não encontrado.', 404);
    if (action === 'resolve') { t.status = 'resolvido'; t.unread = false; t.updatedAt = Date.now(); } else if (action === 'read' && t.user === user.id) t.unread = false;
    saveTicket(t); return { ok: true };
  }


  // ----- mensagens diretas e presença -----
  const dmLimiter = createLimiter({ max: 50, windowMs: 60_000 });
  const statusValues = ['online', 'busy', 'away', 'offline'];
  const publicPresence = (uid) => {
    const p = presence[uid] || {};
    const online = p.expiresAt && p.expiresAt > Date.now();
    return { status: online ? (statusValues.includes(p.status) ? p.status : 'online') : 'offline', lastSeen: p.lastSeen || 0 };
  };
  function setPresence(uid, status) {
    const value = statusValues.includes(status) ? status : 'online';
    presence[uid] = { status: value, lastSeen: Date.now(), expiresAt: value === 'offline' ? 0 : Date.now() + 90_000 };
    savePresence();
    return { presence: publicPresence(uid) };
  }
  function dmPair(a, b) { return [a, b].sort().join(':'); }
  function dmList(uid) {
    return dms.filter((d) => d.members.includes(uid)).map((d) => {
      const otherId = d.members.find((x) => x !== uid), other = users.get(otherId);
      if (!other) return null;
      const last = d.messages[d.messages.length - 1];
      return { id: d.id, person: { ...person(other), presence: publicPresence(otherId) }, lastMessage: last ? { text: last.text, ts: last.ts, mine: last.by === uid } : null, unread: d.messages.filter((m) => m.by !== uid && !m.readBy?.includes(uid)).length };
    }).filter(Boolean).sort((a, b) => (b.lastMessage?.ts || 0) - (a.lastMessage?.ts || 0));
  }
  function getDm(uid, id) {
    const d = dms.find((x) => x.id === id && x.members.includes(uid));
    if (!d) return fail('Conversa não encontrada.', 404);
    const otherId = d.members.find((x) => x !== uid), other = users.get(otherId);
    if (!other) return fail('Esta conta não está mais disponível.', 404);
    for (const m of d.messages) if (m.by !== uid) { m.readBy ||= []; if (!m.readBy.includes(uid)) m.readBy.push(uid); }
    saveDms();
    return { id: d.id, person: { ...person(other), presence: publicPresence(otherId) }, messages: d.messages.slice(-300) };
  }
  function sendDm(uid, id, text) {
    const d = dms.find((x) => x.id === id && x.members.includes(uid));
    if (!d) return fail('Conversa não encontrada.', 404);
    const body = clip(text, 4000);
    if (!body) return fail('Escreva uma mensagem.');
    if (d.messages.length >= 2000) d.messages.splice(0, d.messages.length - 1999);
    d.messages.push({ id: newId(8), by: uid, text: body, ts: Date.now(), readBy: [uid] });
    saveDms();
    return { ok: true };
  }
  function startDm(uid, targetId) {
    const target = users.get(String(targetId));
    if (!target || target.id === uid || target.hidden) return fail('Pessoa não encontrada.', 404);
    const pair = dmPair(uid, target.id);
    let d = dms.find((x) => x.pair === pair);
    if (!d) { d = { id: newId(8), pair, members: [uid, target.id], messages: [] }; dms.push(d); saveDms(); }
    return { id: d.id };
  }

  // ----- exclusão de conta -----
  function removeUser(uid) {
    for (const room of roomsOf(uid)) {
      const wasOwner = room.members[uid].role === 'owner';
      delete room.members[uid];
      const rest = Object.entries(room.members).sort((a, b) => rank(b[1].role) - rank(a[1].role) || a[1].at - b[1].at);
      if (!rest.length) { drop(room); continue; }
      if (wasOwner) { rest[0][1].role = 'owner'; room.owner = rest[0][0]; }
      save(room);
    }
    setInvites(invites.filter((i) => i.to !== uid && i.from !== uid));
    for (let i = dms.length - 1; i >= 0; i--) if (dms[i].members.includes(uid)) dms.splice(i, 1); saveDms(); delete presence[uid]; savePresence();
    for (const t of [...tickets.values()]) if (t.user === uid) { tickets.delete(t.id); fs.rmSync(path.join(supportDir, `${t.id}.json`), { force: true }); }
    fs.rmSync(path.join(avatarDir, uid), { force: true });
  }

  // ----- rotas (todas exigem login, conferido antes de chegar aqui) -----
  async function handle(req, res, pathname, m, user, url) {
    const uid = user.id;
    const send = (r, status = 200) => (r.error ? sendJson(res, r.status, { error: r.error }) : sendJson(res, status, r));
    const body = (limit) => readJson(req, res, limit);
    const limited = (l) => (l.take(uid).ok ? false : (sendJson(res, 429, { error: 'Muitas ações seguidas. Aguarde um pouco.' }), true));
    let x;

    if (pathname === '/api/presence' && m === 'GET') return sendJson(res, 200, { presence: publicPresence(uid) });
    if (pathname === '/api/presence' && m === 'POST') { const b = await body(1024); if (!b) return; return sendJson(res, 200, setPresence(uid, b.status)); }
    if (pathname === '/api/dm' && m === 'GET') return sendJson(res, 200, { conversations: dmList(uid) });
    if (pathname === '/api/dm' && m === 'POST') { const b = await body(1024); if (!b) return; return send(startDm(uid, b.userId), 201); }
    if (pathname.startsWith('/api/dm/')) {
      const dmId = pathname.slice('/api/dm/'.length);
      if (!/^[a-f0-9]{16}$/.test(dmId)) return sendJson(res, 404, { error: 'Conversa não encontrada.' });
      if (m === 'GET') return send(getDm(uid, dmId));
      if (m === 'POST') { const b = await body(8192); if (!b) return; if (limited(dmLimiter)) return; return send(sendDm(uid, dmId, b.text)); }
    }
    if (pathname === '/api/users/search' && m === 'GET') { if (limited(L.search)) return; return sendJson(res, 200, { users: search(uid, url.searchParams.get('q') || '') }); }
    if (pathname === '/api/avatar' && m === 'POST') { const b = await body(3.2 * 1024 * 1024); if (!b) return; return send(setAvatar(user, Buffer.from(String(b.data || ''), 'base64'))); }
    if (pathname === '/api/avatar' && m === 'DELETE') return send(removeAvatar(user));
    if (pathname === '/api/banner' && m === 'POST') { const b = await body(4.5 * 1024 * 1024); if (!b) return; return send(setBanner(user, Buffer.from(String(b.data || ''), 'base64'))); }
    if (pathname === '/api/banner' && m === 'DELETE') return send(removeBanner(user));
    if ((x = pathname.match(/^\/api\/banner\/([a-f0-9]{16})$/)) && m === 'GET') return serveBanner(x[1], res);
    if (pathname === '/api/profile/extra' && m === 'POST') { const b = await body(2048); if (!b) return; return send(setExtra(user, b)); }
    if ((x = pathname.match(/^\/api\/users\/([a-f0-9]{16})\/profile$/)) && m === 'GET') { const u = users.get(x[1]); return u ? sendJson(res, 200, { profile: fullProfile(u) }) : sendJson(res, 404, { error: 'Conta não encontrada.' }); }
    if ((x = pathname.match(/^\/api\/avatar\/([a-f0-9]{16})$/)) && m === 'GET') return serveAvatar(x[1], res);
    if (pathname === '/api/discoverable' && m === 'POST') { const b = await body(1024); if (!b) return; user.hidden = !b.on; users.save(user); return sendJson(res, 200, { ok: true }); }

    if (pathname === '/api/notifications' && m === 'GET') { const s = listTickets(user); return sendJson(res, 200, { invites: myInvites(uid), support: s.tickets.filter((t) => t.unread).length, mentions: myInbox(uid), calls: activeRings(uid) }); }
    if (pathname === '/api/notifications/seen' && m === 'POST') { const b = await body(2048); if (!b) return; const ids = new Set((Array.isArray(b.ids) ? b.ids : []).map(String)); if (inbox[uid]) { inbox[uid] = inbox[uid].filter((n) => !ids.has(n.id)); saveInbox(); } return sendJson(res, 200, { ok: true }); }
    if (pathname === '/api/calls/ring' && m === 'POST') { const b = await body(1024); if (!b) return; return send(ring(uid, b.key, b.title)); }
    if (pathname === '/api/calls/ring/dismiss' && m === 'POST') { const b = await body(1024); if (!b) return; const r = rings.get(String(b.key)); if (r) r.gone.add(uid); return sendJson(res, 200, { ok: true }); }
    if (pathname === '/api/invites' && m === 'GET') return sendJson(res, 200, { invites: myInvites(uid) });
    if ((x = pathname.match(/^\/api\/invites\/([a-f0-9]{16})$/)) && m === 'POST') { const b = await body(1024); if (!b) return; return send(answerInvite(uid, x[1], b.accept === true)); }

    if (pathname === '/api/rooms' && m === 'GET') { migrate(uid); return sendJson(res, 200, { rooms: roomsOf(uid).map((r) => summary(r, uid)), invites: myInvites(uid).length }); }
    if (pathname === '/api/rooms' && m === 'POST') { const b = await body(4096); if (!b) return; const r = createRoom(uid, { name: b.name, desc: b.desc, color: b.color, template: b.template }); return send(r.error ? r : { id: r.room.id }, 201); }

    if ((x = pathname.match(/^\/api\/rooms\/([\w-]{1,40})(?:\/(.*))?$/))) {
      const id = x[1], rest = x[2] || ''; let y;
      if (!rest) {
        if (m === 'GET') { const r = need(uid, id); if (r.error) return send(r); if (Number(url.searchParams.get('rev')) === r.room.rev && url.searchParams.get('channel')) return sendJson(res, 200, { unchanged: true }); return send(view(uid, id, url.searchParams.get('channel'))); }
        if (m === 'POST') { const b = await body(1.5 * 1024 * 1024); if (!b) return; return send(updateRoom(uid, id, b)); }
        if (m === 'DELETE') return send(removeRoom(uid, id));
      }
      if ((y = rest.match(/^files\/([a-f0-9]{16})$/)) && (m === 'GET' || m === 'HEAD')) {
        const r = need(uid, id); if (r.error) return send(r);
        const p = r.room.posts.find((q) => q.id === y[1] && q.file); if (!p) return sendJson(res, 404, { error: 'Arquivo não encontrado.' });
        return files.serve(p.by, p.file, res, url.searchParams.has('baixar'));
      }
      if (rest === 'perms' && m === 'POST') { const b = await body(4096); if (!b) return; return send(setPerms(uid, id, b.perms)); }
      if (rest === 'transfer' && m === 'POST') { const b = await body(1024); if (!b) return; return send(transfer(uid, id, String(b.userId))); }
      if (rest === 'invites' && m === 'POST') { const b = await body(1024); if (!b) return; if (limited(L.invite)) return; return send(invite(uid, id, b.userId), 201); }
      if ((y = rest.match(/^invites\/([a-f0-9]{16})$/)) && m === 'DELETE') return send(cancelInvite(uid, id, y[1]));
      if ((y = rest.match(/^members\/([a-f0-9]{16})$/))) {
        if (m === 'POST') { const b = await body(1024); if (!b) return; return send(setRole(uid, id, y[1], b.role)); }
        if (m === 'DELETE') return send(removeMember(uid, id, y[1]));
      }
      if (rest === 'channels' && m === 'POST') { const b = await body(4096); if (!b) return; return send(saveChannel(uid, id, '', b), 201); }
      if ((y = rest.match(/^channels\/([\w-]{1,40})$/))) {
        if (m === 'POST') { const b = await body(4096); if (!b) return; return send(saveChannel(uid, id, y[1], b)); }
        if (m === 'DELETE') return send(removeChannel(uid, id, y[1]));
      }
      if ((y = rest.match(/^channels\/([\w-]{1,40})\/posts$/)) && m === 'POST') { const b = await body(16 * 1024); if (!b) return; if (limited(L.post)) return; return send(post(uid, id, y[1], b), 201); }
      if ((y = rest.match(/^posts\/([a-f0-9]{16})$/))) {
        if (m === 'POST') { const b = await body(1024); if (!b) return; return send(updatePost(uid, id, y[1], b)); }
        if (m === 'DELETE') return send(removePost(uid, id, y[1]));
      }
    }

    if (pathname === '/api/support' && m === 'GET') return sendJson(res, 200, { ...listTickets(user), categories: CATEGORIES });
    if (pathname === '/api/support' && m === 'POST') { const b = await body(16 * 1024); if (!b) return; if (limited(L.ticket)) return; return send(openTicket(user, b), 201); }
    if ((x = pathname.match(/^\/api\/support\/([a-f0-9]{12})(?:\/(reply|resolve|read))?$/)) && m === 'POST') {
      const b = await body(16 * 1024); if (!b) return;
      return send(x[2] === 'reply' || !x[2] ? replyTicket(user, x[1], b.text) : ticketAction(user, x[1], x[2]));
    }
    return sendJson(res, 404, { error: 'Não encontrado.' });
  }

  const matches = (p) => /^\/api\/(users|avatar|banner|profile\/extra|calls\/ring|discoverable|notifications|invites|rooms|support|dm|presence)(\/|$)/.test(p);

  // Atalhos usados pela Nairbo IA (mesmas regras de permissão da tela).
  const ai = {
    list(uid) { migrate(uid); return roomsOf(uid); },
    create(uid, b) { const r = createRoom(uid, b); return r.error ? r : { room: r.room }; },
    find(uid, name) { migrate(uid); return roomsOf(uid).find((r) => norm(r.name) === norm(name)) || null; },
    addChannel(uid, roomId, c) { return saveChannel(uid, roomId, '', c); },
    publish(uid, roomId, channelId, text) { return post(uid, roomId, channelId, { text }, { bot: true, botName: 'Scup' }); },
    botRooms(uid) { return roomsOf(uid).map((r) => ({ id: r.id, name: r.name, role: roleOf(r, uid), channels: r.channels.map((c) => ({ id: c.id, name: c.name, kind: c.kind })) })); },
    botPublish(uid, roomId, channelId, text, botName, botVerified, botBusiness, botAvatar) { return post(uid, roomId, channelId, { text }, { bot: true, botName, botVerified, botBusiness, botAvatar }); },
    botInvite(uid, roomId, targetUserId) { return invite(uid, roomId, targetUserId); },
    canInRoom(uid, roomId, permission) { const room=rooms.get(roomId); return Boolean(room && can(room,uid,permission)); },
  };

  // Chamadas: a chave é "sala" ou "sala-canal". Só membros entram; com canal, ele precisa existir e ser de voz.
  function callAccess(uid, key) {
    const m = /^([a-f0-9]{16})(?:-([a-f0-9]{12}))?$/.exec(String(key || '')); if (!m) return null;
    const room = rooms.get(m[1]); if (!room || !room.members[uid]) return null;
    if (m[2]) { const c = room.channels.find((x) => x.id === m[2]); if (!c || c.kind !== 'voz') return null; }
    return { room, label: room.name };
  }
  const profile = (uid) => { const u = users.get(uid); return u ? person(u) : null; };
  return { handle, matches, removeUser, avatarUrl, isSupport, ai, callAccess, profile };
}

module.exports = { createSocial, PERMS, TEMPLATES };
