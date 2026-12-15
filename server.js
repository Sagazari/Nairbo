'use strict';
// Lê o arquivo .env (se existir) antes de montar a configuração.
try { process.loadEnvFile(require('node:path').join(__dirname, '.env')); } catch { /* sem .env */ }
const { createServer, loadConfig } = require('./src/server');
const cfg = loadConfig();
const server = createServer(cfg);
server.listen(cfg.port, () => console.log(`Nairbo no ar na porta ${cfg.port}`));
const stop = () => server.close(() => process.exit(0));
process.on('SIGTERM', stop); process.on('SIGINT', stop);
