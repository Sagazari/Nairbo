'use strict';
const { createServer, loadConfig } = require('./src/server');
const cfg = loadConfig();
const server = createServer(cfg);
server.listen(cfg.port, () => console.log(`Nairbo no ar na porta ${cfg.port}`));
const stop = () => server.close(() => process.exit(0));
process.on('SIGTERM', stop); process.on('SIGINT', stop);
