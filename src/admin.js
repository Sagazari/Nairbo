'use strict';
const fs = require('node:fs');
const path = require('node:path');
const { writeJsonAtomic, readJsonFile, ensureDir, newId } = require('./util');

const SUPER_ADMIN_EMAIL = 'guein1488@gmail.com';
const PERMISSIONS = ['users.read','users.ban','users.verify','plans.manage','admins.manage','servers.manage','settings.manage','audit.read'];
const PLANS = ['free','personal','business','enterprise'];
const DEFAULTS = () => ({ superAdminId: '', admins: {}, users: {}, servers: [], settings: {}, audit: [], kiwifyEvents: {} });

function createAdminStore(dataDir, users) {
  const dir = path.join(dataDir, 'admin'); ensureDir(dir);
  const file = path.join(dir, 'state.json');
  let state = readJsonFile(file, null) || DEFAULTS();
  for (const k of Object.keys(DEFAULTS())) if (!state[k]) state[k] = DEFAULTS()[k];
  const save = () => writeJsonAtomic(file, state);
  const isSuper = (u) => { if (!u) return false; if (state.superAdminId && state.superAdminId === u.id) return true; if (String(u.email || '').toLowerCase() !== SUPER_ADMIN_EMAIL || !u.emailVerified) return false; state.superAdminId = u.id; save(); return true; };
  const adminRecord = (u) => state.admins[u.id] || null;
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
      banned:Boolean(state.users[x.id]?.banned),verified:Boolean(state.users[x.id]?.verified),premium:Boolean(state.users[x.id]?.premium),plan:PLANS.includes(state.users[x.id]?.plan) && (!state.users[x.id]?.planExpiresAt || state.users[x.id].planExpiresAt > Date.now()) ? state.users[x.id].plan : 'free',planExpiresAt:state.users[x.id]?.planExpiresAt||null,
      admin:Boolean(state.admins[x.id]),superAdmin:isSuper(x),createdAt:x.createdAt
    })) : [];
    return {
      allowed:true, superAdmin, permissions:permissionsFor(u),
      stats:{ users:users.count(), banned:people.filter(x=>x.banned).length, verified:people.filter(x=>x.verified).length, admins:Object.keys(state.admins).length },
      users:people,
      admins:superAdmin ? Object.entries(state.admins).map(([id,a])=>({id,user:users.get(id)?.name||'Conta indisponível',email:users.get(id)?.email||'',permissions:a.permissions||[]})) : [],
      servers:can(u,'servers.manage') ? state.servers : [],
      settings:can(u,'settings.manage') ? state.settings : {},
      audit:can(u,'audit.read') ? state.audit.slice(0,200) : []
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

  function act(actor, body) {
    const action=String(body.action||''), target=String(body.userId||'');
    if (action==='ban'||action==='unban') {
      if (!can(actor,'users.ban')) return {status:403,error:'Sem permissão para gerenciar banimentos.'};
      const targetUser=users.get(target); if(!targetUser) return {status:404,error:'Conta não encontrada.'};
      if(isSuper(targetUser)) return {status:403,error:'O Super Admin não pode ser banido.'};
      state.users[target] ||= {}; state.users[target].banned=action==='ban'; state.users[target].bannedAt=action==='ban'?Date.now():0;
      if(action==='ban'){targetUser.sessionVersion=(targetUser.sessionVersion||0)+1;users.save(targetUser);}
      audit(actor,action,target,targetUser.email||target); return {status:200,ok:true};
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
  return { isSuper, isAdmin, can, snapshot, act, applyKiwifyEvent, planInfo, isBanned:(u)=>Boolean(state.users[u.id]?.banned), isVerified:(u)=>Boolean(state.users[u.id]?.verified), isPremium:(u)=>{const item=state.users[u.id]||{};if(item.verified)return true;const active=(!item.planExpiresAt||item.planExpiresAt>Date.now())&&['personal','business','enterprise'].includes(item.plan);return item.planSource==='kiwify'?active:Boolean(item.premium||active)}, audit };
}
module.exports={createAdminStore,PERMISSIONS,PLANS,SUPER_ADMIN_EMAIL};
