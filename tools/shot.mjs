// node tools/shot.mjs out.png "<url path>" [w] [h] [scale]  -- dev screenshot helper
import { createRequire } from 'module'; import http from 'http'; import fs from 'fs'; import path from 'path';
const { chromium } = createRequire(import.meta.url)('playwright');
const root = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..');
const mime = { html: 'text/html', js: 'text/javascript', css: 'text/css', png: 'image/png', webmanifest: 'application/manifest+json', woff2: 'font/woff2', mp3: 'audio/mpeg', svg: 'image/svg+xml' };
export const serve = () => new Promise((ok) => { const s = http.createServer((q, r) => { let f = path.join(root, decodeURIComponent(q.url.split('?')[0])); if (f.endsWith('/')) f += 'index.html'; fs.readFile(f, (e, d) => { if (e) { r.writeHead(404); r.end(); } else { r.writeHead(200, { 'content-type': mime[f.split('.').pop()] || 'application/octet-stream' }); r.end(d); } }); }).listen(0, () => ok({ s, url: `http://localhost:${s.address().port}` })); });
export const launch = () => chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--autoplay-policy=no-user-gesture-required'] });
if (import.meta.url === `file://${process.argv[1]}`) {
  const [, , out, url, w = 1600, h = 900, dpr = 1] = process.argv; const { s, url: base } = await serve(); const b = await launch();
  const p = await b.newPage({ viewport: { width: +w, height: +h }, deviceScaleFactor: +dpr }); p.on('console', (m) => ['error', 'warning'].includes(m.type()) && !/GPU stall|GL Driver/.test(m.text()) && console.log(m.type(), m.text())); let bad; const died = new Promise((ok) => { bad = ok; }); p.on('pageerror', (e) => { console.log('PAGEERROR', e.message, e.stack?.split('\n')[1]); bad(); });
  await p.goto(base + url); await Promise.race([died, p.waitForFunction(() => document.title === 'ready', null, { timeout: 60000 }).catch(() => console.log('not ready'))]); await p.screenshot({ path: out }); await b.close(); s.close();
}
