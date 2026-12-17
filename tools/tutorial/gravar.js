'use strict';
// Grava o tutorial no app de verdade (contas de demonstração) e junta com a narração.
// Uso: NODE_PATH=$(npm root -g) node gravar.js <pasta-da-narração>   (precisa de Playwright e ffmpeg)
const fs = require('node:fs'); const path = require('node:path'); const os = require('node:os');
const { execFileSync } = require('node:child_process');
const { chromium } = require('playwright');
const { start } = require('./seed');

const audioDir = path.resolve(process.argv[2]);
const durations = JSON.parse(fs.readFileSync(path.join(audioDir, 'duracoes.json')));
const script = JSON.parse(fs.readFileSync(path.join(__dirname, 'narracao.json')));
const ASSETS = path.join(__dirname, '..', '..', 'public', 'assets');
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

(async () => {
  const demo = await start(); const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'nairbo-video-'));
  const browser = await chromium.launch();
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 720 }, colorScheme: 'dark', recordVideo: { dir: tmp, size: { width: 1280, height: 720 } } });
  await ctx.addCookies([{ name: 'nb_session', value: demo.ana.cookie(), url: demo.base }]);
  await ctx.route(/fonts\.(googleapis|gstatic)\.com/, (r) => r.abort());
  const born = Date.now(); const page = await ctx.newPage();
  await page.goto(demo.base + '/app#/'); await page.waitForSelector('.studio-hero'); await sleep(800);
  // Legenda e ponteiro desenhados por cima (estilos via JavaScript, por causa da política de segurança).
  await page.evaluate(() => {
    const make = (id, css) => { const d = document.createElement('div'); d.id = id; Object.assign(d.style, css); document.body.append(d); return d; };
    make('tut-cap', { position: 'fixed', left: '50%', bottom: '18px', transform: 'translateX(-50%)', width: 'max-content', maxWidth: '900px', padding: '10px 18px', borderRadius: '14px', background: 'rgba(0,0,0,.86)', color: '#fff', font: '600 17px/1.4 system-ui', textAlign: 'center', zIndex: 999, pointerEvents: 'none' });
    const dot = make('tut-dot', { position: 'fixed', left: '0', top: '0', width: '22px', height: '22px', borderRadius: '50%', background: 'rgba(255,138,0,.85)', border: '3px solid #fff', boxShadow: '0 2px 10px rgba(0,0,0,.6)', zIndex: 1000, pointerEvents: 'none', transition: 'transform .5s ease' });
    dot.style.transform = 'translate(640px,360px)';
  });
  const point = async (sel) => {
    const el = page.locator(sel).first(); await el.scrollIntoViewIfNeeded(); const b = await el.boundingBox();
    await page.evaluate(([x, y]) => { document.getElementById('tut-dot').style.transform = `translate(${x - 11}px,${y - 11}px)`; }, [b.x + Math.min(b.width / 2, 200), b.y + b.height / 2]);
    await sleep(650); return el;
  };
  const click = async (sel) => { await (await point(sel)).click(); await sleep(500); };
  const type = async (sel, text) => { const el = await point(sel); await el.click(); await el.pressSequentially(text, { delay: 45 }); await sleep(300); };
  const go = async (hash) => { await page.evaluate((h) => { location.hash = '#/' + h; }, hash); await sleep(700); };
  const closeModal = async () => { await click('.modal header .icon-btn'); };

  const face = path.join(tmp, 'foto.png');
  execFileSync('python3', ['-c', 'import sys\nfrom PIL import Image,ImageDraw\nim=Image.new("RGB",(400,400))\nd=ImageDraw.Draw(im)\nfor y in range(400): d.line([(0,y),(400,y)],fill=(255-y//3,110+y//6,60+y//3))\nd.ellipse((130,80,270,220),fill=(255,236,214))\nd.pieslice((70,240,330,500),180,360,fill=(30,34,48))\nim.save(sys.argv[1])', face]);

  const scenes = {
    abertura: async () => {},
    inicio: async () => { await point('.studio-hero .composer'); await sleep(2000); await point('.shortcuts'); await sleep(2000); await point('#nav .nav-block'); await sleep(1500); await point('#search-pill'); },
    criar: async () => { await click('.create-btn'); await click('.create-item:has-text("Nova sala")'); await type('.modal input.input', 'Projeto Verão'); await point('.modal select'); await sleep(800); await click('.modal button:has-text("Criar sala")'); await page.waitForSelector('.discord'); },
    canais: async () => { await point('.d-channels .d-scroll'); await sleep(2500); await click('.d-ch:has-text("conversa")'); await type('.d-input', 'Oi, pessoal! Sala criada.'); await click('.d-send'); },
    convidar: async () => { await click('.d-head [aria-label="Convidar pessoas"]'); await type('.modal input[type=search]', 'Carla'); await page.waitForSelector('.modal .person-row .btn'); await click('.modal .person-row .btn'); await sleep(900); await closeModal(); },
    permissoes: async () => { await go('sala/' + demo.room); await click('.d-title'); await click('.set-tab:has-text("Membros")'); await point('.role-select'); await sleep(2200); await click('.set-tab:has-text("Permissões")'); await point('.perm-table tbody tr:nth-child(3) input'); await sleep(2500); await closeModal(); },
    convites: async () => { await go('config/convites'); await sleep(600); await point('#set-convites'); await sleep(900); await click('#set-convites .invite .btn-primary'); },
    foto: async () => { await go('config/perfil'); await point('.photo-row .btn-primary'); await page.setInputFiles('input[aria-label="Foto de perfil"]', face); await page.waitForSelector('.photo-row .ava img'); await sleep(600); await point('.photo-row .ava'); },
    ia: async () => { await go('ia'); await type('.composer-input', 'Crie um plano de estudos para esta semana'); },
    financas: async () => { await go('lancamentos'); await sleep(2500); await go('tarefas'); },
    planos: async () => { await go('planos'); await click('.join-card .btn'); await sleep(800); },
    suporte: async () => { await go('suporte'); await sleep(1200); await point('.tutorial'); await sleep(1200); await click('.faq summary'); await sleep(900); await type('.panel input[placeholder="Resuma em uma frase"]', 'Dúvida sobre convites'); },
    fim: async () => { await go('suporte'); await point('.made-by'); },
  };

  const marks = [];
  for (const [key, title, text] of script) {
    const t = Date.now(); marks.push({ key, title, at: (t - born) / 1000 });
    await page.evaluate((s) => { document.getElementById('tut-cap').textContent = s; }, text.replaceAll('I A', 'IA').replace('Empátic', 'Empathic'));
    await scenes[key]();
    await sleep(Math.max(500, durations[key] * 1000 + 700 - (Date.now() - t)));
    console.log(key, ((Date.now() - t) / 1000).toFixed(1));
  }
  const video = page.video(); await ctx.close(); const raw = await video.path(); await browser.close(); demo.close();

  // Corta o carregamento inicial e posiciona cada trecho da narração no seu momento.
  const skip = marks[0].at - 0.2;
  const inputs = marks.flatMap((m) => ['-i', path.join(audioDir, m.key + '.wav')]);
  const filter = marks.map((m, i) => `[${i + 1}:a]adelay=${Math.round((m.at - skip) * 1000)}:all=1[a${i}]`).join(';') + ';' + marks.map((_, i) => `[a${i}]`).join('') + `amix=inputs=${marks.length}:normalize=0,loudnorm=I=-16:TP=-1.5[a]`;
  const out = path.join(ASSETS, 'tutorial.mp4');
  execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-ss', String(skip), '-i', raw, ...inputs, '-filter_complex', filter, '-map', '0:v', '-map', '[a]', '-r', '25', '-c:v', 'libx264', '-preset', 'slow', '-crf', '28', '-pix_fmt', 'yuv420p', '-c:a', 'aac', '-ar', '48000', '-ac', '1', '-b:a', '80k', '-shortest', '-movflags', '+faststart', out]);
  execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-ss', '3', '-i', out, '-frames:v', '1', '-q:v', '4', path.join(ASSETS, 'tutorial.jpg')]);
  const chapters = marks.map((m) => [Math.max(0, Math.floor(m.at - skip)), m.title]);
  const support = path.join(__dirname, '..', '..', 'public', 'js', 'support.js');
  fs.writeFileSync(support, fs.readFileSync(support, 'utf8').replace(/\/\*chapters\*\/.*\/\*end\*\//, () => `/*chapters*/${JSON.stringify(chapters)}/*end*/`));
  fs.rmSync(tmp, { recursive: true, force: true });
})().catch((e) => { console.error(e); process.exit(1); });
