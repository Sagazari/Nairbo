#!/usr/bin/env node
'use strict';
// Local stdio-to-HTTP bridge for the official Rustudio MCP process.
// Bind only to loopback. Never expose this port on a LAN/public interface.
const http = require('node:http');
const { spawn } = require('node:child_process');
const { randomBytes, timingSafeEqual } = require('node:crypto');
const PORT = Number(process.env.RUSTUDIO_BRIDGE_PORT || 47831);
const TOKEN = process.env.RUSTUDIO_BRIDGE_TOKEN || randomBytes(32).toString('base64url');
const ORIGIN = process.env.NAIRBO_ORIGIN || 'https://nairboo.onrender.com';
const child = spawn(process.env.RUSTUDIO_BIN || 'rustudio', ['mcp'], { stdio: ['pipe','pipe','pipe'] });
let buffer = '';
const pending = new Map();
let seq = 0;
child.stdout.setEncoding('utf8');
child.stdout.on('data', chunk => {
  buffer += chunk;
  for (;;) {
    const i = buffer.indexOf('\n'); if (i < 0) break;
    const line = buffer.slice(0,i).trim(); buffer = buffer.slice(i+1);
    if (!line) continue;
    let msg; try { msg = JSON.parse(line); } catch { continue; }
    const p = pending.get(msg.id); if (p) { pending.delete(msg.id); clearTimeout(p.timer); p.resolve(msg); }
  }
});
child.stderr.on('data', chunk => process.stderr.write('[rustudio] '+chunk));\nchild.on('error', error => { console.error('Não foi possível iniciar rustudio mcp:', error.message); for (const p of pending.values()) { clearTimeout(p.timer); p.reject(error); } pending.clear(); });
child.on('exit', code => { for (const p of pending.values()) { clearTimeout(p.timer); p.reject(new Error('Rustudio MCP encerrou ('+code+').')); } pending.clear(); });
function rpc(payload) {
  const id = payload.id ?? ++seq;
  const request = {...payload,id};
  return new Promise((resolve,reject) => {
    const timer=setTimeout(()=>{pending.delete(id);reject(new Error('Timeout aguardando Rustudio.'));},30000);
    pending.set(id,{resolve,reject,timer});
    child.stdin.write(JSON.stringify(request)+'\n',err=>{if(err){clearTimeout(timer);pending.delete(id);reject(err);}});
  });
}
function send(res,status,data){res.writeHead(status,{'content-type':'application/json; charset=utf-8','cache-control':'no-store','access-control-allow-origin':ORIGIN,'access-control-allow-headers':'authorization,content-type','access-control-allow-methods':'GET,POST,OPTIONS','vary':'Origin'});res.end(JSON.stringify(data));}
function authorized(req){const value=req.headers.authorization||'';const got=Buffer.from(value.replace(/^Bearer\s+/i,''));const want=Buffer.from(TOKEN);return got.length===want.length&&timingSafeEqual(got,want);}
const server=http.createServer(async(req,res)=>{
 if(req.headers.origin && req.headers.origin!==ORIGIN)return send(res,403,{error:'Origin não autorizado.'});
 if(req.method==='OPTIONS')return send(res,204,{});
 if(req.method==='GET'&&req.url==='/health')return send(res,200,{status:'ok',service:'nairbo-rustudio-bridge',rustudio:child.exitCode===null});
 if(!authorized(req))return send(res,401,{error:'Token inválido.'});
 if(req.method!=='POST'||req.url!=='/mcp')return send(res,404,{error:'Rota não encontrada.'});
 let body='';req.on('data',c=>{body+=c;if(body.length>1024*1024)req.destroy();});
 req.on('end',async()=>{try{const payload=JSON.parse(body);if(!payload||typeof payload.method!=='string')throw new Error('JSON-RPC inválido.');const result=await rpc(payload);send(res,200,result);}catch(e){send(res,400,{error:e.message||'Falha no MCP.'});}});
});
server.listen(PORT,'127.0.0.1',()=>{console.log('Nairbo Rustudio bridge em http://127.0.0.1:'+PORT);console.log('RUSTUDIO_BRIDGE_TOKEN='+TOKEN);console.log('Mantenha este token privado.');});
process.on('SIGINT',()=>{server.close();child.kill();process.exit(0);});
process.on('SIGTERM',()=>{server.close();child.kill();process.exit(0);});
