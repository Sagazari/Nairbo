'use strict';
// Contagem simples, sem cookies e sem dados pessoais: visitas à página inicial e cadastros por dia.
const path = require('node:path');
const { readJsonFile, writeJsonAtomic, ensureDir } = require('./util');

function createStats(dataDir) {
  ensureDir(dataDir);
  const file = path.join(dataDir, 'stats.json');
  const visits = readJsonFile(file) || {};
  const day = (t = Date.now()) => new Date(t - 3 * 3600_000).toISOString().slice(0, 10); // horário de Brasília
  let timer = null;
  return {
    visit() {
      visits[day()] = (visits[day()] || 0) + 1;
      if (!timer) { timer = setTimeout(() => { timer = null; writeJsonAtomic(file, visits); }, 5000); timer.unref(); }
    },
    summary(users) {
      const signups = {};
      for (const u of users) { const d = day(u.createdAt); signups[d] = (signups[d] || 0) + 1; }
      const days = Array.from({ length: 30 }, (_, i) => day(Date.now() - i * 86_400_000));
      return { totalUsers: users.length, last30Days: days.map((d) => ({ day: d, visits: visits[d] || 0, signups: signups[d] || 0 })) };
    },
  };
}
module.exports = { createStats };
