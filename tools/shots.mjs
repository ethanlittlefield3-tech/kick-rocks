// ---------- quick look: a solo dig in headless Chromium, a few screenshots into tests/out ----------
// Usage: node tools/shots.mjs [seed]   (after npm run build)
import { createRequire } from 'node:module';
import { mkdirSync } from 'node:fs';
import { serve } from './serve.mjs';
const require = createRequire(import.meta.url);
let playwright; try { playwright = require('playwright'); } catch { playwright = await import('playwright'); }
const PORT = 8097, seed = +(process.argv[2] || 12345);
mkdirSync('tests/out', { recursive: true });
const http = serve('dist', PORT);
const browser = await playwright.chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const page = await (await browser.newContext({ viewport: { width: 1280, height: 720 } })).newPage();
const errs = []; page.on('pageerror', e => errs.push(e.message)); page.on('console', m => { if (m.type() === 'error') errs.push(m.text()); });
await page.goto(`http://127.0.0.1:${PORT}/?nosplash=1&nofs=1&net=local&autohost=1&name=Shot&test=1&turn=off`);
await page.waitForFunction(() => window.KIT && KIT.net.code, null, { timeout: 30000 });
await page.click('#nk-start', { force: true });
await page.waitForFunction(() => window.KR && KR.running, null, { timeout: 30000 });
await page.evaluate(s => KIT.net.broadcast({ t: 'start', seed: s }), seed);
await page.waitForTimeout(1500);
const shot = async n => { await page.waitForTimeout(700); await page.screenshot({ path: `tests/out/${n}.png` }); console.log('shot', n); };
await shot('g-wreck');
// dig sideways from a test spot, then look
const spot = await page.evaluate(() => { const s = KR.makeSpot(); if (s) KR.goto(s.x, s.y); return s && { x: s.tx, y: s.ty }; });
if (spot) {
  await page.waitForTimeout(400); await shot('g-spot');
  for (let k = 0; k < 14; k++) await page.evaluate(([x, y, k]) => KR.bite(x + k * 1.5, y, 0), [spot.x, spot.y, k]);
  await page.waitForTimeout(900); await shot('g-dug');
  await page.keyboard.down('KeyD'); await page.waitForTimeout(1200); await page.keyboard.up('KeyD'); await shot('g-walked');
}
// a few places around the cave
const spots = await page.evaluate(() => { const w = KR.w, out = []; const CW = 800, CH = 600; for (const [fx, fy] of [[0.3, 0.45], [0.6, 0.6], [0.5, 0.8]]) { let best = null; for (let r = 0; r < 60 && !best; r++) for (let a = 0; a < 16 && !best; a++) { const x = Math.floor(fx * CW + Math.cos(a) * r * 3), y = Math.floor(fy * CH + Math.sin(a) * r * 3); if (x > 10 && y > 10 && x < CW - 10 && y < CH - 10 && !w.mat[y * CW + x] && !w.mat[(y - 5) * CW + x] && w.mat[(y + 1) * CW + x]) best = [x * 4 + 2, (y + 1) * 4]; } if (best) out.push(best); } out.push([(w.heart.x + 0.5) * 16 - 53, (w.heart.y + 0.5) * 16 + 30]); for (let y = 100; y < CH - 20 && out.length < 5; y++) for (let x = 20; x < CW - 20; x++) { const i = y * CW + x; if (w.mat[i] === 12 && !w.mat[i - CW] && !w.mat[i - 8 * CW] && w.mat[i + 1] === 12 && w.mat[i + 5] === 12 && w.mat[i - 5] === 12) { out.push([x * 4, y * 4]); break; } } return out; });
let n = 0; for (const [x, y] of spots) { await page.evaluate(([x, y]) => { KR.me.x = x; KR.me.y = y; KR.me.vx = KR.me.vy = 0; KR.view.cam.x = x - 240; KR.view.cam.y = y - 150; }, [x, y]); await shot('g-cave' + (++n)); }
console.log('draws', await page.evaluate(() => KR.lastDraws), 'errors', errs.slice(0, 5));
await browser.close(); http.close();
