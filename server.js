'use strict';
// Carrega variáveis do .env antes de conectar ao banco.
try { process.loadEnvFile(require('node:path').join(__dirname, '.env')); } catch { /* sem .env */ }
const { createServer, loadConfig } = require('./src/server');
const { createCloud } = require('./src/cloud');

async function start() {
  const cfg = loadConfig();
  const cloud = createCloud(cfg, (entry) => console.log(JSON.stringify({ ts: new Date().toISOString(), ...entry })));
  if (cloud.enabled) {
    // Restaura os arquivos antes de os stores de usuários/dados serem inicializados.
    // Se o banco estiver mal configurado, não inicia em modo silenciosamente não persistente.
    await cloud.restore();
    await cloud.sync();
    console.log('Persistência Supabase conectada.');
  } else {
    console.warn('Supabase não configurado: usando armazenamento local (não durável no Render gratuito).');
  }
  cfg.cloud = cloud;
  const server = createServer(cfg);
  server.listen(cfg.port, () => console.log(`Nairbo no ar na porta ${cfg.port}`));
  const stop = () => server.close(() => process.exit(0));
  process.on('SIGTERM', stop);
  process.on('SIGINT', stop);
}

start().catch((error) => {
  console.error('Falha ao iniciar a Nairbo:', error.message || error);
  process.exit(1);
});
