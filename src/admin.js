'use strict';
const fs = require('node:fs');
const path = require('node:path');
const { ensureDir, readJsonFile, writeJsonAtomic, newId } = require('./util');

const PERMISSIONS = ['overview', 'users', 'servers', 'verifications', 'admins', 'settings', 'audit'];
const SUPER_EMAIL = 'guein1488@gmail.com';

function createAdminStore(dataDir, env = process.env) {
  const dir = path.join(dataDir, 'admin');
  ensureDir(dir);
  const file = path.join(dir, 'state.json');
  let state = readJsonFile(file) || { admins: {}, bans: {}, servers: {}, settings: {}, audit: [] };
  if (!state || typeof state !== 'object' || Array.isArray(state)) state = { admins: {}, bans: {}, servers: {}, settings: {}, audit: [] };
  for (const key of ['admins', 'bans', 'servers', 'settings']) if (!state[key] || typeof state[key] !== 'object') state[key] = {};
  if (!Array.isArray(state.audit)) state.audit = [];
  const save = () => writeJsonAtomic(file, state);
  const superEmail = String(env.NAIRBO_SUPER_ADMIN_EMAIL || SUPER_EMAIL).trim().toLowerCase();
  const isSuper = (user) => Boolean(user && String(user.email || '').toLowerCase() === superEmail);
  const permissionsFor = (user) => {
    if (isSuper(user)) return [...PERMISSIONS];
    const entry = user && state.admins[user.id];
    return entry && Array.isArray(entry.permissions) ? entry.permissions.filter((p) => PERMISSIONS.includes(p)) : [];
  };
  const has = (user, permission) => permissionsFor(user).includes(permission);
  const isAdmin = (user) => isSuper(user) || permissionsFor(user).length > 0;
  function audit(actor, action, target, details = {}) {
    state.audit.unshift({ id: newId(8), at: Date.now(), actor: actor ? { id: actor.id, email: actor.email || '' } : null, action: String(action).slice(0, 80), target: String(target || '').slice(0, 120), details });
    state.audit = state.audit.slice(0, 500);
    save();
  }
  return {
    permissions: PERMISSIONS,
    superEmail,
    isSuper,
    isAdmin,
    has,
    permissionsFor,
    isBanned: (email) => Boolean(email && state.bans[String(email).toLowerCase()]),
    ban(email, reason, actor) { const key = String(email || '').trim().toLowerCase(); if (!key || key === superEmail) return false; state.bans[key] = { reason: String(reason || '').slice(0, 240), at: Date.now() }; audit(actor, 'user.ban', key); return true; },
    unban(email, actor) { const key = String(email || '').trim().toLowerCase(); if (!state.bans[key]) return false; delete state.bans[key]; audit(actor, 'user.unban', key); return true; },
    grant(userId, permissions, actor) {
      if (!userId || !Array.isArray(permissions)) return false;
      const clean = [...new Set(permissions.filter((p) => PERMISSIONS.includes(p)))];
      state.admins[userId] = { permissions: clean, grantedAt: Date.now(), grantedBy: actor.id };
      audit(actor, 'admin.grant', userId, { permissions: clean }); return true;
    },
    revoke(userId, actor) { if (!state.admins[userId]) return false; delete state.admins[userId]; audit(actor, 'admin.revoke', userId); return true; },
    setVerified(user, verified, actor) { user.verifiedBadge = Boolean(verified); audit(actor, 'user.verification', user.id, { verified: user.verifiedBadge }); },
    listBans: () => Object.entries(state.bans).map(([email, info]) => ({ email, ...info })),
    listAdmins: () => Object.entries(state.admins).map(([id, entry]) => ({ id, ...entry })),
    listAudit: (limit = 100) => state.audit.slice(0, Math.max(1, Math.min(200, limit))),
    summary: () => ({ usersBanned: Object.keys(state.bans).length, delegatedAdmins: Object.keys(state.admins).length, servers: Object.keys(state.servers).length }),
  };
}

module.exports = { createAdminStore, PERMISSIONS, SUPER_EMAIL };
