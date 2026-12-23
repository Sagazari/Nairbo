'use strict';
const fs = require('node:fs');
const path = require('node:path');
const { writeJsonAtomic, readJsonFile, ensureDir, newId } = require('./util');

const SUPER_ADMIN_EMAIL = 'guein1488@gmail.com';
const PERMISSIONS = ['users.read','users.ban','users.verify','plans.manage','admins.manage','servers.manage','settings.manage','audit.read'];
const PLANS = ['free','personal','business','enterprise'];
const DEFAULTS = () => ({ superAdminId: '', admins: {}, users: {}, servers: [], settings: {}, audit: [], kiwifyEvents: {}, paymentProofs: [] });

function createAdminStore(dataDir, users) {
  const dir = path.join(dataDir, 'admin'); ensureDir(dir);
  const proofsDir = path.join(dir, 'payment-proofs'); ensureDir(proofsDir);
  const file = path.join(dir, 'state.json');
  let state = readJsonFile(file, null) || DEFAULTS();
  for (const k of Object.keys(DEFAULTS())) if (!state[k]) state[k] = DEFAULTS()[k];
  const save = () => writeJsonAtomic(file, state);
  const isSuper = (u) => { if (!u) return false; if (state.superAdminId && state.superAdminId === u.id) return true; if (String(u.email || '').toLowerCase() !== SUPER_ADMIN_EMAIL || !u.emailVerified) return false; state.superAdminId = u.id; save(); return true; };
  const adminRecord = (u) => state.admins[u.id] || null;
  const banInfo = (u) => {
    const item = state.users[u && u.id] || {};
    const until = Number(item.banUntil || 0);
    const active = Boolean(item.banned && (!until || until > Date.now()));
    return { active, reason: active ? String(item.banReason || 'Violação dos Termos de Uso ou das regras da comunidade.').slice(0, 500) : '', bannedAt: active ? item.bannedAt || null : null, banUntil: active ? (until || null) : null, permanent: active && !until };
  };
  const isBanned = (u) => banInfo(u).active;
  const permissionsFor = (u) => isSuper(u) ? [...PERMISSIONS] : (adminRecord(u)?.permissions || []);
  const isAdmin = (u) => isSuper(u) || Boolean(adminRecord(u));
  const can = (u, permission) => isSuper(u) || permissionsFor(u).includes(permission);
  function audit(actor, action, target, detail = '') {
    state.audit.unshift({ id: newId(8), actor: actor.email || actor.name || actor.id, action, target: String(target || ''), detail: String(detail).slice(0, 240), ts: Date.now() });
    state.audit = state.audit.slice(0, 1000); save();
  }
  function snapshot(u) {
    const superAdmin = isSuper(u);
    if (!isAdmin(u)) return { allowed: false };
    const people = can(u,'users.read') ? users.all().map(x => ({
      id:x.id,name:x.name,email:x.email||'',emailVerified:Boolean(x.emailVerified),
      banned:isBanned(x),banReason:banInfo(x).reason,banUntil:banInfo(x).banUntil,verified:Boolean(state.users[x.id]?.verified),premium:Boolean(state.users[x.id]?.premium),plan:PLANS.includes(state.users[x.id]?.plan) && (!state.users[x.id]?.planExpiresAt || state.users[x.id].planExpiresAt > Date.now()) ? state.users[x.id].plan : 'free',planExpiresAt:state.users[x.id]?.planExpiresAt||null,
      admin:Boolean(state.admins[x.id]),superAdmin:isSuper(x),createdAt:x.createdAt
    })) : [];
    return {
      allowed:true, superAdmin, permissions:permissionsFor(u),
      stats:{ users:users.count(), banned:people.filter(x=>x.banned).length, verified:people.filter(x=>x.verified).length, admins:Object.keys(state.admins).length },
      users:people,
      admins:superAdmin ? Object.entries(state.admins).map(([id,a])=>({id,user:users.get(id)?.name||'Conta indisponível',email:users.get(id)?.email||'',permissions:a.permissions||[]})) : [],
      servers:can(u,'servers.manage') ? state.servers : [],
      settings:can(u,'settings.manage') ? state.settings : {},
      audit:can(u,'audit.read') ? state.audit.slice(0,200) : [],
      paymentProofs:can(u,'plans.manage') ? state.paymentProofs.map(({ file: storedFile, ...proof }) => proof) : []
    };
  }

  function applyKiwifyEvent(payload, plan, kind) {
    const orderId = String(payload.order_id || '').trim();
    const eventType = String(payload.webhook_event_type || payload.order_status || '').trim().toLowerCase();
    const customerEmail = String(payload.Customer?.email || payload.customer?.email || '').trim().toLowerCase();
    const subscriptionId = String(payload.subscription_id || payload.Subscription?.id || '').trim();
    if (!orderId && !subscriptionId) return { status: 400, error: 'Evento Kiwify sem identificador.' };
    if (!customerEmail) return { status: 422, error: 'O webhook não trouxe o e-mail do comprador.' };
    const targetUser = users.byEmail(customerEmail);
    if (!targetUser) return { status: 404, error: 'Não existe uma conta Nairbo com o e-mail informado na compra.' };
    const eventKey = (orderId || subscriptionId) + ':' + eventType;
    if (state.kiwifyEvents[eventKey]) return { status: 200, ok: true, duplicate: true };
    const current = state.users[targetUser.id] || {};
    const now = Date.now();
    if (kind === 'approved') {
      if (!PLANS.includes(plan) || plan === 'free') return { status: 422, error: 'Não foi possível identificar o plano comprado.' };
      const accessUntilRaw = payload.Subscription?.customer_access?.access_until || payload.Subscription?.next_payment || null;
      const accessUntil = accessUntilRaw ? Date.parse(accessUntilRaw) : NaN;
      state.users[targetUser.id] = {
        ...current, plan, premium: true, planSource: 'kiwify',
        kiwifyOrderId: orderId || current.kiwifyOrderId || '',
        kiwifySubscriptionId: subscriptionId || current.kiwifySubscriptionId || '',
        planExpiresAt: Number.isFinite(accessUntil) ? accessUntil : null,
        planUpdatedAt: now
      };
    } else if (kind === 'revoked') {
      if (current.planSource === 'kiwify' && (!orderId || current.kiwifyOrderId === orderId || (subscriptionId && current.kiwifySubscriptionId === subscriptionId))) {
        state.users[targetUser.id] = { ...current, plan: 'free', premium: false, planSource: 'kiwify', planExpiresAt: null, kiwifyRevokedAt: now };
      }
    } else if (kind === 'canceled' || kind === 'late') {
      if (current.planSource === 'kiwify' && subscriptionId && current.kiwifySubscriptionId === subscriptionId) {
        const accessUntilRaw = payload.Subscription?.customer_access?.access_until || null;
        const accessUntil = accessUntilRaw ? Date.parse(accessUntilRaw) : NaN;
        state.users[targetUser.id] = {
          ...current,
          planExpiresAt: Number.isFinite(accessUntil) && accessUntil > now ? accessUntil : now,
          planUpdatedAt: now
        };
      }
    } else {
      return { status: 400, error: 'Evento Kiwify não suportado.' };
    }
    state.kiwifyEvents[eventKey] = { userId: targetUser.id, kind, at: now };
    const eventKeys = Object.keys(state.kiwifyEvents);
    if (eventKeys.length > 5000) for (const key of eventKeys.slice(0, eventKeys.length - 5000)) delete state.kiwifyEvents[key];
    audit({ email: 'Kiwify' }, 'kiwify_' + kind, targetUser.id, orderId || subscriptionId);
    return { status: 200, ok: true, duplicate: false };
  }

  function submitPaymentProof(user, body) {
    const plan = String(body.plan || '');
    const mimeType = String(body.mimeType || '').toLowerCase();
    const data = String(body.data || '').replace(/^data:[^,]+,/, '');
    const allowed = ['image/jpeg','image/png','image/webp','application/pdf'];
    if (!['personal','business','enterprise'].includes(plan)) return { status: 400, error: 'Selecione um plano válido.' };
    if (!allowed.includes(mimeType)) return { status: 400, error: 'Envie um comprovante JPG, PNG, WEBP ou PDF.' };
    if (!data || data.length > 2_800_000 || !/^[A-Za-z0-9+/=]+$/.test(data)) return { status: 400, error: 'O comprovante está vazio ou ultrapassa 2 MB.' };
    const bytes = Buffer.from(data, 'base64');
    const validFile = mimeType === 'image/jpeg' ? bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff
      : mimeType === 'image/png' ? bytes.subarray(0,4).toString('hex') === '89504e47'
      : mimeType === 'image/webp' ? bytes.subarray(0,4).toString() === 'RIFF' && bytes.subarray(8,12).toString() === 'WEBP'
      : bytes.subarray(0,5).toString() === '%PDF-';
    if (!validFile) return { status: 400, error: 'O arquivo não corresponde ao formato informado.' };
    const id = newId(16);
    const extension = { 'image/jpeg':'.jpg', 'image/png':'.png', 'image/webp':'.webp', 'application/pdf':'.pdf' }[mimeType];
    const storedFile = id + extension;
    try { fs.writeFileSync(path.join(proofsDir, storedFile), bytes, { flag: 'wx', mode: 0o600 }); }
    catch { return { status: 500, error: 'Não consegui armazenar o comprovante com segurança.' }; }
    const proof = {
      id, file: storedFile, userId: user.id, name: String(user.name || '').slice(0,80),
      email: String(user.email || '').slice(0,120), plan,
      amount: body.amount !== null && body.amount !== undefined && body.amount !== '' && Number.isFinite(Number(body.amount)) ? Math.max(0, Math.min(Number(body.amount), 1_000_000)) : null,
      transactionId: String(body.transactionId || '').trim().slice(0,100),
      payerName: String(body.payerName || user.name || '').trim().slice(0,100),
      filename: String(body.filename || 'comprovante').replace(/[^\w. -]/g,'').slice(0,100),
      mimeType, status: 'pending', createdAt: Date.now()
    };
    state.paymentProofs.unshift(proof);
    const removed = state.paymentProofs.splice(200);
    for (const old of removed) { try { fs.unlinkSync(path.join(proofsDir, path.basename(old.file || ''))); } catch { /* arquivo já removido */ } }
    audit({ email: user.email || user.name }, 'pix_proof_submitted', proof.id, plan);
    return { status: 201, ok: true, id: proof.id };
  }
  function paymentProof(actor, id) {
    if (!can(actor,'plans.manage')) return { status: 403, error: 'Sem permissão para consultar comprovantes.' };
    const proof = state.paymentProofs.find((item) => item.id === id);
    if (!proof) return { status: 404, error: 'Comprovante não encontrado.' };
    let data; try { data = fs.readFileSync(path.join(proofsDir, path.basename(proof.file || ''))).toString('base64'); } catch { return { status: 404, error: 'O arquivo do comprovante não está disponível.' }; }
    return { status: 200, dataUrl: 'data:' + proof.mimeType + ';base64,' + data, filename: proof.filename, mimeType: proof.mimeType };
  }

  function act(actor, body) {
    const action=String(body.action||''), target=String(body.userId||'');
    if (action==='ban'||action==='unban') {
      if (!can(actor,'users.ban')) return {status:403,error:'Sem permissão para gerenciar banimentos.'};
      const targetUser=users.get(target); if(!targetUser) return {status:404,error:'Conta não encontrada.'};
      if(isSuper(targetUser)) return {status:403,error:'O Super Admin não pode ser banido.'};
      state.users[target] ||= {};
      if (action === 'ban') {
        const days = Number(body.durationDays || 0);
        if (!Number.isInteger(days) || days < 0 || days > 3650) return {status:400,error:'Prazo de banimento inválido.'};
        state.users[target].banned = true;
        state.users[target].bannedAt = Date.now();
        state.users[target].banReason = String(body.reason || '').trim().slice(0,500) || 'Violação dos Termos de Uso ou das regras da comunidade.';
        state.users[target].banUntil = days ? Date.now() + days * 86400000 : null;
        targetUser.sessionVersion=(targetUser.sessionVersion||0)+1;users.save(targetUser);
      } else {
        state.users[target].banned = false;
        delete state.users[target].banReason; delete state.users[target].banUntil;
      }
      audit(actor,action,target,targetUser.email||target+(state.users[target].banReason?' · '+state.users[target].banReason:'')); return {status:200,ok:true};
    }
    if(action==='verify'||action==='unverify'){
      if(!can(actor,'users.verify')) return {status:403,error:'Sem permissão para verificações.'};
      const targetUser=users.get(target); if(!targetUser) return {status:404,error:'Conta não encontrada.'};
      state.users[target] ||= {}; state.users[target].verified=action==='verify'; audit(actor,action,target,targetUser.email||target); return {status:200,ok:true};
    }
    if(action==='premium'||action==='unpremium'){
      if(!can(actor,'users.verify')) return {status:403,error:'Sem permissão para conceder Premium.'};
      const targetUser=users.get(target); if(!targetUser) return {status:404,error:'Conta não encontrada.'};
      state.users[target] ||= {}; state.users[target].premium=action==='premium'; audit(actor,action,target,targetUser.email||target); return {status:200,ok:true};
    }
    if(action==='payment_proof_approve' || action==='payment_proof_reject') {
      if (!can(actor,'plans.manage')) return {status:403,error:'Sem permissão para revisar comprovantes.'};
      const proof = state.paymentProofs.find((item) => item.id === String(body.proofId || ''));
      if (!proof) return {status:404,error:'Comprovante não encontrado.'};
      if (proof.status !== 'pending') return {status:409,error:'Este comprovante já foi analisado.'};
      const targetUser = users.get(proof.userId);
      if (!targetUser) return {status:404,error:'A conta do comprador não existe mais.'};
      if (action === 'payment_proof_approve') {
        const now = Date.now();
        state.users[proof.userId] = { ...(state.users[proof.userId] || {}), plan: proof.plan, premium: true, planSource: 'pix', planExpiresAt: now + 30 * 24 * 60 * 60 * 1000, planUpdatedAt: now };
        proof.status = 'approved'; proof.reviewedAt = now; proof.reviewedBy = actor.email || actor.id;
      } else {
        proof.status = 'rejected'; proof.reviewedAt = Date.now(); proof.reviewedBy = actor.email || actor.id;
        proof.reason = String(body.reason || '').trim().slice(0,240);
      }
      audit(actor, action, proof.userId, proof.plan + ' · ' + proof.id);
      return {status:200,ok:true};
    }
    if(action==='plan_set'){
      if(!can(actor,'plans.manage')) return {status:403,error:'Sem permissão para gerenciar planos.'};
      const targetUser=users.get(target); if(!targetUser) return {status:404,error:'Conta não encontrada.'};
      const plan=String(body.plan||''); if(!PLANS.includes(plan)) return {status:400,error:'Plano inválido.'};
      state.users[target] ||= {}; state.users[target].plan=plan; state.users[target].premium=plan!=='free'; state.users[target].planSource='admin'; state.users[target].planExpiresAt=null; delete state.users[target].kiwifyOrderId; delete state.users[target].kiwifySubscriptionId;
      audit(actor,'plan_set',target,plan); return {status:200,ok:true};
    }
    if(action==='grant_admin'||action==='revoke_admin'){
      if(!isSuper(actor)) return {status:403,error:'Somente o Super Admin pode autorizar ou remover administradores.'};
      const targetUser=users.get(target); if(!targetUser) return {status:404,error:'Conta não encontrada.'};
      if(isSuper(targetUser)) return {status:403,error:'Os privilégios do Super Admin são permanentes.'};
      if(action==='grant_admin'){
        const permissions=Array.isArray(body.permissions)?body.permissions.filter(p=>PERMISSIONS.includes(p)):[];
        state.admins[target]={permissions:[...new Set(permissions)],createdAt:Date.now(),createdBy:actor.id};
      } else delete state.admins[target];
      audit(actor,action,target,(state.admins[target]?.permissions||[]).join(', ')); return {status:200,ok:true};
    }
    if(action==='server_save'){
      if(!can(actor,'servers.manage')) return {status:403,error:'Sem permissão para gerenciar servidores.'};
      const name=String(body.name||'').trim().slice(0,80), id=String(body.serverId||'');
      if(!name) return {status:400,error:'Informe o nome do servidor.'};
      if(id){const item=state.servers.find(x=>x.id===id);if(!item)return {status:404,error:'Servidor não encontrado.'};item.name=name;item.status=body.status==='paused'?'paused':'active';}
      else state.servers.push({id:newId(8),name,status:'active',createdAt:Date.now()});
      audit(actor,'server_save',id||name,name); return {status:200,ok:true};
    }
    if(action==='server_delete'){
      if(!can(actor,'servers.manage')) return {status:403,error:'Sem permissão para gerenciar servidores.'};
      state.servers=state.servers.filter(x=>x.id!==target); audit(actor,'server_delete',target); return {status:200,ok:true};
    }
    return {status:400,error:'Ação administrativa inválida.'};
  }
  const planInfo = (u) => { const item=state.users[u.id]||{}; const active=PLANS.includes(item.plan) && (!item.planExpiresAt || item.planExpiresAt > Date.now()); return { plan:active?item.plan:'free', planExpiresAt:item.planExpiresAt||null, planSource:item.planSource||'admin' }; };
  return { isSuper, isAdmin, can, snapshot, act, applyKiwifyEvent, planInfo, submitPaymentProof, paymentProof, isBanned:(u)=>Boolean(state.users[u.id]?.banned), isVerified:(u)=>Boolean(state.users[u.id]?.verified), isPremium:(u)=>{const item=state.users[u.id]||{};if(item.verified)return true;const active=(!item.planExpiresAt||item.planExpiresAt>Date.now())&&['personal','business','enterprise'].includes(item.plan);return (item.planSource==='kiwify'||item.planSource==='pix')?active:Boolean(item.premium||active)}, audit };
}
module.exports={createAdminStore,PERMISSIONS,PLANS,SUPER_ADMIN_EMAIL};
