// ---------- KICK ROCKS headless test: a full crew of 7 on one machine ----------
// Starts a local PeerJS broker and a static server, opens a host and 6 friends in headless Chromium (4 on mouse and
// keyboard, 1 with a fake Xbox controller, 1 phone with touch), turns an 8th away, then checks the dig: everyone has
// the same cave, moves sync, digging, a cave-in, sand and water, the Rig (throttle, going down, a jam, the breaker,
// the reactor, the coolant, the hub), packs and the ore chute, air lines, a rock-eater and frost mites, the tool belt,
// building, a glass crawler, kicks, the suit
// and the gore, a late joiner, the wreck of the Lucky Strike (its hold, its plating, the flight recorder), the drop lever and the miner it leaves behind, a camp night (the vote, a toast, ready,
// the save), the layer under it, the heart and Play again, and losing the Rig. Skills: points, the screen, buying,
// three special moves (keyboard, controller, phone), the camp table and the save.
// The guardians: the Queen in her nest, and the Broodmother in a garden grown for the test (the test's descent has no Bloom).
// Usage: npm test (or node tests/room.mjs after npm run build). Screenshots land in tests/out/.
// Headless Chromium draws with SwiftShader (software): judge speed by draw calls, not fps.
import { createRequire } from 'node:module';
import { spawn } from 'node:child_process';
import { mkdirSync } from 'node:fs';
import { serve } from '../tools/serve.mjs';
const require = createRequire(import.meta.url);
let playwright; try { playwright = require('playwright'); } catch { playwright = await import('playwright'); }
const { chromium, devices } = playwright;

const PORT = 8099, BASE = `http://127.0.0.1:${PORT}/?nosplash=1&nofs=1&peerhost=127.0.0.1&peerport=9000&turn=off&test=1&draw=3`, CODE = 'ROCKS'; // draw=3: the picture on every third frame, to leave a slow test machine room for the game itself
mkdirSync('tests/out', { recursive: true });
const peer = spawn(process.execPath, ['tools/peerserver.cjs'], { stdio: 'ignore' });
const http = serve('dist', PORT);
await new Promise(r => setTimeout(r, 800));

const results = []; const ok = (name, pass, info = '') => { results.push({ name, pass }); console.log(`${pass ? 'PASS' : 'FAIL'}  ${name}${info ? '  (' + info + ')' : ''}`); };
const browser = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--autoplay-policy=no-user-gesture-required'] });
const SLOW = Math.max(1, +process.env.TEST_SLOW || 1);
const errors = [];
async function open(name, url, ctxOpts = {}, init) {
  const ctx = await browser.newContext({ viewport: { width: 960, height: 540 }, ...ctxOpts });
  await ctx.addInitScript(() => { if (!localStorage.getItem('nk-quality')) localStorage.setItem('nk-quality', 'low'); });
  if (init) await ctx.addInitScript(init);
  const page = await ctx.newPage(); page.on('pageerror', e => errors.push(`${name}: ${e.message}`));
  await page.goto(url, { timeout: 60000 * SLOW });
  try { await page.waitForFunction(() => window.KIT && KIT.net, null, { timeout: 30000 * SLOW }); } catch { }
  return page;
}
const CLICK = { force: true, timeout: 30000 * SLOW };
const kr = (page, fn, arg) => page.evaluate(fn, arg);
const waitFor = async (page, fn, arg, ms = 45000) => { try { await page.waitForFunction(fn, arg, { timeout: ms * SLOW, polling: 200 }); return true; } catch { return false; } };
// a test cave has reached this miner's machine: air where a miner put at (s.x, s.y) will stand. Wait for it before KR.goto there, or on a slow machine they arrive inside solid rock, pinned
const caveAt = (p, s, ms = 15000) => waitFor(p, s => { const w = KR.w, x = Math.floor(s.x / 4); return w.mat[Math.floor((s.y - 2) / 4) * 800 + x] === 0 && w.mat[Math.floor((s.y - 22) / 4) * 800 + x] === 0; }, { x: s.x, y: s.y }, ms);
const pause = (p, ms) => p.waitForTimeout(ms * SLOW);

// ----- zoom on a phone (see src/kit/nozoom.js) -----
const zoomOf = p => p.evaluate(() => Math.round(document.documentElement.clientWidth / visualViewport.width * 100) / 100);
// what fingers did reaches the page's own numbers with its next frame: wait for two of them, however slowly the machine draws
const drawn = async p => { await p.waitForTimeout(350); await p.evaluate(() => new Promise(r => requestAnimationFrame(() => requestAnimationFrame(() => setTimeout(r, 60))))); };
// a browser that ignores what the page asks for, as Safari does on an iPhone: no scale limits, no touch-action. Answers with the way back to the page's own settings
const likeSafari = async p => {
  await p.evaluate(() => { const m = document.querySelector('meta[name=viewport]'); window.__vp = m.content; m.content = 'width=device-width,initial-scale=1'; const s = document.createElement('style'); s.id = 'like-safari'; s.textContent = '*{touch-action:auto!important}'; document.head.appendChild(s); });
  await drawn(p);
  return async () => { await p.evaluate(() => { document.querySelector('meta[name=viewport]').content = window.__vp; document.getElementById('like-safari').remove(); }); await drawn(p); };
};
const touch = (cdp, type, pts) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: pts });
// two real fingers on a line through x, y, from d0 to d1 px from the middle (apart, or together)
const pinch = async (p, cdp, x, y, d0, d1) => {
  const pts = d => [{ x: x - d, y, id: 1 }, { x: x + d, y, id: 2 }];
  await touch(cdp, 'touchStart', pts(d0)); for (let i = 1; i <= 12; i++) { await touch(cdp, 'touchMove', pts(d0 + (d1 - d0) * i / 12)); await p.waitForTimeout(16); }
  await touch(cdp, 'touchEnd', []); await drawn(p);
};
// the middle of something on the page
const mid = (p, sel) => p.evaluate(s => { const r = document.querySelector(s).getBoundingClientRect(); return [Math.round(r.x + r.width / 2), Math.round(r.y + r.height / 2)]; }, sel);

try {
  // ---- the kinds of layer, built here in node the way every machine builds them ----
  {
    const WD = await import('../src/kr/world.js'), BIO = await import('../src/kr/biome.js'), { M, NC } = WD;
    const share = (w, m) => { let n = 0; for (let i = 0; i < NC; i++) if (w.mat[i] === m) n++; return n / NC; };
    const twice = (layer, last, biome) => { const a = WD.createWorld(4242, { layer, last, biome }), b = WD.createWorld(4242, { layer, last, biome }); return [a, WD.checksum(a) === WD.checksum(b)]; };
    const [bloom, s1] = twice(1, false, 'fungal'), [glass, s2] = twice(2, false, 'crystal'), [sump, s4] = twice(3, false, 'flooded'), [kiln, s5] = twice(4, false, 'hot'), [works, s6] = twice(5, false, 'ruins'), [heart, s3] = twice(6, true, 'living');
    ok('The Bloom, the Glass, the Sump, the Kiln, the Works and the Heart\'s layer each build the same every time', s1 && s2 && s3 && s4 && s5 && s6);
    {
      // the Queen's nest: only under a first layer that has another below it
      const RG = await import('../src/kr/rig.js'), [top, s0] = twice(0, false, 'crust'), N = top.nest, CW = 800, fl = N ? N.y / 4 : 0, c0 = N ? N.x0 / 4 : 0, c1 = N ? N.x1 / 4 : 0;
      let air = 0, floor = 0, wet = 0, cols = 0;
      if (N) for (let x = c0 + 2; x < c1 - 2; x++) { cols++; let open = 0; for (let y = fl - 5; y < fl; y++) { const m = top.mat[y * CW + x]; if (m === M.AIR) open++; if (m === M.WATER) wet++; } if (open >= 4) air++; const f = top.mat[fl * CW + x]; if (f !== M.AIR && f !== M.WATER && f !== M.SAND && f !== M.GRAVEL) floor++; }
      ok('The first layer ends in the Queen\'s nest: a dry cavern across the Rig\'s path, its floor level with the sills of the side doors', !!N && s0 && fl === top.rigStart.stopCy + WD.NEST_SILL && air > cols * 0.9 && floor === cols && !wet && c1 - c0 > RG.RW + 100 && top.boulders.filter(b => Math.abs(b.y - (N.y - 7)) < 1).length === 6, N ? `${air} of ${cols} columns open, floor ${floor}, wet ${wet}` : 'no nest');
      ok('No other layer has one', !bloom.nest && !glass.nest && !heart.nest && !WD.createWorld(4242, { layer: 0, last: true }).nest);
      // the Broodmother's garden: only under a Bloom that has another layer below it
      const Gd = bloom.garden, gf = Gd ? Gd.y / 4 : 0, at = (x, y) => bloom.mat[Math.floor(y / 4) * CW + Math.floor(x / 4)];
      let roots = 0, inWay = 0; if (Gd) for (let i = 0; i < NC; i++) if (bloom.mat[i] === M.ROOT) { roots++; const x = i % CW; if (x >= bloom.rigStart.cx - 1 && x <= bloom.rigStart.cx + RG.RW) inWay++; }
      ok('The Bloom ends in the Broodmother\'s garden: a cavern across the Rig\'s path with her four roots in it, one in the open, one from the roof, one shut in the wall, one under the floor', !!Gd && gf === bloom.rigStart.stopCy + WD.NEST_SILL && Gd.bulbs.length === 4 && Gd.bulbs.every(q => at(q.x, q.y) === M.AIR) && Gd.order.slice().sort().join() === '0,1,2,3' && Gd.bulbs[1].y < Gd.y - 60 && Gd.bulbs[3].y > Gd.y + 20 && (Gd.bulbs[2].x < Gd.x0 || Gd.bulbs[2].x > Gd.x1) && roots > 60 && !inWay, Gd ? `${roots} grains of root, ${inWay} in the Rig's way, she feeds in the order ${Gd.order.join('')}` : 'no garden');
      // the Glass's last hall: only under a Glass that has another layer below it
      const Hc = glass.cath, hf = Hc ? Hc.y / 4 : 0, gat = (x, y) => glass.mat[Math.floor(y / 4) * CW + Math.floor(x / 4)];
      ok('The Glass ends in a tall hall of crystal across the Rig\'s path, glass hanging from its roof where a miner can see it, and glass over the Rig\'s own shaft', !!Hc && hf === glass.rigStart.stopCy + WD.NEST_SILL && Hc.spikes.length >= 4 && Hc.spikes.every(q => gat(q.x, q.y + 2) === M.AIR && gat(q.x, q.y - 2) === M.CRYST && Hc.y - q.y < 36 * 4 && (q.x < glass.rigStart.cx * 4 || q.x > (glass.rigStart.cx + RG.RW) * 4)) && Hc.shaft.length === 4 && Hc.shaft.every(q => q.x > glass.rigStart.cx * 4 && q.x < (glass.rigStart.cx + RG.RW) * 4), Hc ? `${Hc.spikes.length} spikes, ${Math.round((Hc.x1 - Hc.x0) / 4)} grains wide` : 'no hall');
      ok('No other layer ends in one', !top.cath && !bloom.cath && !heart.cath && !WD.createWorld(4242, { layer: 2, last: true, biome: 'crystal' }).cath);
      // a relic's vault: on every layer but the heart's, shut in the rock beside a cave, behind a window of crystal
      const RL = await import('../src/kr/relics.js'), vaults = [top, bloom, glass].map(w => w.vault), V0 = top.vault, vat = (x, y) => top.mat[Math.floor(y / 4) * CW + Math.floor(x / 4)];
      ok('Every layer but the heart\'s hides a relic\'s vault: a room shut in the rock beside a cave, a bone plinth inside, a crystal window to the cave', vaults.every(Boolean) && !heart.vault && vat(V0.x, V0.y + 2) === M.BONE && vat(V0.x, V0.y - 12) === M.AIR && [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11].some(j => vat(V0.x - V0.d * (12 + j * 4), V0.y - 8) === M.CRYST), JSON.stringify(vaults));
      ok('A descent\'s relics are never the same one twice, and a different planet hides them in a different order', [1, 2, 3, 77, 4242].every(sd => new Set([0, 1, 2, 3].map(l => RL.relicOf(sd, l))).size === 4) && new Set([1, 2, 3, 4, 5].map(sd => RL.relicOf(sd, 0))).size > 1);
      ok('No other layer has one of those either', !top.garden && !glass.garden && !heart.garden && !WD.createWorld(4242, { layer: 1, last: true, biome: 'fungal' }).garden);
    }
    ok('The Bloom is loam and caverns full of glowing fungus', share(bloom, M.FUNGUS) > 0.015 && share(bloom, M.AIR) > 0.25 && !share(bloom, M.HEART), `${(share(bloom, M.FUNGUS) * 100).toFixed(1)}% fungus`);
    ok('The Glass is slabs seamed with crystal, with geodes shut in the rock', share(glass, M.CRYST) > 0.025 && glass.geodes.length >= 3 && !share(glass, M.FUNGUS), `${(share(glass, M.CRYST) * 100).toFixed(1)}% crystal, ${glass.geodes.length} geodes`);
    ok('The Heart\'s layer is flesh with ribs of bone through it, and the heart at the bottom', share(heart, M.FLESH) > 0.35 && share(heart, M.BONE) > 0.02 && share(heart, M.HEART) > 0, `${(share(heart, M.FLESH) * 100).toFixed(0)}% flesh, ${(share(heart, M.BONE) * 100).toFixed(1)}% bone`);
    { const crust0 = WD.createWorld(4242, { layer: 3, last: false, biome: 'crust' }), wet = share(sump, M.WATER), dry = share(crust0, M.WATER);
      ok('The Sump is wet slate and silt, with far more water standing in it than the Crust', wet > dry * 3 && wet > 0.03 && !share(sump, M.FUNGUS) && !share(sump, M.HEART), `${(wet * 100).toFixed(1)}% water against ${(dry * 100).toFixed(1)}%`);
      ok('Eels are the Sump\'s own creature', BIO.biome('flooded').crit.eel > 0 && !BIO.biome('crust').crit.eel);
      const Fy = sump.ferry, at = (x, y) => sump.mat[y * 800 + x]; let open = 0, cols = 0, wetP = 0, dryAbove = 0; if (Fy) { for (let x = Math.floor(Fy.x0 / 4) + 2; x < Math.floor(Fy.x1 / 4) - 2; x++) { cols++; const m = at(x, Fy.fl - 3); if (m === M.AIR || m === M.METAL) open++; } for (const P of Fy.pools) { const x = Math.floor((P.x0 + P.x1) / 8); if (at(x, Fy.fl + 8) === M.WATER && at(x, Fy.fl + 18) === M.WATER) wetP++; if (at(x, Fy.fl + 1) === M.AIR) dryAbove++; } }
      ok('The Sump ends in the Ferryman\'s cistern: a hall across the Rig\'s path, a deep pool either side with its water under the door sills, and the Ferryman asleep at the bottom of one', !!Fy && Fy.fl === sump.rigStart.stopCy + WD.NEST_SILL && open > cols * 0.85 && wetP === 2 && dryAbove === 2 && at(Math.floor(Fy.hx / 4), Math.floor(Fy.hy / 4)) === M.WATER, Fy ? `${open} of ${cols} columns open, ${wetP} pools wet, ${dryAbove} with air over the water` : 'no cistern');
      ok('No other layer ends in one', !bloom.ferry && !glass.ferry && !kiln.ferry && !heart.ferry && !WD.createWorld(4242, { layer: 4, last: true, biome: 'flooded' }).ferry); }
    { const RG = await import('../src/kr/rig.js'), lava = share(kiln, M.LAVA), c0 = kiln.rigStart.cx - 8, c1 = kiln.rigStart.cx + RG.RW + 8; let inWay = 0;
      for (let y = kiln.rigStart.cy; y < 900; y++) for (let x = c0; x <= c1; x++) if (kiln.mat[y * 800 + x] === M.LAVA) inWay++;
      ok('The Kiln is basalt and ash with lava lying in its tubes, none of it in the Rig\'s way down and no water anywhere', lava > 0.004 && !share(kiln, M.WATER) && !share(kiln, M.FUNGUS) && inWay === 0, `${(lava * 100).toFixed(2)}% lava, ${inWay} grains in the Rig's way`);
      { const Gt = kiln.gate; let air = 0, cols = 0; if (Gt) for (let x = Math.floor(Gt.x0 / 4) + 2; x < Math.floor(Gt.x1 / 4) - 2; x++) { cols++; if (kiln.mat[(Gt.fl - 3) * 800 + x] === M.AIR || kiln.mat[(Gt.fl - 3) * 800 + x] === M.METAL) air++; }
        ok('The Kiln ends at the Furnace Gate: an open chamber across the Rig\'s path, its floor level with the side doors\' sills, with glowing vents in it', !!Gt && Gt.fl === kiln.rigStart.stopCy + WD.NEST_SILL && air > cols * 0.85 && Gt.vents.length >= 4 && Gt.vents.every(v => kiln.mat[Gt.fl * 800 + Math.floor(v.x / 4)] === M.LAVA), Gt ? `${air} of ${cols} columns open, ${Gt.vents.length} vents` : 'no gate');
        ok('No other layer ends in one', !bloom.gate && !glass.gate && !sump.gate && !heart.gate && !WD.createWorld(4242, { layer: 4, last: true, biome: 'hot' }).gate); }
    { // the Works: the first people's halls, walled in alloy, with their machines still standing in them asleep
      const RG = await import('../src/kr/rig.js'), H = works.ruins, Mc = works.machines, c0 = works.rigStart.cx - 8, c1 = works.rigStart.cx + RG.RW + 8, sp = (x, y) => WD.solidPx(works, x, y);
      const apart = H.every((a, i) => H.every((b, j) => i === j || a.x1 < b.x0 || b.x1 < a.x0 || a.y1 < b.y0 || b.y1 < a.y0)), clear = H.every(h => h.x1 < c0 || h.x0 > c1);
      const mounted = Mc.filter(q => q.k === 'turret').every(q => !sp(q.x, q.y) && sp(q.x, q.up ? q.y - 9 : q.y + 9)), standing = Mc.filter(q => q.k === 'strider').every(q => !sp(q.x, q.y - 4) && sp(q.x, q.y + 9));
      ok('The Works is old halls walled in alloy, none in the Rig\'s way down and no two touching, each with its machines asleep in it: a turret on the roof or the floor, a strider or two on the floor', H.length >= 6 && share(works, M.ALLOY) > 0.003 && apart && clear && mounted && standing && Mc.filter(q => q.k === 'turret').length === H.length && Mc.filter(q => q.k === 'strider').length >= H.length, `${H.length} halls, ${Mc.length} machines, ${(share(works, M.ALLOY) * 100).toFixed(2)}% alloy, apart ${apart}, clear ${clear}, mounted ${mounted}, standing ${standing}`);
      const Wd = works.ward; let wopen = 0, wcols = 0; if (Wd) for (let x = Wd.x0 / 4 + 2; x < Wd.x1 / 4 - 2; x++) { wcols++; if (works.mat[(Wd.fl - 3) * 800 + x] === M.AIR || works.mat[(Wd.fl - 3) * 800 + x] === M.METAL) wopen++; }
      ok('The Works ends in the Warden\'s hall: an open room across the Rig\'s path, its floor level with the side doors\' sills, lined in alloy, a bay in each end wall, three plates in the floor, and none of the Works\' machines inside', !!Wd && Wd.fl === works.rigStart.stopCy + WD.NEST_SILL && wopen > wcols * 0.9 && Wd.plates.length === 3 && Wd.plates.every(q => works.mat[Math.floor((q.y + 2) / 4) * 800 + Math.floor(q.x / 4)] === M.ALLOY && !sp(q.x, q.y - 8)) && Wd.bays.every(b => !sp(b.x, b.y) && sp(b.x, b.y + 9)) && !sp(Wd.hx, Wd.hy - 40) && !Mc.some(q => q.x > Wd.x0 - 40 && q.x < Wd.x1 + 40 && q.y > Wd.y - 160 && q.y < Wd.y + 30), Wd ? `${wopen} of ${wcols} columns open` : 'no hall');
      ok('No other layer ends in one', [bloom, glass, sump, kiln, heart].every(w => !w.ward) && !WD.createWorld(4242, { layer: 5, last: true, biome: 'ruins' }).ward);
      ok('No other layer has the first people\'s halls', [bloom, glass, sump, kiln, heart].every(w => !w.ruins.length && !w.machines.length) && BIO.biome('ruins').crit.strider > 0 && !BIO.biome('crust').crit.strider); }
      ok('Magma hounds are the Kiln\'s own creature', BIO.biome('hot').crit.hound > 0 && !BIO.biome('flooded').crit.hound);
      // lava that meets water sets to rock and the water goes up as steam; foam sets it too
      const lab = WD.createWorld(4242, { layer: 1, last: false, biome: 'crust' }), at = (x, y) => lab.mat[y * 800 + x];
      for (let y = 100; y < 112; y++) for (let x = 300; x < 330; x++) WD.setCell(lab, y * 800 + x, y === 111 || x === 300 || x === 329 ? M.ROCK : M.AIR);
      for (let y = 109; y <= 110; y++) for (let x = 301; x < 329; x++) WD.setCell(lab, y * 800 + x, M.LAVA);
      for (let y = 103; y <= 105; y++) for (let x = 312; x < 321; x++) WD.setCell(lab, y * 800 + x, M.WATER); WD.setCell(lab, 108 * 800 + 303, M.FOAM);
      lab.awake.fill(6); for (let k = 0; k < 300; k++) { WD.step(lab); lab.awake.fill(6); }
      let lv = 0, wt = 0, rk = 0; for (let y = 101; y <= 110; y++) for (let x = 301; x < 329; x++) { const m = at(x, y); if (m === M.LAVA) lv++; else if (m === M.WATER) wt++; else if (m === M.ROCK) rk++; }
      ok('Water poured on lava sets it to rock and goes up as steam; foam on lava sets it too', rk >= 9 && wt < 27 && lv < 56 && at(303, 108) !== M.FOAM, `rock ${rk}, lava ${lv}, water ${wt}`); }
    const orders = new Set(); let ends = true;
    for (let seed = 1; seed <= 60; seed++) { const o = [0, 1, 2, 3, 4, 5, 6].map(i => BIO.biomeOf(seed, i, 7)); ends = ends && o[0] === 'crust' && o[6] === 'living' && o.slice(1, 6).sort().join() === 'crystal,flooded,fungal,hot,ruins'; orders.add(o.join('>')); }
    ok('A descent is the Crust, then the Bloom, the Glass, the Sump, the Kiln and the Works in the order the planet\'s seed picks, then the Heart', ends && orders.size >= 10, `${orders.size} orders in 60 planets`);
    { const SG = await import('../src/kr/sing.js'), solid = [M.DIRT, M.ROCK, M.BED, M.SAND, M.ORE, M.ICE, M.METAL, M.ALLOY, M.FUNGUS, M.FLESH, M.BONE], voices = solid.map(m => SG.voiceOf(m, 7, 2, 100).join());
      const tune = (sd, l) => [...Array(32).keys()].map(r => SG.noteOf(sd, l, 400 + r).toFixed(4)), a = tune(7, 2), steps = new Set(a.map(r => Math.round(Math.log2(r / 0.75) * 12)));
      ok('The drill sings: every material has its own voice under the bit, and crystal rings one tune for each planet and layer, a phrase of a pentatonic scale over and over, the same on every machine', new Set(voices).size === voices.length && SG.voiceOf(M.CRYST, 7, 2, 400)[0] === 'bell' && !SG.voiceOf(M.AIR, 7, 2, 1) && [...steps].every(n => [0, 2, 4, 7, 9, 12, 14, 16].includes(n)) && steps.size >= 3 && a.join() === tune(7, 2).join() && a.slice(0, 16).join() === a.slice(16).join() && a.join() !== tune(8, 2).join() && a.join() !== tune(7, 3).join(), [...steps].join(' ')); }
    { const EC = await import('../src/kr/echo.js'), run = (E, at, secs) => { const said = []; for (let t = 0; t < secs; t += 0.05) { const k = EC.stepEcho(E, typeof at === 'function' ? at(E) : at, 0.05); if (k) said.push(k); } return said; };
      const E = EC.echoAt(400, 300, { seed: 7, layer: 2, i: 0, biome: 'flooded', tgt: { x: 600, y: 260 } }), far = { x: 2000, y: 300 }, x0 = E.figs[0].x;
      const s0 = run(E, far, 5), near = run(E, { x: 410, y: 290 }, EC.ECHO.rec + 0.2), s1 = E.st;
      const lead = run(E, F => ({ x: F.figs[0].x - 40, y: F.figs[0].y }), 2), mid = E.figs[0].x, left = run(E, far, 3), still = E.figs[0].x, s2 = E.st;
      const rest = run(E, F => ({ x: F.figs[0].x - 30, y: F.figs[0].y }), 40);
      ok('An echo of an older crew waits for somebody to come near, stands where they stood, then sets off for what they found, stops and waits when the follower falls behind, and goes on', !s0.length && E.figs[0].x !== undefined && near.join() === 'start,go' && s1 === 2 && mid > x0 + 40 && left.includes('wait') && Math.abs(still - mid) < 3 && s2 === 2 && rest.includes('on') && rest.includes('here'), `${near} | ${left} | ${rest}`);
      ok('At what they found the echo stops, then they die the way that layer kills (the Sump drowns them) and fade away for good', rest.slice(-3).join() === 'here,die,gone' && E.st === 6 && E.a === 0 && E.how === 'drowned' && E.figs.every(F => F.down === 1) && !run(E, { x: 600, y: 260 }, 3).length, rest.join());
      const P = EC.echoAt(100, 100, { biome: 'hot', crew: [{ name: 'Zed', row: 2 }, { name: 'Ann', row: 5 }, { name: 'Bo', row: 0 }] }), ps = run(P, { x: 100, y: 100 }, 20), xs = P.figs.map(F => Math.round(F.x));
      const n = new Set([...Array(40).keys()].map(i => EC.echoAt(0, 0, { seed: 9, layer: 1, i }).figs.length)), far2 = EC.echoAt(0, 0, { tgt: { x: 5000, y: 0 } });
      ok('A lost crew\'s echo at its wreck is that crew, every one of them in their own suit: they climb out, spread along the floor and die where they stand (the Kiln burns them); an older crew is one to three, and a target too far off is not led to', ps.join() === 'start,die,gone' && P.figs.map(F => F.row).join() === '2,5,0' && P.names.join() === 'Zed,Ann,Bo' && xs[2] - xs[0] >= 30 && P.how === 'burned' && [...n].sort().join() === '1,2,3' && !far2.tgt, `${ps} x ${xs}`);
      const v = { x: 900, y: 300 }, sp = [{ x: 400, y: 300 }, { x: 500, y: 320 }, { x: 1300, y: 300 }], picks = [...Array(30).keys()].map(i => EC.echoTarget(400, 300, { seed: 3, layer: 1, i, spots: sp, vault: v }));
      ok('An echo leads to the vault or to the nearest other niche (never its own), by the niche', picks.some(q => q === v || (q && q.x === 900)) && picks.some(q => q && q.x === 500) && picks.every(q => q && q.x !== 400) && EC.echoTarget(400, 300, { spots: sp })?.x === 500 && EC.echoTarget(400, 300, { spots: [sp[0]] }) === null, picks.map(q => q && q.x).join(' ')); }
    { const UN = await import('../src/kr/unlocks.js'), TL = await import('../src/kr/tools.js'), MSm = await import('../src/kr/mastery.js'), ART = await import('../src/kr/art.js');
      const froms = UN.GADGET_IDS.map(id => UN.GADGETS[id].from).sort().join(), rows = UN.GADGET_IDS.map(id => ART.toolFrame(ART.TOOL_IDS.indexOf(id), 0)[1]);
      const whole = UN.GADGET_IDS.every(id => TL.TOOLS[id] && TL.TOOLS[id].gadget && MSm.MASTER[id] && MSm.MASTER[id].mods.length === 3 && MSm.TOOL_OF[id] === id && ART.TOOL_IDS.includes(id)) && !['pick', 'jack', 'charge', 'lance', 'cutter', 'grapple', 'foam', 'launcher'].some(id => TL.TOOLS[id].gadget);
      ok('Six gadgets, one held by each layer\'s guardian or disaster (the Crust, the Bloom, the Glass, the Sump, the Kiln, the Works): each is a whole tool, with its own picture, its mastery and its upgrades; the eight on the rack are never locked', froms === 'crust,crystal,flooded,fungal,hot,ruins' && whole && new Set(rows).size === 6 && rows.every(y => y >= 832 && y + 28 <= ART.SPR_H), froms);
      const store = {}; globalThis.localStorage = { getItem: k => store[k] ?? null, setItem: (k, v) => { store[k] = String(v); } };
      const a1 = UN.addUnlock('cryo'), a2 = UN.addUnlock('cryo'), a3 = UN.addUnlock('nonsense'); store['kr-unlocks'] = JSON.stringify(['kit', 'cryo', 'ray-gun', 7]); const back = UN.readUnlocks().join(); store['kr-unlocks'] = '{oops'; const broken = UN.readUnlocks().length; delete globalThis.localStorage;
      ok('A browser keeps its gadgets for good: one unlocked twice is one, and a list somebody edited keeps only real gadgets', a1 && !a2 && !a3 && back === 'cryo,kit' && broken === 0, back);
      const lab = WD.createWorld(4243, { layer: 1, last: false, biome: 'crust' }), at = (x, y) => lab.mat[y * 800 + x], put = (x, y, m) => WD.setCell(lab, y * 800 + x, m);
      for (let y = 200; y < 230; y++) for (let x = 300; x < 360; x++) put(x, y, M.ROCK);
      for (let y = 210; y < 214; y++) for (let x = 310; x < 350; x++) put(x, y, M.CRYST);
      const rung = WD.ring(lab, 300 * 4, 212 * 4, 1, 0, 120, 0.9); let ahead = 0, past = 0; for (let y = 210; y < 214; y++) for (let x = 310; x < 350; x++) if (at(x, y) === M.CRYST) { if (x < 330) ahead++; else past++; }
      for (let y = 216; y < 220; y++) for (let x = 310; x < 320; x++) put(x, y, M.WATER); for (let y = 216; y < 220; y++) for (let x = 330; x < 340; x++) put(x, y, M.LAVA); put(325, 218, M.WATER);
      const fz = WD.freeze(lab, 315 * 4, 218 * 4, 12) + WD.freeze(lab, 335 * 4, 218 * 4, 12), iced = at(315, 218) === M.ICE && at(335, 218) === M.ROCK && at(310, 216) === M.WATER;
      const body = WD.waterBody(lab, 312 * 4, 217 * 4, 900), none = WD.waterBody(lab, 300 * 4, 205 * 4, 900);
      ok('The tuning fork shatters only crystal, and only in its cone and reach; the cryo gun freezes water to ice and sets lava to rock where it sprays; the arc prod\'s shock follows the water that touches and no further', rung >= 70 && ahead === 0 && past > 0 && fz > 10 && iced && body.size > 0 && body.size < 40 && ![...body].includes(218 * 800 + 325) && none.size === 0, `rang ${rung}, left ${past}; froze ${fz}; water ${body.size}`); }
    { const DP = await import('../src/kr/deeper.js'), PL2 = await import('../src/kr/planet.js'), WL = await import('../src/kr/wall.js');
      let fine = true; for (let seed = 1; seed <= 40; seed++) for (let d = 0; d <= 3; d++) { const a = DP.nastyOf(seed, d); fine = fine && a.length === d && new Set(a).size === d && a.join() === DP.nastyOf(seed, d).join() && a.every(t => PL2.TRAITS[t]) && DP.nastyOf(seed, d + 1).slice(0, d).join() === a.join(); }
      const rolled = new Set(); for (let seed = 1; seed <= 300; seed++) for (const t of PL2.traitsOf(seed)) rolled.add(t);
      const won = d => ({ crew: [{ name: 'Zed' }], won: true, deep: d }), lost = d => ({ crew: [{ name: 'Zed' }], won: false, deep: d });
      ok('Deeper opens one level at a time, each past the deepest descent this browser has seen through to an ending, three at most; each level adds one nastier trait the seed picks, and an ordinary planet never rolls one', fine && ![...rolled].some(t => DP.NASTY[t]) && DP.deepOpen([]) === 0 && DP.deepOpen([lost(2)]) === 0 && DP.deepOpen([won(0)]) === 1 && DP.deepOpen([won(1), lost(3)]) === 2 && DP.deepOpen([won(3)]) === 3 && WL.cleanEntry(won(2)).deep === 2 && WL.cleanEntry(won(9)).deep === 3 && DP.cleanDeep(-1) === 0 && DP.cleanDeep('2') === 0, [...rolled].join()); }
    { const STk = await import('../src/kr/story.js'); let ok6 = true; for (let seed = 1; seed <= 40; seed++) { const all = [0, 1, 2, 3, 4, 5, 6].map(l => STk.logIds(seed, l, 7)), flat = all.flat(); ok6 = ok6 && new Set(flat).size === flat.length && all.every(a => a.length >= 1); }
      ok('A seven-layer descent still hands out every recording at most once, and at least one on every layer', ok6); }
    { const CRm = await import('../src/kr/critters.js'), A = CRm.ANTI;
      ok('Antibodies are the Heart\'s own creature, and how far one notices a miner follows the planet\'s mood: a kind planet\'s leave everyone be', BIO.biome('living').crit.anti > 0 && !BIO.biome('crust').crit.anti && A.sense(0.6) === 0 && A.sense(0) > 60 && A.sense(-1) > A.sense(0) && A.group(-1) > A.group(0), `${A.sense(0.6)}, ${A.sense(0)}, ${A.sense(-1)} px`); }
    { const FI = await import('../src/kr/finale.js'), STm = await import('../src/kr/story.js'), five = ['crack', 'wake', 'keep', 'truth', 'ghosts'];
      const votes = [-0.8, 0, 0.8].map(m => [FI.finCall(m, true), FI.finCan(m, true)]), plain = [-0.8, 0, 0.8].map(m => FI.finCall(m, false));
      ok('Five endings; a crew that has heard every earlier crew\'s recording gets a vote nobody else sees, between the kindest ending the mood offers and the truth', five.every(e => FI.ENDINGS[e] && FI.ENDINGS[e].line.length > 40) && votes.every(([id, can]) => { const c = STm.callById(id); return c && c.fin && c.opts.map(o => o.end).join() === can.join() && can[1] === 'truth'; }) && plain[0] === null && plain[1] === 'fin1' && plain[2] === 'fin2', JSON.stringify(votes)); }
    { const PL = await import('../src/kr/planet.js'), STp = await import('../src/kr/story.js'); let rolls = true, whole = true; const seen = new Set();
      for (let seed = 1; seed <= 60; seed++) { const t = PL.traitsOf(seed); rolls = rolls && (t.length === 2 || t.length === 3) && new Set(t).size === t.length && t.every(x => PL.TRAITS[x]) && PL.traitsOf(seed).join() === t.join(); t.forEach(x => seen.add(x)); const ids = new Set([0, ...[0, 1, 2, 3].flatMap(l => STp.logIds(seed, l, 4, true))]); whole = whole && ids.size === STp.LOG_N; }
      ok('Every planet rolls two or three traits from its seed, the same every time, and every trait turns up', rolls && seen.size === PL.TRAIT_IDS.length, [...seen].join());
      const at = o => WD.createWorld(777, { layer: 1, last: false, biome: 'crust', ...o }), base = at({}), hol = at({ traits: ['hollow'] }), wet = at({ traits: ['drowned'] }), old = at({ traits: ['old'], logN: STp.logIds(777, 1, 4, true).length });
      ok('A Hollow planet has bigger caves, and a Drowned one more water, than the same planet without', share(hol, M.AIR) > share(base, M.AIR) * 1.12 && share(wet, M.WATER) > share(base, M.WATER) * 1.8, `air ${(share(base, M.AIR) * 100).toFixed(1)}% to ${(share(hol, M.AIR) * 100).toFixed(1)}%, water ${(share(base, M.WATER) * 100).toFixed(2)}% to ${(share(wet, M.WATER) * 100).toFixed(2)}%`);
      ok('An Old planet hides more recordings on its middle layers, enough for one descent to find every one', whole && old.logs.length > 2 && base.logs.length === 2, `${old.logs.length} niches`); }
    // ---- what earlier crews left: two recordings to a layer ----
    const ST = await import('../src/kr/story.js'), crust = WD.createWorld(4242, { layer: 0, last: false, biome: 'crust' }), crust2 = WD.createWorld(4242, { layer: 0, last: false, biome: 'crust' });
    const room = w => w.logs.length === 2 && w.logs.every(L => { const x = Math.floor(L.x / WD.CELL), fy = Math.round(L.y / WD.CELL) - 1; for (let d = 0; d < 6; d++) if (w.mat[(fy - d) * WD.CW + x] !== M.AIR) return false; return w.mat[(fy + 1) * WD.CW + x] !== M.AIR; });
    ok('Every kind of layer hides two recordings, each in a dry niche a miner can stand in, the same every time', [crust, bloom, glass, sump, kiln, heart].every(room) && JSON.stringify(crust.logs) === JSON.stringify(crust2.logs), [crust, bloom, glass, sump, kiln, heart].map(w => w.logs.length).join());
    let sorted = true; const firsts = new Set();
    for (let seed = 1; seed <= 40; seed++) { const ids = [0, 1, 2, 3].map(l => ST.logIds(seed, l, 4)), flat = ids.flat(); sorted = sorted && new Set(flat).size === 8 && flat.every(i => i >= 1 && i < ST.LOG_N) && ids[0].every(i => ST.LOGS[i].deep === 0) && ids[3].every(i => ST.LOGS[i].deep === 2) && flat.every((i, k) => !k || ST.LOGS[flat[k - 1]].deep <= ST.LOGS[i].deep); firsts.add(ids[0].join()); }
    ok('Which recordings a descent holds is the seed\'s pick: eight of the eleven, none twice, the crews that got deepest at the bottom', sorted && firsts.size > 4, `${firsts.size} different first layers in 40 planets`);
    const sv = await import('../src/kr/save.js'), bad = sv.check({ v: 1, game: 'kick-rocks', seed: 5, layer: 1, layers: 4, rig: { ore: 3 }, mood: -9, logs: [1, 1, 'x', 99, 4], mod: { calm: 1e9, meaner: 'lots', vote: 'nope', pick: 7 } });
    ok('A save file\'s story is checked like the rest of it: a mood out of range, recordings that do not exist and a made-up vote are put right', !!bad && bad.mood === -1 && bad.logs.join() === '1,4' && bad.mod.calm === 600 && bad.mod.meaner === 0 && bad.mod.vote === '' && bad.mod.pick === 0, JSON.stringify(bad && [bad.mood, bad.logs, bad.mod]));
    // ---- skills: the trees as every machine reads them ----
    const SK = await import('../src/kr/skills.js'), trees = Object.values(SK.TREES), every = trees.flatMap(t => t.flatMap(b => b.skills));
    ok('Each of the seven has three branches of four skills, each one does something, and one of the twelve is a special move', trees.length === 7 && trees.every(t => t.length === 3 && t.every(b => b.skills.length === 4) && t.flatMap(b => b.skills).filter(k => k.act && SK.ACTS[k.act]).length === 1) && new Set(every.map(k => k.id)).size === 84 && every.every(k => k.name && k.does && (k.m || k.a || k.tm || k.ta || k.act)), `${every.length} skills`);
    const mo = { mo: { p: 0, got: ['m-b1', 'm-b2', 'm-b3', 'm-b4', 'm-r1', 'm-r2'] } }, st = SK.statsOf('mo', mo);
    ok('A character\'s skills add up to their numbers, and what they bring the whole crew counts only while somebody plays them', Math.abs(st.dig - 1.5) < 1e-9 && st.heat === 0.7 && st.jack === 1.4 && SK.statsOf('ada', mo).dig === 1 && SK.teamOf(['mo', 'ada'], mo).unjam === 1 && SK.teamOf(['mo'], mo).rigHeat === 0.85 && SK.teamOf(['ada', 'doc'], mo).unjam === 0 && SK.teamOf(['ada'], mo).rigHeat === 1);
    const cs = SK.cleanSkills({ dutch: { p: 99, got: ['d-c2', 'd-h1', 'd-h1', 'm-b1', 'nope', 'd-h2'] }, mo: { p: -3, got: 'all' }, pip: 7, juno: { p: 5, got: ['j-s1', 'j-s2'] } });
    ok('A save file\'s skills are checked too: points out of range, a skill out of order, twice, made up or another character\'s are thrown out', cs.dutch.p === 1 && cs.dutch.got.join() === 'd-h1,d-h2' && cs.mo.p === 1 && !cs.mo.got.length && cs.pip.p === 1 && cs.juno.p === 5 && cs.juno.got.join() === 'j-s1,j-s2' && Object.keys(cs).length === 7 && !!bad && bad.sk.ada.p === 1 && !bad.sk.ada.got.length, JSON.stringify(cs.dutch));
  }
  const host = await open('host', `${BASE}&autohost=1&name=Host&code=${CODE}${+process.env.TEST_SEED ? '&seed=' + +process.env.TEST_SEED : ''}`); // TEST_SEED=N: the planet of an earlier run
  ok('The host opens a room with a code', await waitFor(host, c => window.KIT && KIT.net.code === c, CODE), CODE);
  const join = `${BASE}&room=${CODE}&autojoin=1`;
  const padInit = () => { window.__pad = { axes: [0, 0, 0, 0], buttons: Array.from({ length: 17 }, () => ({ pressed: false, value: 0 })) }; navigator.getGamepads = () => [{ id: 'Xbox Wireless Controller (STANDARD GAMEPAD)', index: 0, connected: true, mapping: 'standard', axes: window.__pad.axes, buttons: window.__pad.buttons, timestamp: performance.now() }]; };
  const friends = [];
  for (let i = 1; i <= 4; i++) friends.push(await open('kbm' + i, `${join}&name=Miner${i}`));
  const pad = await open('pad', `${join}&name=PadPal`, {}, padInit); friends.push(pad);
  const phone = await open('phone', `${join}&name=Phone`, { ...devices['Pixel 7 landscape'] }); friends.push(phone);
  const all = [host, ...friends];
  const full = await Promise.all(all.map(p => waitFor(p, () => window.KIT && KIT.net.players.size === 7)));
  ok('All 7 miners see a full crew of 7 in the lobby', full.every(Boolean), full.map(Number).join(''));
  const eighth = await open('eighth', `${join}&name=TooMany`);
  ok('An 8th player is told the room is full', await waitFor(eighth, () => /full/i.test(document.getElementById('nk-err').textContent)));
  await eighth.context().close();

  // ---- start: one cave for everyone ----
  await host.click('#nk-start', CLICK);
  const running = await Promise.all(all.map(p => waitFor(p, () => window.KR && KR.running && KR.players.size === 7)));
  ok('Start puts every miner in the dig with all 7 there', running.every(Boolean), running.map(Number).join(''));
  console.log(`INFO  planet seed ${await kr(host, () => KR.run.seed)} (TEST_SEED=<that> plays the same planet again)`);
  ok('The wreck\'s hold still has ore and ice lying in it', await waitFor(host, () => { const s = KR.w.site; return !!s && [...KR.ents.values()].filter(E => (E.k === 'ore' || E.k === 'ice') && E.x > s.x - 20 && E.x < s.x + s.w + 20 && Math.abs(E.y - s.cy) < 80).length >= 4; }, null, 10000)); // (asked now: the tool checks further down tidy loose ore away)
  await kr(host, () => { KR.simOff = true; }); await pause(host, 800);
  const sums = await Promise.all(all.map(p => kr(p, () => KR.checksum())));
  ok('Every machine built the same cave from the seed', sums.every(s => s === sums[0]), sums.join(','));
  await kr(host, () => { KR.simOff = false; });
  await host.screenshot({ path: 'tests/out/start-host.png' });
  ok('Everyone starts on the Rig\'s bridge, with the hub strip showing', (await Promise.all(all.map(p => kr(p, () => { const s = KR.station('throttle'); return Math.abs(KR.me.y - s.y) < 3 && Math.abs(KR.me.x - s.x) < 90 && !document.querySelector('.kr-strip').hidden && /DEPTH/.test(document.querySelector('.kr-strip').textContent); })))).every(Boolean));
  { // the vault's relic, looked at before any of the test's own set pieces (a garden, a cistern, a hall) is built over the layer, perhaps over the vault
    const V = await kr(host, () => KR.w.vault);
    ok('The vault\'s relic lies on its plinth on every machine', !!V && (await Promise.all(all.map(p => waitFor(p, v => [...KR.ents.values()].some(E => E.k === 'relic' && Math.abs(E.x - v.x) < 6 && Math.abs(E.y - v.y) < 14), V, 10000)))).every(Boolean), JSON.stringify(V) + '; ' + (await Promise.all(all.map(p => kr(p, () => `${KIT.net.myId.slice(-3)}: ` + [...KR.ents.values()].filter(E => E.k === 'relic').map(E => `${E.rl || '?'} ${Math.round(E.x)},${Math.round(E.y)}`).join(' '))))).join(' | '));
  }

  // ---- the crew: seven people, one for each miner ----
  const f1 = friends[0], f1id = await kr(f1, () => KIT.net.myId);
  const casts = await Promise.all(all.map(p => kr(p, () => JSON.stringify(Object.entries(KR.cast).sort()))));
  ok('Each of the 7 miners is one of the crew, no two the same, and every machine agrees', casts.every(c => c === casts[0]) && new Set(JSON.parse(casts[0]).map(e => e[1])).size === 7, JSON.parse(casts[0]).map(e => e[1]).join());
  await f1.bringToFront(); await kr(f1, () => KR.openCast(true));
  ok('The roster shows seven faces and who plays whom', await waitFor(f1, () => { const c = document.querySelector('.kr-cast'); return !c.hidden && c.querySelectorAll('.kr-card img').length === 7 && c.querySelectorAll('.kr-card.on').length === 1 && c.querySelectorAll('.kr-card.taken').length === 6; }, null, 8000));
  await f1.screenshot({ path: 'tests/out/crew.png' });
  const [mine0, want, other] = await kr(f1, () => { const me = KIT.net.myId, mine = KR.cast[me], want = mine === 'boom' ? 'ada' : 'boom'; return [mine, want, Object.keys(KR.cast).find(id => KR.cast[id] === want)]; });
  await f1.click(`.kr-card[data-id="${want}"]`, CLICK);
  const traded = await Promise.all(all.map(p => waitFor(p, ([a, b, w, m]) => KR.cast[a] === w && KR.cast[b] === m, [f1id, other, want, mine0], 10000)));
  ok('Picking a crewmate\'s character trades places with them, on every machine', traded.every(Boolean), `${mine0} for ${want}`);
  ok('The picker gets that role\'s belt; the one traded with keeps theirs', await waitFor(f1, w => KR.belt.join() === (w === 'boom' ? 'charge,launcher' : 'lance,cutter'), want, 8000) && (await Promise.all(all.filter(p => p !== f1).map(p => kr(p, () => KR.belt.join())))).every(b => b === 'jack,charge'), await kr(f1, () => KR.belt.join()));
  await f1.click('.kr-cast .kr-close', CLICK); await waitFor(f1, () => document.querySelector('.kr-cast').hidden, null, 8000); await kr(f1, () => KR.setBelt('jack', 'charge'));
  const said = await kr(host, id => KR.bark(id, 'hi'), f1id);
  const heard = await Promise.all(all.map(p => waitFor(p, id => { const b = document.querySelector('.kr-bark'); return !!b && !b.hidden && KR.lastBark && KR.lastBark.id === id && b.textContent === KR.lastBark.text; }, f1id, 10000)));
  ok('What one of the crew says shows as a bubble over them on every screen', said && heard.every(Boolean) && new Set(await Promise.all(all.map(p => kr(p, () => KR.lastBark.text)))).size === 1, await kr(host, () => `${KR.lastBark.c}: ${KR.lastBark.text}`));
  await host.screenshot({ path: 'tests/out/bark.png' });

  // ---- moving: keyboard, controller, touch ----
  const own = p => kr(p, () => [KR.me.x, KR.me.y]);
  const a0 = await own(f1); await f1.bringToFront(); await f1.keyboard.down('KeyD');
  await waitFor(f1, a => Math.abs(KR.me.x - a[0]) > 24, a0, 15000); await f1.keyboard.up('KeyD');
  await pause(f1, 400); const a1 = await own(f1);
  ok('A keyboard miner walks', Math.abs(a1[0] - a0[0]) > 24, `${(a1[0] - a0[0]).toFixed(0)} px`);
  ok('The host sees them move', await waitFor(host, ([id, x]) => { const P = KR.players.get(id); return P && P.last && Math.abs(P.last.x - x) < 6; }, [f1id, a1[0]]));
  ok('Other miners see the move through the host', await waitFor(friends[1], ([id, x]) => { const P = KR.players.get(id); return P && P.s && Math.abs(P.s.x - x) < 6; }, [f1id, a1[0]]));
  const p0 = await own(pad); await pad.bringToFront(); await kr(pad, () => { window.__pad.axes[0] = -1; });
  await waitFor(pad, a => Math.abs(KR.me.x - a[0]) > 24, p0, 15000); await kr(pad, () => { window.__pad.axes[0] = 0; });
  const p1 = await own(pad);
  ok('An Xbox controller stick walks the miner', Math.abs(p1[0] - p0[0]) > 24, `${(p1[0] - p0[0]).toFixed(0)} px, device ${await kr(pad, () => KIT.input.device)}`);
  // (a probe between the game's own steps: what the game saw on the step the press arrived, and what the body did with it)
  await kr(pad, () => { const f = KR.frame; KR.__jp = []; KR.__jf = f; KR.__jumped = false; KR.frame = (dt, d) => { const seen = KIT.input.pressed('jump'), mw = KR.menuT - KR.t, g0 = KR.me.ground; f(dt, d); if (KR.me.vy < 0 || !KR.me.ground) KR.__jumped = true; if (seen && KR.__jp.length < 4) KR.__jp.push(`pressed seen: menu wait ${mw.toFixed(2)}, ground ${g0} then ${KR.me.ground}, vy ${Math.round(KR.me.vy)}, climb ${!!KR.me.climb}, hook ${!!KR.hook}, kit menu ${!!KIT.input._menu}, device ${KIT.input.device}`); }; window.__pad.buttons[0].pressed = true; });
  // (the hop is over in half a second: a look from outside every 200 ms can come only after it, so the game's own steps keep the answer)
  const padJump = await waitFor(pad, () => KR.__jumped, null, 5000);
  // (what the miner with the controller is up to, printed with the check: it missed once on the pipeline's first try and did not replay)
  const padHow = padJump ? '' : await kr(pad, async () => { const t0 = KR.t; await new Promise(r => setTimeout(r, 300)); const B = KR.me; return `A held ${KIT.input.down('jump')}, device ${KIT.input.device}, on the ground ${B.ground ? 'yes' : 'no'}, tall ${B.h}, at ${Math.round(B.x)},${Math.round(B.y)}, menu wait ${Math.max(0, KR.menuT - KR.t).toFixed(1)}, open: ${['castOpen', 'bookOpen', 'momOpen', 'skOpen', 'lockerOpen', 'logAt', 'intro', 'pinned', 'dead'].filter(k => KR[k]).join(' ') || 'nothing'}, the clock moved ${(KR.t - t0).toFixed(2)} s in 0.3, focus ${document.hasFocus()}`; });
  const padSaw = await kr(pad, () => { KR.frame = KR.__jf; return KR.__jp.length ? KR.__jp.join('; ') : 'the game never saw the press'; });
  await kr(pad, () => { window.__pad.buttons[0].pressed = false; });
  ok('The A button jumps', padJump, padJump ? '' : `${padHow}; ${padSaw}`);
  ok('A phone shows the touch buttons: jump, dig, tool, build, use, kick, roll, lamp, hub (and no skill button until there is a move to make)', await kr(phone, () => document.getElementById('nk-touch').classList.contains('on') && [...document.querySelectorAll('#nk-touch .tb')].filter(b => !b.hidden).map(b => b.textContent).join() === 'JUMP,DIG,TOOL,BUILD,USE,KICK,ROLL,LAMP,HUB' && !!document.querySelector('#nk-touch .tb[data-act="skill"][hidden]')));
  const cdp = await phone.context().newCDPSession(phone);
  const t0 = await own(phone);
  const tp = (type, x, y) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: type === 'touchEnd' ? [] : [{ x, y, id: 1 }] });
  await tp('touchStart', 150, 250); for (let i = 1; i <= 6; i++) { await tp('touchMove', 150 + i * 10, 250); await pause(phone, 30); }
  await waitFor(phone, a => Math.abs(KR.me.x - a[0]) > 24, t0, 15000); await tp('touchEnd');
  const t1 = await own(phone);
  ok('The touch stick walks the miner', Math.abs(t1[0] - t0[0]) > 24, `${(t1[0] - t0[0]).toFixed(0)} px`);
  // a quality level is a pixel ratio: on a sharp screen (this phone's) the canvas changes its size in pixels when the level does, and Auto does that mid-dig
  const fits = p => kr(p, () => { const c = document.getElementById('cv'), V = KR.view, s = c.height / 270 >= 2 ? Math.round(c.height / 270) : c.height / 270; return V.scale === s && V.vw === Math.ceil(c.width / s) && V.vh === Math.ceil(c.height / s) ? c.height : 0; });
  const q0 = await fits(phone); await kr(phone, () => KIT.quality.set('high')); await pause(phone, 1200); const q1 = await fits(phone); await kr(phone, () => KIT.quality.set('low')); await pause(phone, 1200); const q2 = await fits(phone);
  ok('On a sharp screen the picture still fits the canvas after the quality level changes', q0 > 0 && q1 > q0 && q2 === q0, `the canvas is ${q0} px tall, then ${q1}, then ${q2}`);

  // ---- a phone: no zoom by accident (src/kit/nozoom.js) ----
  // Two thumbs are a pinch to a phone's browser, and an iPhone ignores what the page says about zooming. The test
  // browser obeys the page, so the page's own settings are taken away for these checks and put back after them.
  {
    const own0 = await likeSafari(phone), jb = await mid(phone, '#nk-touch .tb[data-act="jump"]');
    await phone.bringToFront(); await waitFor(phone, () => KR.t > KR.menuT, null, 8000);
    await touch(cdp, 'touchStart', [{ x: 150, y: 250, id: 1 }]); await touch(cdp, 'touchStart', [{ x: 150, y: 250, id: 1 }, { x: jb[0], y: jb[1], id: 2 }]);
    for (let i = 1; i <= 10; i++) { await touch(cdp, 'touchMove', [{ x: 150 - i * 6, y: 250, id: 1 }, { x: jb[0], y: jb[1] - i * 4, id: 2 }]); await phone.waitForTimeout(30); }
    const both = await waitFor(phone, () => KIT.input._tmove.x < -0.5 && KIT.input._touch.has('jump'), null, 5000), was = await kr(phone, () => `stick ${KIT.input._tmove.x.toFixed(2)}, JUMP held ${KIT.input._touch.has('jump')}`);
    await touch(cdp, 'touchEnd', []); await drawn(phone);
    ok('On a phone, the stick thumb and a thumb on JUMP moving apart do not zoom the game, and both keep working', both && (await zoomOf(phone)) === 1, `zoom ${await zoomOf(phone)}, ${was}`);
    for (let i = 0; i < 3 && (await zoomOf(phone)) > 1; i++) await pinch(phone, cdp, 430, 180, 150, 20); // (a page the check above found zoomed: back out first, so the next check stands by itself)
    // zoomed anyway: a pinch the page never sees as touches
    await kr(phone, () => { window.__fits = 0; addEventListener('resize', () => window.__fits++); });
    await cdp.send('Input.synthesizePinchGesture', { x: 430, y: 180, scaleFactor: 2, relativeSpeed: 800 });
    const bar = await waitFor(phone, () => { const b = document.getElementById('nk-unzoom'); return !!b && /Pinch two fingers together/.test(b.textContent); }, null, 5000), z1 = await zoomOf(phone);
    for (let i = 0; i < 3 && (await zoomOf(phone)) > 1; i++) await pinch(phone, cdp, 430, 180, 150, 20);
    ok('A game page that is zoomed anyway says how to get back, and steps aside so a pinch zooms it back out', bar && z1 > 1.5 && (await zoomOf(phone)) === 1 && await waitFor(phone, () => !document.getElementById('nk-unzoom'), null, 5000), `zoomed to ${z1}, then ${await zoomOf(phone)}`);
    ok('...and then the picture is fitted to the window again', await waitFor(phone, () => window.__fits > 0, null, 5000) && (await fits(phone)) === q0, `told to fit ${await kr(phone, () => window.__fits)} times, the canvas is ${await fits(phone)} px tall (it was ${q0})`);
    // two quick taps in one place are a double tap to the browser, and must still be two taps to the game, each counted once.
    // POOP's briefing turns its page at the first; its Next button moves with the page's text, so the second lands on a line of text
    await kr(phone, () => { KR.openBrief(true); document.querySelector('.kr-brief .kr-next').click(); window.__taps = []; window.__tapped = e => window.__taps.push((e.target.className || e.target.tagName) + (e.isTrusted ? '' : ' (passed on by hand)')); document.addEventListener('click', window.__tapped, true); });
    const nb = await mid(phone, '.kr-brief .kr-next');
    for (let i = 0; i < 2; i++) { await touch(cdp, 'touchStart', [{ x: nb[0], y: nb[1], id: 1 }]); await phone.waitForTimeout(40); await touch(cdp, 'touchEnd', []); await phone.waitForTimeout(70); }
    const two = await waitFor(phone, () => window.__taps.length >= 2, null, 5000); await drawn(phone);
    const taps = await kr(phone, () => { document.removeEventListener('click', window.__tapped, true); return { reached: window.__taps, page: KR.briefP + 1 }; });
    ok('Two quick taps in one place are two taps to the game: none is lost to a double tap, none counts twice, and nothing zooms', two && taps.reached.length === 2 && taps.page === 3 && (await zoomOf(phone)) === 1, `${JSON.stringify(taps.reached)}, the briefing went from page 2 to page ${taps.page}, zoom ${await zoomOf(phone)}`);
    await kr(phone, () => KR.openBrief(false)); await own0();
  }

  // ---- digging: hold the burner on the rock in front until it is gone, for everyone ----
  const spot = await kr(host, () => KR.makeSpot());
  const grain = spot ? Math.floor(spot.ty / 4) * 800 + Math.floor(spot.tx / 4) : -1;
  await waitFor(f1, i => KR.w.mat[i - 5] === 0 && KR.w.mat[i] === 1, grain, 15000);
  await kr(f1, s => KR.goto(s.x, s.y), spot);
  await f1.bringToFront(); await f1.keyboard.down('KeyJ');
  const dugHost = await waitFor(host, i => KR.w.mat[i] === 0, grain, 20000);
  ok('Holding dig burns the rock in front away, on the host', grain > 0 && dugHost, `grain ${grain}`);
  ok('Every other miner sees the hole', (await Promise.all(friends.slice(1).map(p => waitFor(p, i => KR.w.mat[i] === 0, grain, 10000)))).every(Boolean));
  const x0 = await kr(f1, () => KR.me.x); await f1.keyboard.down('KeyD');
  const walkedIn = await waitFor(f1, x => KR.me.x > x + 14, x0, 25000); await f1.keyboard.up('KeyD'); await f1.keyboard.up('KeyJ');
  ok('The burn is taller than a miner: burning forward makes a tunnel to walk down', walkedIn, `${((await kr(f1, () => KR.me.x)) - x0).toFixed(0)} px in`);
  await pause(host, 600);
  const tun = await kr(host, ([s, id]) => { const w = KR.w, q = KR.players.get(id).last, c0 = Math.floor((s.x + 12) / 4), c1 = Math.floor(q.x / 4), r = s.y / 4 - 1; let roof = 0, loose = 0; for (let x = c0; x <= c1; x++) { if (w.mat[(r - 7) * 800 + x] === 0) roof++; for (let y = r - 8; y <= r + 1; y++) { const m = w.mat[y * 800 + x]; if (m === 11 || m === 4) loose++; } } return { y: q.y, roof, cols: c1 - c0 + 1, loose }; }, [spot, f1id]);
  ok('A level burn leaves a level tunnel with room for the helmet, and nothing lying in it: what burns is gone', tun.y === spot.y && tun.cols >= 2 && tun.roof === tun.cols && tun.loose === 0, JSON.stringify(tun));
  await f1.mouse.move(700, 250); await f1.mouse.down();
  ok('The mouse reaches the game: a left click fires the burner where the cursor points', await waitFor(f1, () => KR.swing > 0 && Math.abs(KR.aim) < 1, null, 8000), `aim ${(await kr(f1, () => KR.aim)).toFixed(2)}`);
  ok('Everyone sees the burner working in that miner\'s hands', (await Promise.all([host, friends[1]].map(p => waitFor(p, id => { const P = KR.players.get(id); return P && P.s && P.s.s > 0 && (P.s.w | 0) === 0; }, f1id, 8000)))).every(Boolean));
  await f1.mouse.up();
  // aimed down and ahead it cuts stairs, and the miner goes down them without a jump
  const y0 = await kr(f1, () => KR.me.y), aimAt = await kr(f1, () => KR.view.toScreen(KR.me.x + 120, KR.me.y + 107));
  await f1.mouse.move(aimAt.x, aimAt.y); await f1.mouse.down(); await f1.keyboard.down('KeyD');
  const wentDown = await waitFor(f1, y => KR.me.y >= y + 16, y0, 25000); await f1.keyboard.up('KeyD'); await f1.mouse.up();
  ok('Aimed down and ahead, the burner cuts stairs and the miner walks down them', wentDown, `${((await kr(f1, () => KR.me.y)) - y0).toFixed(0)} px down`);
  await f1.keyboard.down('KeyA'); const cameUp = await waitFor(f1, y => KR.me.y <= y, y0, 15000); await f1.keyboard.up('KeyA');
  ok('And walks back up them', cameUp, `${((await kr(f1, () => KR.me.y)) - y0).toFixed(0)} px from where the stairs began`);
  ok('The host counts the grains dug for that miner', await kr(host, id => KR.stats[id].dug >= 12, f1id), `${await kr(host, id => KR.stats[id].dug, f1id)} grains`);
  await f1.screenshot({ path: 'tests/out/dig.png' });

  // ---- getting about: a low roof is ducked under and a small step is walked up, with no button for either ----
  const low = await kr(host, () => {
    const s = KR.makeSpot(), cx = (s.x - 2) / 4 - 5, cy = s.y / 4;
    for (let x = cx + 2; x <= cx + 24; x++) for (let y = cy - 9; y < cy; y++) KR.setCell(x, y, (x >= cx + 10 && x <= cx + 15 && y <= cy - 6) || x === cx + 16 || (x >= cx + 19 && y >= cy - 3) ? 1 : 0); // a hall with a bar across it five grains off the floor, a wall at the end of the bar for now (so the miner stops under it by themselves: nothing here is timed), then a step three grains high
    return { x: s.x, y: s.y, cx, cy };
  });
  await waitFor(f1, L => KR.w.mat[(L.cy - 7) * 800 + L.cx + 12] === 1 && KR.w.mat[(L.cy - 2) * 800 + L.cx + 12] === 0 && KR.w.mat[(L.cy - 2) * 800 + L.cx + 20] === 1 && KR.w.mat[(L.cy - 5) * 800 + L.cx + 22] === 0, low, 15000);
  await kr(f1, L => KR.goto(L.x, L.y), low); await pause(f1, 400); await f1.keyboard.down('KeyD');
  const ducked = await waitFor(f1, L => KR.me.h === 16 && KR.me.x > (L.cx + 12) * 4 && KR.me.y === L.y, low, 10000); await f1.keyboard.up('KeyD');
  ok('A miner walks under a low roof by ducking, without a button', ducked, JSON.stringify(await kr(f1, L => [Math.round(KR.me.x - L.x), KR.me.y - L.y, KR.me.h], low)));
  ok('Everyone sees them ducked', (await Promise.all([host, friends[1]].map(p => waitFor(p, id => { const P = KR.players.get(id); return P && P.s && (P.s.l & 4) === 4; }, f1id, 8000)))).every(Boolean));
  await kr(host, L => { for (let y = L.cy - 9; y < L.cy; y++) KR.setCell(L.cx + 16, y, 0); }, low); // the wall goes, and they walk on
  await waitFor(f1, L => KR.w.mat[(L.cy - 2) * 800 + L.cx + 16] === 0 && KR.w.mat[(L.cy - 8) * 800 + L.cx + 16] === 0, low, 15000);
  await f1.keyboard.down('KeyD');
  const upStep = await waitFor(f1, L => KR.me.x > (L.cx + 21) * 4 && KR.me.y === (L.cy - 3) * 4 && KR.me.h === 24 && KR.me.ground, low, 10000); await f1.keyboard.up('KeyD');
  ok('Past it they stand up again, and the boots walk up a step of three grains', upStep, JSON.stringify(await kr(f1, L => [Math.round(KR.me.x - L.x), KR.me.y - L.y, KR.me.h], low)));

  // ---- cave-in: rock left hanging in mid-air comes down as rubble ----
  await kr(host, () => { for (let y = 18; y < 32; y++) for (let x = 96; x < 110; x++) KR.setCell(x, y, 2); for (let x = 110; x < 172; x++) { KR.setCell(x, 24, 1); KR.setCell(x, 25, 1); } });
  await pause(host, 300); await kr(host, () => KR.bite(113 * 4 + 2, 100, 0, 30));
  ok('Rock cut loose caves in and falls as rubble', await waitFor(host, () => { const w = KR.w; let lump = 0, gravel = 0; for (let y = 18; y < 32; y++) for (let x = 96; x < 110; x++) if (w.mat[y * 800 + x] === 2) lump++; for (let y = 32; y < 110; y++) for (let x = 84; x < 122; x++) if (w.mat[y * 800 + x] === 11) gravel++; return lump === 0 && gravel > 100; }, null, 15000));
  ok('The rest of the rock stays put', await kr(host, () => KR.w.mat[24 * 800 + 150] === 1));

  // ---- sand and water fall, and everyone ends up with the same grains ----
  const [sand, sand0] = await kr(host, () => { const w = KR.w; let n = 0; for (let i = 0; i < w.mat.length; i++) if (w.mat[i] === 4) n++; for (let y = 160; y < 560; y++) for (let x = 20; x < 780; x++) { const i = y * 800 + x; let free = w.back[i] !== 0 && w.back[i] !== 8; for (let k = 0; k < 6 && free; k++) free = w.mat[i + k * 800] === 0; if (free) { KR.setCell(x, y, 4); KR.setCell(x + 1, y, 12); return [i, n]; } } return [-1, n]; });
  // (wherever it has got to: it has left where it was put, and the world has one grain of sand more than it had. Looking for it straight below only
  // caught it while it fell: on a slope it lands and slides on down, out of its column within a fifth of a second, and the check failed on such a planet)
  ok('Sand with nothing under it falls', await waitFor(host, ([i, n0]) => { const m = KR.w.mat; if (i < 0 || m[i] === 4) return false; let n = 0; for (let j = 0; j < m.length; j++) if (m[j] === 4) n++; return n === n0 + 1; }, [sand, sand0], 8000));
  ok('Water with nothing under it falls too', await waitFor(host, i => KR.w.mat[i + 1] === 0, sand, 8000));
  await kr(host, () => { KR.simOff = true; }); await pause(host, 1500);
  const hs = await kr(host, () => KR.checksum());
  const same = await Promise.all(friends.map(p => waitFor(p, h => KR.checksum() === h, hs, 20000)));
  ok('After digging, a cave-in, sand and water, every machine has the same grains', same.every(Boolean), same.map(Number).join(''));
  await kr(host, () => { KR.simOff = false; });
  await kr(f1, () => KR.home());

  // ---- the Rig: the throttle starts the drill, and the hull goes down the same for everyone ----
  const f3 = friends[2], f3id = await kr(f3, () => KIT.net.myId);
  const at = async (p, id, dx = 0) => { await kr(p, ([id, dx]) => { const s = KR.station(id); KR.goto(s.x + dx, s.y); }, [id, dx]); await p.bringToFront(); await pause(p, 500); };
  ok('POOP\'s to-do list starts with the drill being off', (await Promise.all(all.map(p => kr(p, () => KR.todo()[0] === 'thr')))).every(Boolean));
  const cy0 = await kr(host, () => KR.rig.cy);
  await at(f3, 'throttle');
  ok('Standing at the throttle, the prompt says what the use button will do', await waitFor(f3, () => /Throttle is OFF/.test(document.querySelector('.nk-prompt').textContent), null, 8000));
  await f3.keyboard.press('KeyE');
  ok('Using the throttle starts the drill, on the host', await waitFor(host, () => KR.rig.thr === 1, null, 10000));
  ok('Every miner sees the drill turning', (await Promise.all(all.map(p => waitFor(p, () => KR.rig.thr === 1, null, 10000)))).every(Boolean));
  await kr(host, () => KR.rigSet({ thr: 2 }));
  ok('The drill grinds the rock under it and the Rig goes down', await waitFor(host, c => KR.rig.cy >= c + 3, cy0, 120000), `${await kr(host, () => KR.rig.cy)} from ${cy0}` + await kr(host, () => { const R = KR.rig; return `; thr ${R.thr} fuel ${R.fuel.toFixed(2)} heat ${R.heat.toFixed(2)} cool ${R.cool.toFixed(2)} jam ${R.jam} brk ${R.brk} scram ${R.scram} held ${R.held} work ${(+R.work || 0).toFixed(2)} prog ${(+R.prog || 0).toFixed(2)} sim ${KR.simOff ? 'off' : 'on'}`; }));
  await kr(host, () => KR.rigSet({ thr: 0 })); await pause(host, 1200);
  const cyNow = await kr(host, () => KR.rig.cy);
  ok('Every miner\'s Rig is at the same depth', (await Promise.all(all.map(p => waitFor(p, c => KR.rig.cy === c, cyNow, 10000)))).every(Boolean), `${cyNow}`);
  ok('A miner aboard rides down with it and keeps their feet', await waitFor(f3, () => KR.me.ground && Math.abs(KR.me.y - KR.station('throttle').y) < 2, null, 10000));
  await kr(host, () => { KR.simOff = true; }); await pause(host, 1500);
  const rsum = await kr(host, () => KR.checksum());
  ok('After the Rig moved, every machine still has the same grains', (await Promise.all(friends.map(p => waitFor(p, h => KR.checksum() === h, rsum, 20000)))).every(Boolean));
  await kr(host, () => { KR.simOff = false; });
  await f3.screenshot({ path: 'tests/out/rig.png' });

  // ---- keeping it alive: a jam, a tripped breaker, a low reactor, too much heat ----
  await kr(host, () => KR.rigSet({ jam: 3, brk: 1, fuel: 0.1, ore: 3, heat: 0.9, cool: 0.6 }));
  ok('POOP\'s to-do list names everything that is wrong, for everyone', (await Promise.all(all.map(p => waitFor(p, () => { const t = KR.todo(); return ['jam', 'brk', 'hot', 'fuel'].every(k => t.includes(k)); }, null, 10000)))).every(Boolean), (await kr(f3, () => KR.todo())).join(','));
  await at(f3, 'motor'); for (let k = 0; k < 3; k++) { await waitFor(f3, () => KR.kickT === 0, null, 8000); await f3.keyboard.press('KeyQ'); await waitFor(host, n => KR.rig.jam <= n, 2 - k, 8000); }
  ok('Three kicks free a jammed drill motor', await waitFor(host, () => KR.rig.jam === 0, null, 8000));
  await at(f3, 'breaker'); await f3.keyboard.press('KeyE');
  ok('The breaker resets at its switch', await waitFor(host, () => KR.rig.brk === 0, null, 8000));
  await at(f3, 'reactor'); await f3.keyboard.press('KeyE');
  ok('Stoking the reactor turns hopper ore into fuel', await waitFor(host, () => KR.rig.ore === 2 && KR.rig.fuel > 0.12, null, 8000));
  await at(f3, 'valve'); await f3.keyboard.press('KeyE');
  ok('Flushing the coolant brings the heat down', await waitFor(host, () => KR.rig.heat < 0.65, null, 8000));
  ok('The list clears as things get fixed', await waitFor(f1, () => !KR.todo().some(k => ['jam', 'brk', 'hot'].includes(k)), null, 10000));
  ok('The host counts the fixes', await kr(host, id => KR.stats[id].fixes >= 3, f3id), `${await kr(host, id => KR.stats[id].fixes, f3id)}`);
  await f3.keyboard.press('Tab');
  ok('Tab opens the hub: blueprint, vitals, the to-do list and all 7 of the crew', await waitFor(f3, () => { const h = document.querySelector('.kr-hub'); return h && !h.hidden && h.querySelectorAll('.kr-crew > div').length === 7 && /FUEL/.test(h.textContent); }, null, 8000));
  await f3.screenshot({ path: 'tests/out/hub.png' }); await f3.keyboard.press('Tab');

  // ---- packs: what a miner touches goes in their pack, and the chute puts it in the hopper ----
  const here = await kr(f3, () => [KR.me.x, KR.me.y]);
  await waitFor(host, ([id, x]) => { const P = KR.players.get(id); return P && P.last && Math.abs(P.last.x - x) < 6; }, [f3id, here[0]], 8000);
  const chunks = await kr(host, a => [KR.spawnEnt('ore', a[0] + 3, a[1] - 14), KR.spawnEnt('shard', a[0] - 3, a[1] - 14), KR.spawnEnt('ice', a[0], a[1] - 20)], here);
  ok('Ore, ice and crystal a miner touches go in their pack', await waitFor(f3, () => KR.pack.join() === '1,1,1', null, 10000), (await kr(f3, () => KR.pack)).join() + await kr(host, ([ids, id, a]) => { // (if it ever fails: where the host has the chunks, the miner and everyone's packs)
    const P = KR.players.get(id), q = P && P.last; const pk = k => (KR.packs.get(k) || [0, 0, 0]).join(''); if (pk(id) === '111') return '';
    return ' | host: miner ' + (q ? `${(q.x - a[0]).toFixed(1)},${(q.y - a[1]).toFixed(1)}${q.d ? ' dead' : ''}` : 'unseen') + ', chunks ' + ids.map(i => { const E = KR.ents.get(i); return E ? `${E.k} ${(E.x - a[0]).toFixed(1)},${(E.y - a[1]).toFixed(1)} v${Math.round(E.vx)},${Math.round(E.vy)} age ${E.age.toFixed(1)}` : 'gone'; }).join('; ') + ', packs ' + [...KR.players.keys()].map(pk).join(' ');
  }, [chunks, f3id, here]));
  const hop0 = await kr(host, () => [KR.rig.ore, KR.rig.cool]);
  await at(f3, 'chute'); await f3.keyboard.press('KeyE');
  ok('Emptying the pack down the chute fills the hopper and tops up the coolant', await waitFor(host, a => KR.rig.ore === a[0] + 1 && KR.rig.shards === 1 && KR.rig.cool > a[1], hop0, 10000) && await waitFor(f3, () => KR.pack.join() === '0,0,0', null, 8000));
  ok('Every miner sees the hopper fill', (await Promise.all(all.map(p => waitFor(p, n => KR.rig.ore === n, hop0[0] + 1, 8000)))).every(Boolean));
  ok('The host counts the haul for that miner (1 + 3)', await kr(host, id => KR.stats[id].ore === 4, f3id));

  // ---- a thin deck holds: a room cut in a spot's rock, a floor two grains thick across it with air under it, chunks dropped from every height ----
  const deck = await kr(host, () => {
    const s = KR.makeSpot(600), cx = (s.x - 2) / 4 - 5, cy = s.y / 4; // (the room stays inside the block makeSpot found solid: nothing is filled in, so nothing near is buried)
    for (let x = cx + 1; x <= cx + 25; x++) for (let y = cy - 13; y <= cy + 5; y++) KR.setCell(x, y, y === cy - 1 || y === cy ? 2 : 0);
    const ids = []; for (let k = 0; k < 23; k++) ids.push(KR.spawnEnt(['ore', 'ice', 'shard'][k % 3], (cx + 2 + k) * 4 + 2, (cy - 1) * 4 - 8 - k * 1.5));
    return { y: (cy - 1) * 4, ids };
  });
  await pause(host, 2500);
  ok('Chunks dropped on a deck two grains thick land on it, however far they fell', await kr(host, d => d.ids.every(id => { const E = KR.ents.get(id); return E && E.y < d.y; }), deck), `${await kr(host, d => d.ids.filter(id => { const E = KR.ents.get(id); return !E || E.y >= d.y; }).length, deck)} of 23 went through`);
  await kr(host, d => { for (const id of d.ids) KR.ents.delete(id); }, deck);

  // ---- air: a line from the airlock door, and the suit's own tank beyond it ----
  await kr(host, () => { const R = KR.rig; for (let x = R.cx - 24; x < R.cx; x++) { for (let y = R.cy + 28; y < R.cy + 38; y++) KR.setCell(x, y, x < R.cx - 22 ? 1 : 0); for (const y of [26, 27, 38, 39]) KR.setCell(x, R.cy + y, 1); } }); // a corridor with a roof, so nothing loose falls into it
  await kr(f1, () => { const R = KR.rig; KR.goto(R.cx * 4 + 34, R.cy * 4 + 152); }); await pause(f1, 800);
  await f1.bringToFront(); await f1.keyboard.down('KeyA');
  const clipped = await waitFor(f1, () => KR.line && KR.line.d === 1 && KR.me.x < KR.rig.cx * 4 - 20, null, 25000); await f1.keyboard.up('KeyA');
  ok('Walking out of the airlock clips an air line to the suit', clipped, `${await kr(f1, () => JSON.stringify([KR.line, Math.round(KR.me.x - KR.rig.cx * 4)]))}`);
  ok('The host and the other miners see the line', await waitFor(host, id => { const P = KR.players.get(id); return P.line && P.last && (P.last.l & 2); }, f1id, 8000) && await waitFor(friends[1], id => !!KR.players.get(id).line, f1id, 8000));
  await f1.screenshot({ path: 'tests/out/line.png' });
  await kr(f1, s => KR.goto(s.x, s.y), spot);
  ok('Away from the Rig with no line, the suit\'s own air runs down', await waitFor(f1, () => !KR.line && KR.tank < 0.99, null, 20000));
  await kr(f1, () => KR.home());
  ok('Back aboard, the line is stowed and the suit fills up again', await waitFor(f1, () => !KR.line && KR.tank > 0.995, null, 20000) && await waitFor(friends[1], id => !KR.players.get(id).line, f1id, 8000));

  // ---- creatures: a rock-eater chews through the hull, a burner through the hole kills it, the hole gets patched ----
  // (packed rock beside the hull first, so whatever cave the seed put there can't drop it)
  const eid = await kr(host, () => { const R = KR.rig; for (let x = R.cx - 30; x < R.cx; x++) for (let y = R.cy + 58; y < R.cy + 84; y++) KR.setCell(x, y, 1); const id = KR.spawnEnt('eater', R.cx * 4 - 40, R.cy * 4 + 282); KR.ents.get(id).ty = 282; return id; });
  ok('Every miner sees the rock-eater', (await Promise.all(friends.map(p => waitFor(p, id => KR.ents.has(id) && KR.ents.get(id).k === 'eater', eid, 10000)))).every(Boolean));
  ok('It burrows to the hull and chews a breach in it', await waitFor(host, () => KR.rig.breaches.length === 1 && KR.rig.hull < 1, null, 120000), `hull ${await kr(host, () => KR.rig.hull)}, eater ${await kr(host, id => { const E = KR.ents.get(id), R = KR.rig; return E ? [Math.round(E.x - R.cx * 4), Math.round(E.y - R.cy * 4), E.st].join() : 'gone'; }, eid)}`);
  ok('Everyone\'s to-do list says to patch it', (await Promise.all(all.map(p => waitFor(p, () => KR.todo().some(k => k.startsWith('breach')), null, 10000)))).every(Boolean));
  await kr(f3, () => { const R = KR.rig, b = R.breaches[0]; KR.goto(R.cx * 4 + 22, R.cy * 4 + b[2] + 14); KR.me.face = -1; }); await f3.bringToFront(); await pause(f3, 500);
  await f3.screenshot({ path: 'tests/out/breach.png' });
  await f3.keyboard.down('KeyJ');
  ok('A burner fired through the hole kills it, and the host counts the kill', await waitFor(host, ([id, pid]) => !KR.ents.has(id) && KR.stats[pid].kills === 1, [eid, f3id], 40000));
  await f3.keyboard.up('KeyJ'); await pause(f3, 300); await f3.keyboard.down('KeyE');
  ok('Holding use at the hole patches the hull', await waitFor(host, () => KR.rig.breaches.length === 0, null, 30000)); await f3.keyboard.up('KeyE');
  // frost mites go for a lamp that's on, and a boot deals with one
  await kr(f1, s => KR.goto(s.x, s.y), spot); await pause(f1, 800);
  await kr(host, s => { for (let k = 0; k < 3; k++) KR.spawnEnt('mite', s.x + k, s.y - 14); }, spot);
  ok('Frost mites bite a miner whose lamp is on', await waitFor(f1, () => KR.suit < 0.99, null, 20000), `suit ${await kr(f1, () => KR.suit)}`);
  await f1.bringToFront(); const k0 = await kr(host, id => KR.stats[id].kills, f1id);
  for (let k = 0; k < 8 && (await kr(host, id => KR.stats[id].kills, f1id)) === k0; k++) { await waitFor(f1, () => KR.kickT === 0, null, 8000); await kr(host, a => KR.spawnEnt('mite', a.x + 12, a.y - 8), spot); await f1.keyboard.press('KeyQ'); await pause(f1, 700); }
  ok('A kick splats a mite', await kr(host, ([id, n]) => KR.stats[id].kills > n, [f1id, k0]));
  await kr(host, () => { for (const E of [...KR.ents.values()]) if (E.k === 'mite') KR.ents.delete(E.id); });
  await kr(f1, () => KR.home());

  // ---- the tool belt: the locker, and each of the seven tools ----
  const f4 = friends[3], f4id = await kr(f4, () => KIT.net.myId);
  const countIn = (p, m, s, r = 80) => kr(p, ([m, s, r]) => { const w = KR.w, cx = Math.floor(s.x / 4), cy = Math.floor(s.y / 4), q = Math.ceil(r / 4); let n = 0; for (let y = cy - q; y <= cy + q; y++) for (let x = cx - q; x <= cx + q; x++) if (w.mat[y * 800 + x] === m) n++; return n; }, [m, s, r]);
  ok('Everyone has a belt: the pickaxe in hand and two tools', (await Promise.all(all.map(p => kr(p, () => { const s = document.querySelectorAll('.kr-belt .kr-slot'); return !document.querySelector('.kr-belt').hidden && s.length === 3 && s[0].classList.contains('on') && KR.held === 0 && KR.belt.join() === 'jack,charge'; })))).every(Boolean));
  await at(f4, 'locker');
  ok('At the locker in the airlock, the prompt offers it', await waitFor(f4, () => /Tool locker/.test(document.querySelector('.nk-prompt').textContent), null, 8000));
  await f4.keyboard.press('KeyE');
  ok('Use opens the locker with the seven tools, and the six gadgets locked until the crew wins them', await waitFor(f4, () => { const l = document.querySelector('.kr-locker'); return !l.hidden && l.querySelectorAll('button.kr-tool').length === 13 && l.querySelectorAll('button.kr-tool.locked').length === 6 && l.querySelectorAll('.kr-tool.own').length === 1 && l.querySelectorAll('.kr-tool.on').length === 2; }, null, 8000));
  await f4.screenshot({ path: 'tests/out/locker.png' });
  await f4.click('.kr-tool[data-id="lance"]', CLICK);
  ok('Picking a tool puts it on the belt in place of the older one', await waitFor(f4, () => KR.belt.join() === 'charge,lance' && /lance/i.test(document.querySelectorAll('.kr-belt .kr-slot')[2].textContent), null, 8000), (await kr(f4, () => KR.belt)).join());
  await waitFor(f4, () => KR.t > KR.menuT, null, 8000); await f4.keyboard.press('KeyE');
  ok('Use again closes the locker', await waitFor(f4, () => document.querySelector('.kr-locker').hidden && !KR.lockerOpen, null, 8000));
  await f4.keyboard.press('KeyR');
  ok('The swap key puts a belt tool in the miner\'s hands, and the host and the others see it', await waitFor(f4, () => KR.held === 1, null, 8000) && await waitFor(host, id => KR.players.get(id).last.w === 2, f4id, 8000) && await waitFor(f1, id => { const P = KR.players.get(id); return P.s && P.s.w === 2; }, f4id, 8000));
  await pad.bringToFront(); await kr(pad, () => { window.__pad.buttons[5].pressed = true; }); const padSwap = await waitFor(pad, () => KR.held === 1, null, 8000); await kr(pad, () => { window.__pad.buttons[5].pressed = false; });
  ok('The controller\'s right bumper swaps tools too', padSwap);
  // jackhammer
  const spot2 = await kr(host, () => KR.makeSpot()), g2 = Math.floor(spot2.ty / 4) * 800 + Math.floor(spot2.tx / 4);
  await waitFor(f4, i => KR.w.mat[i - 5] === 0 && KR.w.mat[i] === 1, g2, 15000);
  await kr(f4, s => { KR.setBelt('jack', 'charge'); KR.hold(1); KR.goto(s.x, s.y); KR.me.face = 1; }, spot2); await f4.bringToFront(); await pause(f4, 600);
  await f4.keyboard.down('KeyJ');
  ok('The jackhammer chews into the rock and runs hot', await waitFor(host, i => KR.w.mat[i] === 0, g2, 20000) && await kr(f4, () => KR.heat > 0.05), `heat ${(await kr(f4, () => KR.heat)).toFixed(2)}`);
  await f4.keyboard.up('KeyJ');
  // charges
  const airB = await countIn(host, 0, spot2); await kr(f4, () => KR.hold(2)); await waitFor(f4, () => KR.toolT === 0, null, 8000); await f4.keyboard.press('KeyJ');
  const mood0 = await kr(host, () => KR.run.mood);
  ok('A thrown charge sticks to the rock, and everyone sees it', await waitFor(host, () => [...KR.ents.values()].some(E => E.k === 'charge' && E.stuck), null, 8000) && (await Promise.all(friends.map(p => waitFor(p, () => [...KR.ents.values()].some(E => E.k === 'charge'), null, 8000)))).every(Boolean), `${await kr(f4, () => KR.ammo.charge)} left`);
  await f4.screenshot({ path: 'tests/out/charge.png' });
  ok('It goes off and leaves a hole in the rock', await waitFor(host, ([s, a]) => { const w = KR.w, cx = Math.floor(s.x / 4), cy = Math.floor(s.y / 4); let n = 0; for (let y = cy - 20; y <= cy + 20; y++) for (let x = cx - 20; x <= cx + 20; x++) if (w.mat[y * 800 + x] === 0) n++; return n > a + 120; }, [spot2, airB], 40000), `${(await countIn(host, 0, spot2)) - airB} grains gone`);
  ok('The planet feels a blast: its mood sours', await waitFor(host, m => KR.run.mood < m - 0.02, mood0, 8000), `${mood0.toFixed(3)} to ${(await kr(host, () => KR.run.mood)).toFixed(3)}`);
  ok('Standing next to your own charge kills you: the world hurts everyone', await waitFor(f4, () => KR.dead > 0 && /BLOWN/.test(document.querySelector('.kr-dead').textContent), null, 15000) && await waitFor(host, id => KR.stats[id].deaths === 1, f4id, 8000));
  await waitFor(f4, () => !KR.dead, null, 40000);
  // drill lance (how: what the miner holding the tool is up to, printed with the check, since a miss here does not always replay)
  const how = p => kr(p, () => `dead ${(+KR.dead || 0).toFixed(1)}, in hand ${KR.held} of ${KR.belt.join('+')}, at ${Math.round(KR.me.x)},${Math.round(KR.me.y)} facing ${KR.me.face}, on the ground ${KR.me.ground ? 'yes' : 'no'}, pinned ${KR.pinned ? 'yes' : 'no'}, locker ${KR.lockerOpen ? 'open' : 'shut'}, menu wait ${Math.max(0, KR.menuT - KR.t).toFixed(1)}, suit ${Math.round(KR.suit * 100)}, air ${Math.round(KR.tank * 100)}, focus ${document.hasFocus()}; ${window.__pin || 'never pinned'}; ${window.__low || 'air never under half'}; told: ${[...document.querySelectorAll('.nk-feed div')].slice(-3).map(d => d.textContent.slice(0, 60)).join(' / ') || 'nothing'}`);
  const fate = id => kr(host, id => `deaths ${(KR.stats[id] || {}).deaths}, the diary's last: ${(KR.run.diary || []).slice(-2).map(e => e.x).join(' / ') || 'nothing'}`, id);
  const spot3 = await kr(host, () => KR.makeSpot()), g3 = Math.floor(spot3.ty / 4) * 800 + Math.floor((spot3.tx + 44) / 4);
  // (the cave itself has to have reached this miner's machine, not only the rock beside it, which may have been soil all along: a miner put there before it has arrives inside solid rock, pinned, with a lance in hand instead of the burner)
  await waitFor(f4, ([i, s]) => KR.w.mat[i] === 1 && KR.w.mat[Math.floor((s.y - 12) / 4) * 800 + Math.floor(s.x / 4)] === 0 && KR.w.mat[Math.floor((s.y - 2) / 4) * 800 + Math.floor(s.x / 4)] === 0, [g3, spot3], 15000);
  // (a watcher for the first time this miner is pinned from here on: where, in what, and whether the test cave had reached this machine)
  await kr(f4, s => { window.__pin = ''; window.__low = ''; clearInterval(window.__pinT); window.__pinT = setInterval(() => { if (KR.tank < 0.5 && !window.__low && !KR.dead) { const B = KR.me; let wet = 0; for (let y = Math.floor((B.y - 40) / 4); y <= Math.floor(B.y / 4) + 2; y++) for (let x = Math.floor((B.x - 20) / 4); x <= Math.floor((B.x + 20) / 4); x++) if (KR.w.mat[y * 800 + x] === 12) wet++; window.__low = `air under half at ${Math.round(B.x)},${Math.round(B.y)} (head under water ${!!B.under}, swimming ${!!B.swim}, water grains round them ${wet})`; } if (!KR.pinned || window.__pin) return; const w = KR.w, B = KR.me, n = {}; for (let y = Math.floor((B.y - 24) / 4); y <= Math.floor((B.y - 1) / 4); y++) for (let x = Math.floor((B.x - 5) / 4); x <= Math.floor((B.x + 4) / 4); x++) { const m = w.mat[y * 800 + x]; if (m) n[m] = (n[m] || 0) + 1; } window.__pin = `pinned at ${Math.round(B.x)},${Math.round(B.y)} in grains by number ${JSON.stringify(n)}, tool in hand ${KR.held}, the cave ${w.mat[Math.floor((s.y - 12) / 4) * 800 + Math.floor(s.x / 4)] ? 'not here yet' : 'here'}`; }, 20); }, spot3);
  await kr(f4, s => { KR.setBelt('lance', 'cutter'); KR.hold(1); KR.goto(s.x, s.y); KR.me.face = 1; }, spot3); await f4.bringToFront(); await pause(f4, 600);
  await f4.keyboard.down('KeyJ');
  ok('The drill lance bores a long thin hole, far past the burner\'s reach', await waitFor(host, i => KR.w.mat[i] === 0, g3, 30000), `spot ${spot3.x},${spot3.y}; ${await how(f4)}; ${await fate(f4id)}`);
  await f4.keyboard.up('KeyJ');
  // plasma cutter
  await kr(host, s => KR.fillDisc(s.x + 22, s.y - 13, 9, 7), spot3); await waitFor(f4, s => KR.w.mat[Math.floor((s.y - 13) / 4) * 800 + Math.floor((s.x + 22) / 4)] === 7, spot3, 8000);
  await kr(f4, () => KR.hold(2)); await waitFor(f4, () => KR.toolT === 0, null, 8000); await f4.keyboard.down('KeyJ');
  ok('The plasma cutter melts ice to water and drains its battery', await waitFor(host, s => { const w = KR.w, cx = Math.floor(s.x / 4), cy = Math.floor(s.y / 4); for (let y = cy - 12; y <= cy + 4; y++) for (let x = cx; x <= cx + 24; x++) if (w.mat[y * 800 + x] === 12) return true; return false; }, spot3, 20000) && await waitFor(f4, () => KR.batt < 0.99, null, 8000), `battery ${(await kr(f4, () => KR.batt)).toFixed(2)}; ${await how(f4)}; ${await fate(f4id)}`);
  ok('Other miners see the beam', await waitFor(f1, id => { const P = KR.players.get(id); return P.s && P.s.w === 4 && P.s.s > 0; }, f4id, 8000));
  await f4.screenshot({ path: 'tests/out/cutter.png' }); await f4.keyboard.up('KeyJ');
  // foam gun
  // (back to the middle of the pocket first: foam never sets around a miner, so one the lance has nudged a few px toward the wall gets none and empties the gun.
  // The gun on its own at the wall, then a rock-eater dropped where the foam is landing)
  await kr(f4, s => { KR.setBelt('foam', 'launcher'); KR.hold(1); KR.goto(s.x, s.y); KR.me.face = -1; }, spot3); await pause(f4, 400); await f4.keyboard.down('KeyJ');
  ok('The foam gun sprays foam that sets where it lands', await waitFor(host, s => { const w = KR.w, cx = Math.floor(s.x / 4), cy = Math.floor(s.y / 4); let n = 0; for (let y = cy - 12; y <= cy + 2; y++) for (let x = cx - 12; x <= cx + 2; x++) if (w.mat[y * 800 + x] === 14) n++; return n >= 3; }, spot3, 20000) && await kr(f4, () => KR.ammo.foam < 40), `${await countIn(host, 14, spot3)} grains, ${await kr(f4, () => KR.ammo.foam)} shots left; ${await kr(host, ([s, id]) => { const q = KR.players.get(id).last, m = KR.w.mat; let all = 0; for (let i = 0; i < m.length; i++) if (m[i] === 14) all++; return `foam anywhere ${all}, miner ${q ? `${Math.round(q.x - s.x)},${Math.round(q.y - s.y)}${q.d ? ' down' : ''} suit ${q.h} air ${q.o}` : 'unknown'}`; }, [spot3, f4id])}`);
  // (the eater walked off at once and the gun's 40 shots last 4 seconds: on a slow machine either was gone before the foam met the eater. So it stays put, and the gun is filled once it is there)
  const e2 = await kr(host, s => { KR.simOff = true; return KR.spawnEnt('eater', s.x - 16, s.y - 13); }, spot3); await kr(f4, () => { KR.ammo.foam = 40; });
  const stuck2 = await waitFor(host, id => { const E = KR.ents.get(id); return E && E.foam > 0; }, e2, 20000);
  // (it missed on both of CI's tries for 5a30d7f, planets 439938391 and 392799395, and did not replay here, even slowed: so it says what the gun and the foam were doing)
  ok('Foam sticks a creature where it is', stuck2, (await kr(host, ([s, id]) => { const E = KR.ents.get(id), F = [...KR.ents.values()].filter(e => e.k === 'foam').map(e => `${Math.round(e.x - s.x)},${Math.round(e.y - s.y)}`); return (E ? `eater ${Math.round(E.x - s.x)},${Math.round(E.y - s.y)} foam ${(E.foam || 0).toFixed(1)}` : 'eater gone') + `; foam flying ${F.length}${F.length ? ' at ' + F.slice(0, 4).join(' ') : ''}`; }, [spot3, e2])) + (stuck2 ? '' : await kr(f4, s => `; gun: ${KR.ammo.foam} shots, in hand ${KR.held ? KR.belt[KR.held - 1] : 'burner'}, J ${KIT.input.down('dig')}, dead ${KR.dead}, at ${Math.round(KR.me.x - s.x)},${Math.round(KR.me.y - s.y)} facing ${KR.me.face}, menu wait ${Math.max(0, KR.menuT - KR.t).toFixed(1)}, focus ${document.hasFocus()}`, spot3)));
  await f4.keyboard.up('KeyJ'); await f4.screenshot({ path: 'tests/out/foam.png' });
  // ore launcher
  await kr(host, s => { KR.simOff = true; for (const E of [...KR.ents.values()]) if (E.k === 'eater') KR.ents.delete(E.id); KR.fillDisc(s.x + 40, s.y - 16, 30, 0); }, spot3);
  const e3 = await kr(host, s => { for (let k = 0; k < 3; k++) KR.spawnEnt('ore', s.x, s.y - 10); return KR.spawnEnt('eater', s.x + 44, s.y - 13); }, spot3);
  await waitFor(f4, () => KR.pack[0] === 3, null, 10000);
  await kr(f4, () => { KR.hold(2); KR.me.face = 1; }); await waitFor(f4, () => KR.toolT === 0, null, 8000); await f4.keyboard.down('KeyJ');
  ok('The ore launcher fires chunks out of the pack, and they hurt', await waitFor(host, ([id, pid]) => { const E = KR.ents.get(id); return (!E || E.hp < 3) && KR.packs.get(pid)[0] < 3; }, [e3, f4id], 20000), `pack ${(await kr(f4, () => KR.pack)).join()}`);
  await f4.keyboard.up('KeyJ');
  await kr(host, s => { for (const E of [...KR.ents.values()]) if (E.k === 'eater' || E.k === 'ore') KR.ents.delete(E.id); KR.fillDisc(s.x, s.y - 50, 66, 2); KR.fillDisc(s.x, s.y - 44, 44, 0); KR.simOff = false; }, spot3); // a clean dome: one roof for the hook to find
  // grapple
  await waitFor(f4, s => { const at = d => KR.w.mat[Math.floor((s.y - d) / 4) * 800 + Math.floor(s.x / 4)]; return at(80) === 0 && at(6) === 0 && at(100) === 2; }, spot3, 15000); // the dome has reached this miner's machine
  await kr(f4, s => { KR.setBelt('grapple', 'jack'); KR.hold(1); KR.goto(s.x, s.y); }, spot3); await pause(f4, 800);
  const gy0 = await kr(f4, () => KR.me.y); await f4.keyboard.down('KeyW'); await pause(f4, 300); await waitFor(f4, () => KR.toolT === 0, null, 8000); await f4.keyboard.down('KeyJ'); // (a press while the last tool is still cooling is ignored)
  ok('The grapple hooks the rock overhead and reels the miner up', await waitFor(f4, y => KR.hook && KR.me.y < y - 24, gy0, 20000), `rose ${(gy0 - await kr(f4, () => KR.me.y)).toFixed(0)} px`);
  ok('Other miners see the rope', await waitFor(f1, id => { const P = KR.players.get(id); return P.s && P.s.gx > 0 && P.s.gy > 0; }, f4id, 8000));
  await f4.screenshot({ path: 'tests/out/grapple.png' });
  await f4.keyboard.up('KeyJ'); await f4.keyboard.up('KeyW'); await f4.keyboard.press('Space');
  ok('Jump lets go of the hook', await waitFor(f4, () => !KR.hook, null, 8000));
  await waitFor(f4, () => KR.me.ground, null, 10000);
  const b2 = await kr(host, s => { const fy = Math.floor(s.y / 4), fx = Math.floor(s.x / 4); for (let x = fx; x < fx + 18; x++) { KR.setCell(x, fy, 1); for (let y = fy - 8; y < fy; y++) KR.setCell(x, y, 0); } return KR.spawnEnt('boulder', s.x + 38, s.y - 9); }, spot3); await waitFor(f4, id => KR.ents.has(id), b2, 8000); await pause(f4, 700);
  await kr(f4, () => { KR.me.face = 1; }); await waitFor(f4, () => KR.toolT === 0, null, 8000); await f4.keyboard.press('KeyJ');
  ok('The grapple yanks a loose boulder toward the miner', await waitFor(host, ([id, by]) => { const E = KR.ents.get(id); return E && E.kicked === by; }, [b2, f4id], 8000));
  await kr(host, id => KR.ents.delete(id), b2);
  // ---- building: ladders, braces, lamps and air pods, paid for out of the pack ----
  const hall = await kr(host, () => { const s = KR.makeSpot(), x = s.x + 30; KR.fillDisc(x, s.y - 48, 66, 2); KR.fillDisc(x, s.y - 44, 44, 0); return { x, y: s.y - 2 }; }); // a round hall cut in solid rock
  await waitFor(f4, h => KR.w.mat[Math.floor((h.y - 40) / 4) * 800 + Math.floor(h.x / 4)] === 0 && KR.w.mat[Math.floor((h.y - 100) / 4) * 800 + Math.floor(h.x / 4)] === 2, hall, 15000); // the hall has reached this miner's machine
  await kr(f4, h => { KR.goto(h.x - 10, h.y); KR.me.face = 1; }, hall); await f4.bringToFront(); await pause(f4, 600);
  await kr(host, id => KR.givePack(id, [5, 1, 1]), f4id); await waitFor(f4, () => KR.pack.join() === '5,1,1', null, 8000);
  await f4.keyboard.press('KeyB');
  ok('The build button opens build mode, with a ghost of the piece and what it costs', await waitFor(f4, () => { const b = document.querySelector('.kr-build'); return KR.bmode === 0 && KR.ghost && KR.ghost.ok && !b.hidden && /Ladder/.test(b.textContent) && /1 ore/.test(b.textContent); }, null, 8000), await kr(f4, () => KR.ghost && KR.ghost.why));
  await waitFor(f4, () => KR.toolT === 0, null, 8000); await f4.keyboard.press('KeyJ');
  ok('Dig puts up a ladder and takes its ore out of the pack', await waitFor(host, () => [...KR.things.values()].filter(T => T.k === 0).length === 1, null, 8000) && await waitFor(f4, () => KR.pack[0] === 4, null, 8000));
  ok('Every miner gets the ladder', (await Promise.all(friends.map(p => waitFor(p, () => KR.things.size === 1 && KR.w.ladders.length === 5, null, 8000)))).every(Boolean));
  await f4.keyboard.press('KeyB'); await f4.keyboard.down('KeyW'); await waitFor(f4, () => KR.bmode === 1 && KR.toolT === 0 && KR.ghost && KR.ghost.k === 1 && KR.ghost.ok, null, 8000); await f4.keyboard.press('KeyJ');
  ok('A brace is a steel beam in the grains, on every machine', await waitFor(host, () => { let n = 0; for (const m of KR.w.mat) if (m === 15) n++; return n >= 3 && [...KR.things.values()].some(T => T.k === 1); }, null, 8000) && await waitFor(f1, () => { let n = 0; for (const m of KR.w.mat) if (m === 15) n++; return n >= 3; }, null, 8000) && await waitFor(f4, () => KR.pack[0] === 3, null, 8000), await kr(f4, () => KR.ghost && KR.ghost.why));
  await f4.keyboard.up('KeyW');
  await f4.keyboard.press('KeyB'); await waitFor(f4, () => KR.bmode === 2, null, 8000); await f4.keyboard.down('KeyS'); await waitFor(f4, () => KR.toolT === 0 && KR.ghost && KR.ghost.k === 2 && KR.ghost.ok, null, 8000); await f4.keyboard.press('KeyJ');
  ok('A lamp sticks to the rock and costs a crystal', await waitFor(host, () => [...KR.things.values()].some(T => T.k === 2), null, 8000) && await waitFor(f4, () => KR.pack[2] === 0, null, 8000), await kr(f4, () => KR.ghost && KR.ghost.why));
  await f4.keyboard.up('KeyS');
  await kr(f4, h => { KR.goto(h.x - 4, h.y); KR.me.face = -1; }, hall); await pause(f4, 400);
  await f4.keyboard.press('KeyB'); await waitFor(f4, () => KR.bmode === 3 && KR.toolT === 0 && KR.ghost && KR.ghost.k === 3, null, 8000); await f4.keyboard.press('KeyJ');
  ok('An air pod costs ore and ice', await waitFor(host, () => [...KR.things.values()].some(T => T.k === 3), null, 8000) && await waitFor(f4, () => KR.pack.join() === '1,0,0', null, 8000), await kr(f4, () => KR.ghost && KR.ghost.why));
  await kr(f4, () => { KR.tank = 0.4; });
  ok('Standing by the pod fills the suit, and the pod runs down', await waitFor(f4, () => KR.tank > 0.6, null, 20000) && await waitFor(host, () => [...KR.things.values()].some(T => T.k === 3 && T.a < 100), null, 8000) && await waitFor(f1, () => [...KR.things.values()].some(T => T.k === 3 && T.a < 100), null, 8000));
  await waitFor(f4, () => KR.toolT === 0, null, 8000); await f4.keyboard.press('KeyJ'); await pause(f4, 900);
  ok('With too little in the pack, nothing gets built', await kr(host, () => KR.things.size === 4) && await kr(f4, () => KR.pack.join() === '1,0,0'));
  await f4.screenshot({ path: 'tests/out/build.png' });
  await f4.keyboard.press('KeyB');
  ok('The build button steps past the last piece and puts the kit away', await waitFor(f4, () => KR.bmode === -1 && document.querySelector('.kr-build').hidden, null, 8000));
  const lad = await kr(host, () => { const T = [...KR.things.values()].find(T => T.k === 0); return { x: T.x + 8, y: T.y + T.a }; });
  await kr(f4, l => KR.goto(l.x, l.y), lad); await pause(f4, 500); await f4.keyboard.down('KeyW');
  ok('The crew\'s ladder can be climbed', await waitFor(f4, l => KR.me.climb && KR.me.y < l.y - 8, lad, 10000)); await f4.keyboard.up('KeyW');
  await kr(f4, () => KR.home()); await pause(f4, 500);
  await kr(host, l => KR.boom(l.x, l.y - 16), lad);
  ok('A blast takes the ladder down, for everyone', await waitFor(host, () => ![...KR.things.values()].some(T => T.k === 0), null, 8000) && (await Promise.all(friends.map(p => waitFor(p, () => ![...KR.things.values()].some(T => T.k === 0) && KR.w.ladders.length === 4, null, 8000)))).every(Boolean));

  await kr(host, () => { KR.simOff = true; }); await pause(host, 1500);
  const tsum = await kr(host, () => KR.checksum());
  ok('After a blast, a bore, a cut, foam and a brace, every machine still has the same grains', (await Promise.all(friends.map(p => waitFor(p, h => KR.checksum() === h, tsum, 20000)))).every(Boolean));
  await kr(host, () => { KR.simOff = false; });
  await kr(f4, () => { KR.setBelt('jack', 'charge'); KR.home(); });

  // ---- glass crawlers: blind, they go for what they hear, and only a jackhammer cracks the shell ----
  await kr(host, () => { KR.simOff = false; });
  // (well away from the Rig: a spore walker goes for the nearest miner, aboard or not, and on one planet in a dozen this
  // cave used to land beside the hull, where the walker turned its back on the miner in the cave for one on the bridge)
  const den = await kr(host, () => { const s = KR.makeSpot(600), y = s.y; for (let k = 0; k < 6; k++) KR.fillDisc(s.x + 10 + k * 34, y - 40, 60, 2); for (let k = 0; k < 6; k++) KR.fillDisc(s.x + 10 + k * 34, y - 30, 30, 0); return { x: s.x, y, id: KR.spawnEnt('crawler', s.x + 170, y - 8) }; });
  await waitFor(f4, d => KR.w.mat[Math.floor((d.y - 30) / 4) * 800 + Math.floor((d.x + 10) / 4)] === 0 && KR.w.mat[Math.floor((d.y - 30) / 4) * 800 + Math.floor((d.x + 180) / 4)] === 0, den, 15000);
  await kr(f4, d => { KR.setBelt('lance', 'jack'); KR.hold(0); KR.goto(d.x + 6, d.y - 4); KR.me.face = 1; KR.suit = 1; }, den); await f4.bringToFront(); await pause(f4, 1500);
  ok('A glass crawler sleeps by the crystal while the cave is quiet, and every miner sees it', await waitFor(f1, id => KR.ents.has(id), den.id, 8000) && await kr(host, id => KR.ents.get(id).st === 0, den.id));
  await kr(host, d => KR.noise(d.x + 110, d.y - 8, 90), den);
  ok('A sound in earshot wakes it, and it goes to where the sound was', await waitFor(host, ([id, x]) => { const E = KR.ents.get(id); return E && E.x < x + 130; }, [den.id, den.x], 30000), await kr(host, id => { const E = KR.ents.get(id); return E ? `at ${Math.round(E.x)}, doing ${E.st}` : 'gone'; }, den.id));
  ok('With nothing more to hear it settles back to sleep', await waitFor(host, id => { const E = KR.ents.get(id); return E && E.st === 0; }, den.id, 90000));
  await kr(f4, () => { KR.hold(1); KR.me.face = -1; }); await f4.keyboard.down('KeyJ'); // (boring into the wall behind, back to the crawler)
  ok('A drill lance down the hall brings it running, and it cuts the miner it finds', await waitFor(f4, () => KR.suit < 0.95, null, 60000), `suit ${(await kr(f4, () => KR.suit)).toFixed(2)}, ${await kr(host, ([id, pid]) => { const E = KR.ents.get(id), q = KR.players.get(pid).last; return E ? `crawler doing ${E.st} at ${Math.round(E.x)},${Math.round(E.y)}, miner at ${Math.round(q.x)},${Math.round(q.y)}, heat ${KR.heat}` : 'crawler gone'; }, [den.id, f4id])}`);
  await f4.keyboard.up('KeyJ'); await kr(f4, () => KR.hold(0)); await pause(f4, 500);
  const face = () => kr(f4, id => { const E = KR.ents.get(id); if (E) KR.me.face = E.x < KR.me.x ? -1 : 1; KR.suit = 1; }, den.id);
  const clinks0 = await kr(host, id => (KR.ents.get(id) || {}).clinks | 0, den.id);
  for (let k = 0; k < 8 && !(await kr(host, ([id, c]) => { const E = KR.ents.get(id); return !E || E.clinks > c; }, [den.id, clinks0])); k++) { await face(); await f4.keyboard.down('KeyJ'); await pause(f4, 500); await f4.keyboard.up('KeyJ'); await pause(f4, 200); }
  ok('The burner does nothing to its shell', await kr(host, ([id, c]) => { const E = KR.ents.get(id); return E && E.clinks > c && E.shell === 5 && E.hp === 2; }, [den.id, clinks0]), await kr(host, id => { const E = KR.ents.get(id); return E ? `clinks ${E.clinks}, shell ${E.shell}, hp ${E.hp}` : 'gone'; }, den.id));
  const kills0 = await kr(host, id => KR.stats[id].kills, f4id); // (counted before the hammer starts: a bare crawler can die between two looks)
  await kr(f4, () => KR.hold(2)); await f4.keyboard.down('KeyJ');
  let bare = false; for (let k = 0; k < 80 && !bare; k++) { await face(); await pause(f4, 250); bare = await kr(host, id => { const E = KR.ents.get(id); return !E || E.shell === 0; }, den.id); }
  ok('The jackhammer cracks the shell off, and everyone sees it bare', bare && await waitFor(f1, id => { const E = KR.ents.get(id); return !E || (E.f & 16); }, den.id, 8000));
  const killsMid = await kr(host, id => KR.stats[id].kills, f4id);
  let dead = false; for (let k = 0; k < 120 && !dead; k++) { await face(); await pause(f4, 250); dead = await kr(host, id => !KR.ents.has(id), den.id); }
  await f4.keyboard.up('KeyJ');
  ok('Without its shell it dies like anything else, and the host counts the kill', dead && await kr(host, ([id, k]) => KR.stats[id].kills === k + 1, [f4id, kills0]), `${dead ? 'dead' : 'still alive'}; kills ${kills0} before the hammer, ${killsMid} once the shell was off, ${await kr(host, id => KR.stats[id].kills, f4id)} at the end`);
  await f4.screenshot({ path: 'tests/out/crawler.png' });

  // ---- spore walkers: they waddle up, swell and burst into a cloud nobody can see in; only fire clears it ----
  const clouds = p => kr(p, () => [...KR.ents.values()].filter(E => E.k === 'spore').length);
  await kr(f4, d => { KR.setBelt('cutter', 'jack'); KR.hold(0); KR.goto(d.x + 6, d.y - 4); KR.me.face = 1; KR.suit = 1; }, den); await pause(f4, 800);
  for (const p of all) if (p !== f4) await kr(p, d => { if (Math.hypot(KR.me.x - d.x - 130, KR.me.y - d.y) < 420) KR.home(); }, den); // nobody else near enough to be its pick
  const wk = await kr(host, d => KR.spawnEnt('walker', d.x + 130, d.y - 10), den);
  ok('A spore walker waddles up to the nearest miner, and every miner sees it', await waitFor(f1, id => KR.ents.has(id), wk, 8000) && await waitFor(host, ([id, x]) => { const E = KR.ents.get(id); return !E || E.x < x + 90; }, [wk, den.x], 40000));
  ok('Close enough, it swells and bursts into a spore cloud that everyone sees, and POOP says what it is', await waitFor(host, id => !KR.ents.has(id) && [...KR.ents.values()].some(E => E.k === 'spore') && KR.said.spores === true, wk, 30000) && await waitFor(f1, () => [...KR.ents.values()].some(E => E.k === 'spore'), null, 8000));
  await kr(f4, () => { const c = [...KR.ents.values()].find(E => E.k === 'spore'); if (c) KR.goto(c.x, c.y + 8); });
  ok('A miner inside the cloud can hardly see', await waitFor(f4, () => KR.blind > 0.9 && !document.querySelector('.kr-spore').hidden, null, 10000));
  await f4.screenshot({ path: 'tests/out/spores.png' });
  await kr(f4, d => { KR.goto(d.x + 6, d.y - 4); KR.me.face = 1; }, den); await pause(f4, 600); await kr(f4, () => KR.fire('cut', 0));
  ok('The plasma cutter burns the cloud off, for everyone', await waitFor(host, () => ![...KR.ents.values()].some(E => E.k === 'spore'), null, 8000) && await waitFor(f1, () => ![...KR.ents.values()].some(E => E.k === 'spore'), null, 8000), `clouds left ${await clouds(host)}`);
  ok('With the cloud gone the miner can see again', await waitFor(f4, () => KR.blind < 0.05 && document.querySelector('.kr-spore').hidden, null, 10000));
  await kr(host, () => { KR.simOff = true; }); const wk2 = await kr(host, d => KR.spawnEnt('walker', d.x + 36, d.y - 10), den);
  for (let k = 0; k < 8 && await kr(host, id => KR.ents.has(id), wk2); k++) { await kr(f4, () => KR.fire('cut', 0)); await pause(f4, 300); }
  ok('Burned with the cutter, a walker dies without a cloud', await kr(host, id => !KR.ents.has(id) && ![...KR.ents.values()].some(E => E.k === 'spore'), wk2));
  const wk3 = await kr(host, d => KR.spawnEnt('walker', d.x + 30, d.y - 10), den); for (let k = 0; k < 8; k++) { await kr(f4, () => KIT.net.send({ t: 'dig', a: 0, x: KR.me.x, y: KR.me.y })); await pause(f4, 110); }
  ok('A burner sets one off', await waitFor(host, id => !KR.ents.has(id) && [...KR.ents.values()].some(E => E.k === 'spore'), wk3, 8000));
  await kr(host, () => { const c = [...KR.ents.values()].find(E => E.k === 'spore'); if (c) KR.boom(c.x + 70, c.y - 10, 40); });
  ok('A blast clears a cloud too', await waitFor(host, () => ![...KR.ents.values()].some(E => E.k === 'spore'), null, 8000));
  await kr(host, () => { KR.simOff = false; });
  await kr(f4, () => { KR.setBelt('jack', 'charge'); KR.hold(0); KR.suit = 1; KR.home(); }); await pause(f4, 400);

  // ---- kick: a boulder flies, and lands in the same place for everyone ----
  const bx = await kr(f1, () => [KR.me.x, KR.me.y]);
  const bid = await kr(host, a => KR.spawnEnt('boulder', a[0] + 10, a[1] - 8), bx); await pause(host, 900);
  const b0 = await kr(host, id => KR.ents.get(id).x, bid);
  await f1.bringToFront(); await kr(f1, () => { KR.me.face = 1; }); await f1.keyboard.press('KeyQ');
  ok('A kick sends a boulder flying', await waitFor(host, ([id, x, by]) => { const E = KR.ents.get(id); return E.kicked === by && (Math.abs(E.x - x) > 4 || E.vy !== 0 || E.vx !== 0); }, [bid, b0, f1id], 8000));
  await waitFor(host, id => { const E = KR.ents.get(id); return E && E.vx === 0 && E.vy === 0; }, bid, 10000);
  // loose rubble can still settle under it for a moment: give both machines a few tries to agree
  let apart = 99; for (let k = 0; k < 16 && apart >= 3; k++) { await pause(host, 600); const hb = await kr(host, id => { const E = KR.ents.get(id); return [E.x, E.y]; }, bid), cb = await kr(friends[3], id => { const E = KR.ents.get(id); return E ? [E.x, E.y] : [1e9, 1e9]; }, bid); apart = Math.hypot(hb[0] - cb[0], hb[1] - cb[1]); }
  ok('The boulder ends up in the same place for everyone', apart < 3, `${apart.toFixed(1)} px apart`);
  ok('The host counts the kick', await kr(host, id => KR.stats[id].kicks >= 1, f1id));

  // ---- lamp ----
  await f1.keyboard.press('KeyF');
  ok('F turns the lamp off, and the host sees it', await waitFor(f1, () => !KR.lamp, null, 8000) && await waitFor(host, id => KR.players.get(id).last.l === 0, f1id, 8000));
  await f1.keyboard.press('KeyF'); await waitFor(f1, () => KR.lamp, null, 8000);

  // ---- the suit: a big hit kills, everyone sees the mess, the miner comes back ----
  const f2 = friends[1], f2id = await kr(f2, () => KIT.net.myId);
  await kr(host, id => KIT.net.sendTo(id, { t: 'hurt', a: 2, why: 'boulder' }), f2id);
  ok('A miner whose suit breaks dies', await waitFor(f2, () => KR.dead > 0, null, 8000));
  ok('Everyone sees the gore and POOP says something', await waitFor(friends[3], () => KR.parts.filter(p => p.t > 10).length > 30 && /POOP/.test(document.querySelector('.nk-feed').textContent), null, 8000));
  ok('The host counts the death', await kr(host, id => KR.stats[id].deaths === 1, f2id));
  ok('The miner comes back on the bridge with a fresh suit', await waitFor(f2, () => KR.dead === 0 && KR.suit > 0.95, null, 40000));
  await friends[3].screenshot({ path: 'tests/out/gore.png' });

  // ---- pause, on keyboard and controller ----
  await f2.bringToFront(); await f2.keyboard.press('Escape');
  ok('Esc opens the pause menu, with the gore and language switch', await waitFor(f2, () => !document.getElementById('nk-pause').classList.contains('hide') && /Gore/.test(document.getElementById('nk-pause').textContent), null, 10000));
  await f2.click('#nk-resume', CLICK);
  ok('Resume goes back to the dig', await kr(f2, () => document.getElementById('nk-pause').classList.contains('hide')));
  const frames = (p, n) => kr(p, n => new Promise(r => { const f = () => --n <= 0 ? r() : requestAnimationFrame(f); requestAnimationFrame(f); }), n);
  const press = async i => { await kr(pad, i => { window.__pad.buttons[i].pressed = true; }, i); await frames(pad, 3); await kr(pad, i => { window.__pad.buttons[i].pressed = false; }, i); await frames(pad, 3); };
  await pad.bringToFront(); await press(9);
  const padPause = await kr(pad, () => !document.getElementById('nk-pause').classList.contains('hide') && !!document.querySelector('.nk-foc'));
  await press(1);
  ok('On a controller, Menu opens pause with a focus ring and B closes it', padPause && await kr(pad, () => document.getElementById('nk-pause').classList.contains('hide')));
  // (the button that closed the menu was read as a new press on the game's next step: Esc and Menu opened it again at once)
  { const open = p => kr(p, () => !document.getElementById('nk-pause').classList.contains('hide'));
    await f2.bringToFront(); await f2.keyboard.down('Escape'); await frames(f2, 3); await f2.keyboard.up('Escape'); await frames(f2, 3); const o1 = await open(f2);
    await f2.keyboard.down('Escape'); await frames(f2, 4); const o2 = await open(f2); await f2.keyboard.up('Escape'); await frames(f2, 3); const o3 = await open(f2);
    ok('Esc closes the pause menu it opened, and it stays closed', o1 && !o2 && !o3, `open after the first press ${o1}, while the second is held ${o2}, after it ${o3}`);
    if (o3) await f2.click('#nk-resume', CLICK);
    await pad.bringToFront(); await press(9); const m1 = await open(pad); await kr(pad, () => { window.__pad.buttons[9].pressed = true; }); await frames(pad, 4); const m2 = await open(pad); await kr(pad, () => { window.__pad.buttons[9].pressed = false; }); await frames(pad, 3); const m3 = await open(pad);
    ok('On a controller, Menu closes the pause menu it opened, and it stays closed', m1 && !m2 && !m3, `open after the first press ${m1}, while the second is held ${m2}, after it ${m3}`);
    if (m3) await press(1); }

  // ---- draw calls ----
  const draws = await kr(host, () => KR.lastDraws);
  ok('The whole picture is a handful of draw calls', draws > 0 && draws <= 6, `${draws} draw calls`);

  // ---- a miner leaves, a new one joins mid-dig and gets the dug-up cave ----
  const gone = friends[3];
  await gone.context().close();
  ok('When a miner closes the tab, everyone drops them', await waitFor(host, () => KIT.net.players.size === 6 && KR.players.size === 6) && await waitFor(friends[0], () => KR.players.size === 6));
  ok('The one of the seven nobody plays now talks on the radio', await waitFor(host, () => Object.keys(KR.cast).length === 6, null, 8000) && await kr(host, () => KR.radio('hi')) && await waitFor(friends[0], () => [...document.querySelectorAll('.nk-feed div')].some(d => /on the radio/.test(d.textContent)), null, 8000), await kr(friends[0], () => KR.lastBark ? `${KR.lastBark.c}: ${KR.lastBark.text}` : ''));
  // a grain the host digs out of solid ground just before the latecomer arrives (the test's first hole may have been built over since: the dome, the hall and the den are rock poured wherever the planet has room)
  const mark = await kr(host, () => { const w = KR.w, solid = i => w.mat[i] === 1 || w.mat[i] === 2; for (let y = 300; y < 560; y += 3) for (let x = 30; x < 770; x += 3) { const i = y * 800 + x; let ok = true; for (let dy = -2; dy <= 2 && ok; dy++) for (let dx = -2; dx <= 2; dx++) if (!solid(i + dy * 800 + dx)) { ok = false; break; } if (ok) { KR.setCell(x, y, 0); return i; } } return -1; });
  const late = await open('late', `${join}&name=Latecomer`);
  ok('A latecomer drops straight into the dig', await waitFor(late, () => window.KR && KR.running && KR.players.size === 7));
  ok('The latecomer is handed whoever of the seven is free', await waitFor(late, () => { const v = Object.values(KR.cast); return v.length === 7 && new Set(v).size === 7 && !!KR.cast[KIT.net.myId]; }, null, 10000) && await waitFor(host, () => new Set(Object.values(KR.cast)).size === 7, null, 8000), await kr(late, () => KR.cast[KIT.net.myId]));
  await kr(host, () => { KR.simOff = true; }); await pause(host, 1500);
  const hostSum = await kr(host, () => KR.checksum());
  const lateOk = await waitFor(late, h => KR.checksum() === h, hostSum, 20000);
  // if the two caves differ, say where and how, and whether the latecomer is still in the room
  const lateWhy = lateOk ? '' : await (async () => {
    const [a, b] = await Promise.all([host, late].map(p => kr(p, () => Array.from(KR.w.mat)))), pairs = {}; let n = 0, x0 = 1e9, x1 = -1, y0 = 1e9, y1 = -1;
    for (let i = 0; i < a.length; i++) if (a[i] !== b[i]) { n++; const k = a[i] + '>' + b[i]; pairs[k] = (pairs[k] || 0) + 1; const x = i % 800, y = (i / 800) | 0; x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); }
    const rig = await kr(host, () => [KR.rig.cx, KR.rig.cy]), lr = await kr(late, () => [KR.rig.cx, KR.rig.cy, KIT.net.online, KR.players.size]), hp = await kr(host, () => [KIT.net.players.size, KR.w.edited.size]);
    return `${n} grains differ (host>late ${JSON.stringify(pairs)}) in x ${x0}..${x1} y ${y0}..${y1}; Rig host ${rig} late ${lr}; host has ${hp[0]} players, ${hp[1]} edited grains`;
  })();
  ok('The latecomer gets every grain dug so far', lateOk && mark > 0 && await kr(late, i => KR.w.mat[i] === 0, mark), lateWhy || `${hostSum}, grain ${mark} is ${await kr(late, i => KR.w.mat[i], mark)} there and ${await kr(host, i => KR.w.mat[i], mark)} on the host`);
  await kr(host, () => { KR.simOff = false; });
  all.splice(all.indexOf(gone), 1, late);

  // ---- the crash site: the wreck of the Lucky Strike beside the crater ----
  const site = await kr(host, () => KR.w.site);
  ok('The wreck of the Lucky Strike lies beside the crater, for everyone', !!site && !!site.box && (await Promise.all(all.map(p => kr(p, s => { let n = 0; for (const m of KR.w.mat) if (m === 16) n++; return n > 250 && KR.w.site.box.x === s.box.x && KR.w.site.x === s.x; }, site)))).every(Boolean));
  await kr(host, () => { KR.calm = true; }); await f2.bringToFront(); await kr(f2, s => { KR.goto(s.lamps[0].x, s.lamps[0].y + 20); KR.me.face = 1; }, site);
  ok('Its plating holds a miner up', await waitFor(f2, () => KR.me.ground && KR.w.mat[Math.floor((KR.me.y + 2) / 4) * 800 + Math.floor(KR.me.x / 4)] === 16, null, 10000));
  const scrapN = () => kr(host, () => { let n = 0; for (const m of KR.w.mat) if (m === 16) n++; return n; }), oreN = () => kr(host, () => [...KR.ents.values()].filter(E => E.k === 'ore').length + [...KR.packs.values()].reduce((a, p) => a + p[0], 0));
  const scrap0 = await scrapN(), ore0 = await oreN();
  await kr(f2, () => KR.hold(0)); await f2.keyboard.down('KeyS'); await f2.keyboard.down('KeyJ');
  ok('The burner cuts the plating up', await waitFor(host, n => { let k = 0; for (const m of KR.w.mat) if (m === 16) k++; return k <= n - 6; }, scrap0, 30000), `${scrap0 - await scrapN()} grains`);
  await f2.keyboard.up('KeyJ'); await f2.keyboard.up('KeyS');
  await kr(host, s => { for (let k = -3; k <= 3; k++) KR.bite(s.lamps[1].x + k * 6, s.lamps[1].y - 10, -Math.PI / 2, 9); }, site); // a good piece of the roof, all at once
  ok('Broken plating comes away as ore for the reactor', await waitFor(host, ([n, o]) => { let k = 0; for (const m of KR.w.mat) if (m === 16) k++; return k <= n - 14 && [...KR.ents.values()].filter(E => E.k === 'ore').length + [...KR.packs.values()].reduce((a, p) => a + p[0], 0) > o; }, [scrap0, ore0], 15000), `${scrap0 - await scrapN()} grains, ${(await oreN()) - ore0} ore`);
  await kr(f2, s => { KR.goto(s.box.x - 6, s.box.y); }, site); await pause(f2, 700); await waitFor(f2, () => KR.t > KR.menuT && KR.me.ground, null, 8000);
  ok('At the flight recorder the prompt offers to play it back', await waitFor(f2, () => /Flight recorder/.test((document.querySelector('.nk-prompt') || {}).textContent || ''), null, 8000));
  await f2.keyboard.press('KeyE');
  ok('POOP has something to say about it, to everyone', await waitFor(f3, () => /flight recorder|recording/i.test(document.querySelector('.nk-feed').textContent), null, 10000));
  ok('It plays its last minute, a line at a time', await waitFor(f2, () => !document.querySelector('.kr-log').hidden && /Something has the stick/.test(document.querySelector('.kr-log').textContent), null, 45000));
  await f2.screenshot({ path: 'tests/out/wreck.png' });
  await waitFor(f2, () => KR.t > KR.menuT, null, 8000); await f2.keyboard.press('KeyE');
  ok('Use again stops the recording', await waitFor(f2, () => document.querySelector('.kr-log').hidden, null, 8000));
  { const i = await kr(f2, () => { KR.echoOn = true; return KR.makeEcho(KR.me.x + 30, KR.me.y, { x: KR.me.x + 160, y: KR.me.y - 20 }); });
    const told = await waitFor(f2, () => /An echo/.test(document.querySelector('.nk-feed').textContent), null, 10000); // (said as it starts: a feed line lasts 5 s, about as long as they stand, so it is looked for on its own)
    const went = told && await waitFor(f2, i => { const E = KR.echoes[i]; return E.st >= 2 && E.figs[0].x > E.x + 15; }, i, 15000) && await waitFor(f2, () => /The echo sets off/.test(document.querySelector('.nk-feed').textContent), null, 6000);
    const st = [told, ...await kr(f2, i => { const E = KR.echoes[i]; return [E.st, Math.round(E.figs[0].x - E.x), E.figs.length, E.how]; }, i)], elsewhere = await kr(host, () => (KR.echoes || []).filter(E => E.st > 0).length);
    ok('An echo of an older crew starts when a miner comes near it, on that miner\'s own machine only: they stand a moment, then the one in front sets off for what they found', went && !elsewhere, `${st} | started on the host: ${elsewhere}`);
    await kr(f2, i => { KR.echoes.splice(i, 1); KR.echoOn = false; }, i); }

  // ---- the story: what earlier crews left, the log book, and the planet's mood ----
  ok('The flight recorder is now in the descent\'s log on every machine, and in each browser\'s log book', (await Promise.all(all.map(p => waitFor(p, () => KR.run.logs.includes(0) && JSON.parse(localStorage.getItem('kr-book') || '[]').includes(0), null, 10000)))).every(Boolean));
  const rec = await kr(host, () => { const L = KR.spots.find(s => s.id > 0); KR.fillDisc(L.x, L.y + 16, 16, 2); KR.fillDisc(L.x, L.y - 15, 14, 0); return L; }); // (the niche again, in case an earlier check filled it in)
  await waitFor(f3, L => KR.w.mat[Math.floor((L.y - 14) / 4) * 800 + Math.floor(L.x / 4)] === 0 && KR.spots.some(s => s.id === L.id && s.x === L.x && s.y === L.y), rec, 10000);
  await f3.bringToFront(); await kr(f3, L => KR.goto(L.x, L.y - 2), rec); await pause(f3, 700); await waitFor(f3, () => KR.t > KR.menuT && KR.me.ground, null, 8000);
  ok('What an earlier crew left in the rock offers to be played back', await waitFor(f3, () => /old recorder|Scratches on the wall/.test((document.querySelector('.nk-prompt') || {}).textContent || ''), null, 8000));
  await f3.keyboard.press('KeyE');
  ok('Playing it counts for the whole crew: 2 of the 12 found, and everyone is told who found it', (await Promise.all(all.map(p => waitFor(p, i => KR.run.logs.length === 2 && KR.run.logs.includes(i), rec.id, 10000)))).every(Boolean) && await waitFor(f1, () => /Miner3 found a recording/.test(document.querySelector('.nk-feed').textContent), null, 10000), `recording ${rec.id}`);
  await pause(f3, 3200); await f3.screenshot({ path: 'tests/out/recording.png' });
  await waitFor(f3, () => KR.t > KR.menuT, null, 8000); await f3.keyboard.press('KeyE'); await waitFor(f3, () => document.querySelector('.kr-log').hidden, null, 8000);
  await kr(f3, () => KR.openBook(true));
  ok('The log book keeps both to read again, and shows ten still to find', await waitFor(f3, () => { const b = document.querySelector('.kr-book'); return !b.hidden && b.querySelectorAll('.kr-book-l button').length === 12 && b.querySelectorAll('.kr-book-l button:not([disabled])').length === 2 && b.querySelector('.kr-book-t').textContent.length > 80; }, null, 8000));
  await f3.screenshot({ path: 'tests/out/book.png' }); await kr(f3, () => KR.openBook(false));
  await kr(host, () => { KR.run.mood = -0.1; KR.moodBy(-0.3); });
  ok('The planet\'s mood is one number on every machine, and POOP says when it turns', (await Promise.all(all.map(p => waitFor(p, () => Math.abs(KR.run.mood + 0.4) < 0.06, null, 10000)))).every(Boolean) && await waitFor(f1, () => /pulse just picked up|thumping is faster|Pulse is up/.test(document.querySelector('.nk-feed').textContent), null, 10000));
  await f3.keyboard.press('Tab');
  ok('The hub shows the pulse and how much of the truth is dug up', await waitFor(f3, () => { const h = document.querySelector('.kr-hub'), t = h.querySelector('.kr-story').textContent; return !h.hidden && /PULSE ANGRY/.test(t) && /RECORDINGS 2 of 12/.test(t) && /SIGNAL/.test(t); }, null, 8000), await kr(f3, () => document.querySelector('.kr-story').textContent));
  await f3.keyboard.press('Tab');
  const hb0 = await kr(f3, () => [KR.t, KR.beatPh]); await waitFor(f3, t => KR.t > t + 3, hb0[0], 20000); const hb1 = await kr(f3, () => [KR.t, KR.beatPh]), rate = (hb1[1] - hb0[1]) / (hb1[0] - hb0[0]);
  ok('An angry planet\'s heart beats faster: about every 1.4 s, not every 1.6', rate > 0.68 && rate < 0.78, `one beat every ${(1 / rate).toFixed(2)} s`);
  // ---- the rock heals: what the crew dug out grows back, from the edges in ----
  {
    // a tunnel dug from the pocket to a second pocket, so it is open at both ends: no dead end for the rock to start from
    const hs = await kr(host, () => { const s = KR.makeSpot(), cx = Math.floor(s.x / 4) - 3, cy = Math.floor(s.y / 4); for (let y = -9; y < 0; y++) for (let x = 26; x <= 33; x++) KR.setCell(cx + x, cy + y, 0); return s; });
    const airIn = p => kr(p, s => { const w = KR.w, cx = Math.floor(s.tx / 4), cy = Math.floor(s.ty / 4); let n = 0; for (let y = cy - 14; y <= cy + 14; y++) for (let x = cx - 6; x <= cx + 40; x++) if (w.mat[y * 800 + x] === 0) n++; return n; }, hs);
    const h0 = await airIn(host); await kr(host, s => { for (let k = 0; k < 14; k++) for (let j = 0; j < 3; j++) KR.bite(s.tx + k * 7, s.ty - 4 + j * 5, 0, 3); }, hs);
    await pause(host, 1500); const h1 = await airIn(host); // (the rubble has come to rest, as it has long before any rock grows back in a real dig)
    const went = await kr(host, s => { let n = 0, calls = 0; for (let idle = 0; calls < 600 && idle < 14; calls++) { const g = KR.healNow(s.tx + 50, s.ty, 130); n += g; idle = g ? 0 : idle + 1; } return [n, calls, KR.w.dug.length / 2]; }, hs);
    let h2 = -1, same = false; for (let k = 0; k < 30 && !same; k++) { await pause(host, 400); h2 = await airIn(host); const fs = await Promise.all(all.slice(1).map(airIn)); same = fs.every(n => n === h2) && h2 === await airIn(host); } // (every machine counted at the same moment; `all`, not `friends`: one friend closed their tab further up and a latecomer took the seat)
    ok('Rock the crew dug out grows back, even in a tunnel open at both ends, on every machine', h1 > h0 + 80 && h2 < h0 + 15 && same, `${h1 - h0} grains dug, ${h1 - h2} grown back in ${went[1]} looks through a list of ${went[2]} holes`);
  }
  // ---- a call: something comes up mid-layer, and the crew has a few seconds to settle it ----
  const c0 = await kr(host, () => { KR.rigSet({ cool: 0.3, hull: 0.5 }); const m = KR.run.mood; KR.startCall('hulk'); KR.call.left = 600; /* (held open: the steps below take longer than the vote's 25 seconds on a slow machine) */ return m; });
  ok('A call comes up on every screen: what it is, two choices and a clock', (await Promise.all(all.map(p => waitFor(p, () => { const e = document.querySelector('.kr-call'); return !e.hidden && e.querySelectorAll('.kr-call-o button').length === 2 && /dead rig/.test(e.textContent) && /\d+ s/.test(e.querySelector('.kr-call-h i').textContent); }, null, 10000)))).every(Boolean));
  await f1.bringToFront(); await f1.keyboard.press('Digit1');
  await waitFor(f2, () => Object.keys((KR.callC || {}).v || {}).length === 1, null, 8000); // (the card is drawn afresh when a hand goes up, and a click on a button at the moment it is replaced finds nothing there: the run stopped on that once)
  await f2.click('.kr-call-o button:nth-child(1)', CLICK);
  await f3.bringToFront(); await f3.keyboard.press('Digit2'); await pad.bringToFront(); await kr(pad, () => { window.__pad.buttons[14].pressed = true; }); await waitFor(pad, () => KR.callC && KR.callC.v[KIT.net.myId] === 0, null, 8000); await kr(pad, () => { window.__pad.buttons[14].pressed = false; });
  ok('Hands go up by key, by click and by controller, and everyone sees them', (await Promise.all(all.map(p => waitFor(p, () => { const v = Object.values((KR.callC || {}).v || {}); return v.length === 4 && v.filter(x => x === 0).length === 3 && document.querySelectorAll('.kr-call-o button:nth-child(1) span u').length === 3; }, null, 10000)))).every(Boolean));
  // on a phone the choice itself is tapped: with one thumb, and with the other thumb resting on the stick
  {
    const lay = await kr(phone, () => { const box = q => { const r = document.querySelector(q).getBoundingClientRect(); return [r.left, r.top, r.right, r.bottom].map(Math.round); }; return { vote: box('.kr-call'), buttons: box('#nk-touch .btns'), strip: box('.kr-strip'), wide: innerWidth }; });
    ok('On a phone the vote lies between the hub strip and the touch buttons, over neither', lay.vote[0] >= lay.strip[2] && lay.vote[2] <= lay.buttons[0] && lay.vote[2] - lay.vote[0] >= 240, JSON.stringify(lay));
    const pid = await kr(phone, () => KIT.net.myId), c1 = await mid(phone, '.kr-call-o button:nth-child(2)');
    await phone.bringToFront(); await touch(cdp, 'touchStart', [{ x: c1[0], y: c1[1], id: 1 }]); await phone.waitForTimeout(60); await touch(cdp, 'touchEnd', []);
    const hand1 = await waitFor(host, id => !!KR.call && KR.call.v[id] === 1, pid, 6000);
    ok('On a phone a tap on a choice puts a hand up', hand1, hand1 ? '' : `the tap landed on ${await kr(phone, ([x, y]) => { const e = document.elementFromPoint(x, y); return e ? e.id || e.className || e.tagName : 'nothing'; }, c1)}`);
    const c0 = await mid(phone, '.kr-call-o button:nth-child(1)');
    await touch(cdp, 'touchStart', [{ x: 120, y: 300, id: 1 }]); await phone.waitForTimeout(150);
    await touch(cdp, 'touchStart', [{ x: 120, y: 300, id: 1 }, { x: c0[0], y: c0[1], id: 2 }]); await phone.waitForTimeout(60); await touch(cdp, 'touchEnd', [{ x: c0[0], y: c0[1], id: 2 }]);
    const hand2 = await waitFor(host, id => !!KR.call && KR.call.v[id] === 0, pid, 6000), held = await kr(phone, () => document.querySelector('#nk-touch .stick').classList.contains('on'));
    await touch(cdp, 'touchEnd', []);
    ok('...and so does a tap while the other thumb rests on the stick', hand2 && held, `the hand is ${hand2 ? 'up' : 'not up'}, the stick is ${held ? 'still held' : 'let go'}`);
    if (!hand2) await kr(phone, () => KIT.net.send({ t: 'hand', i: 0 })); // (so the count further down stands by itself)
    await Promise.all(all.map(p => waitFor(p, () => Object.keys((KR.callC || {}).v || {}).length === 5, null, 8000)));
  }
  await f2.screenshot({ path: 'tests/out/call.png' }); await phone.screenshot({ path: 'tests/out/call-phone.png' });
  await kr(host, () => { KR.call.left = 0.4; });
  ok('When the clock runs out the most hands win, and the Rig gets what was voted', await waitFor(host, m => !KR.call && KR.rig.cool > 0.9 && KR.rig.hull > 0.66 && KR.run.mood < m - 0.08, c0, 10000) && (await Promise.all(all.map(p => waitFor(p, () => document.querySelector('.kr-call').hidden && /The dead rig: Strip her · 4 to 1/.test(document.querySelector('.nk-feed').textContent), null, 10000)))).every(Boolean));
  ok('The crew\'s diary has the vote, the recordings and the planet\'s turn, the same on every machine', (await Promise.all(all.map(p => waitFor(p, () => { const d = KR.run.diary.map(e => e.x).join(' | '); return /Strip her \(4 to 1\)/.test(d) && /flight recorder/.test(d) && /left behind/.test(d) && /turned angry/.test(d); }, null, 10000)))).every(Boolean), `${await kr(host, () => KR.run.diary.length)} lines`);
  await kr(f3, () => { KR.bookTab = 'diary'; KR.openBook(true); });
  ok('The log book\'s second page is the diary', await waitFor(f3, () => { const b = document.querySelector('.kr-book'), d = b.querySelector('.kr-diary'); return !b.hidden && !!d && d.querySelectorAll('p:not(.h)').length === KR.run.diary.length && b.querySelector('.kr-tabs .on').dataset.tab === 'diary'; }, null, 8000));
  await f3.screenshot({ path: 'tests/out/diary.png' }); await kr(f3, () => { KR.bookTab = 'rec'; KR.openBook(false); });
  // ---- a moment of one's own: put to whoever plays that character, and to nobody else ----
  {
    const ST = await import('../src/kr/story.js'), CR = await import('../src/kr/crew.js'), who = await kr(f1, () => KR.cast[KIT.net.myId]), M = ST.MOMENTS[who], o = M.opts[0], line = CR.barkLine(who, 'own', 0);
    const before = await kr(host, () => [KR.run.mood, KR.run.diary.length]);
    await f1.bringToFront(); await kr(f1, () => KR.askMoment());
    ok('A character\'s own moment opens for the miner who plays them', await waitFor(f1, t => { const e = document.querySelector('.kr-moment'); return !e.hidden && e.textContent.includes(t) && e.querySelectorAll('[data-i]').length === 2 && /only you can see this/.test(e.textContent); }, M.title, 10000), `${who}: ${M.title}`);
    await f1.screenshot({ path: 'tests/out/moment.png' });
    ok('Nobody else sees it', (await Promise.all(all.filter(p => p !== f1).map(p => kr(p, () => document.querySelector('.kr-moment').hidden)))).every(Boolean));
    await f1.click('.kr-moment [data-i="0"]', CLICK);
    ok('The choice is kept for the rest of the descent, on every machine', (await Promise.all(all.map(p => waitFor(p, w => KR.run.flags[w] === 0, who, 10000)))).every(Boolean) && await kr(f1, () => document.querySelector('.kr-moment').hidden));
    ok('What it does is done: the planet\'s mood, the diary, and what the crew hears of it', await waitFor(host, ([m, n, d, text]) => Math.abs(KR.run.mood - Math.max(-1, Math.min(1, m + d))) < 0.04 && (!text || KR.run.diary.slice(n).some(e => e.x === text)), [before[0], before[1], o.mood || 0, o.diary || ''], 10000) && (!line || await waitFor(f2, t => KR.lastBark && KR.lastBark.k === 'own' && KR.lastBark.text === t, line, 10000)), `${o.name}${line ? ': "' + line.slice(0, 40) + '..."' : ' (kept quiet)'}`);
    await kr(f1, () => KR.askMoment()); await kr(f2, () => KR.askMoment());
    ok('It comes once a descent: asking again does nothing, while another character still gets theirs', await waitFor(f2, () => !document.querySelector('.kr-moment').hidden, null, 10000) && await kr(f1, () => document.querySelector('.kr-moment').hidden));
    const who2 = await kr(f2, () => KR.cast[KIT.net.myId]); await f2.click('.kr-moment .kr-later', CLICK);
    ok('"Not now" puts it off without choosing', await waitFor(f2, () => document.querySelector('.kr-moment').hidden, null, 8000) && await kr(host, w => KR.run.flags[w] == null, who2), who2);
  }

  // ---- skills: a point to start with and one for a moment, three branches each, and a special move on its own button ----
  const SK = await import('../src/kr/skills.js'), agree = async (fn, arg, ms = 10000) => (await Promise.all(all.map(p => waitFor(p, fn, arg, ms)))).every(Boolean);
  const idOf = p => kr(p, () => KIT.net.myId), charOf = p => kr(p, () => KR.cast[KIT.net.myId]);
  {
    const who = await charOf(f1), T = SK.TREES[who], first = T[0].skills[0];
    ok('Every character starts with one skill point, and a moment of one\'s own was worth one more, on every machine', await agree(w => Object.keys(KR.run.sk).length === 7 && Object.entries(KR.run.sk).every(([c, v]) => v.p === (c === w ? 2 : 1) && !v.got.length), who), who);
    await f1.bringToFront(); await kr(f1, () => KR.openSkills(true));
    ok('The skills screen shows that character\'s three branches of four, the top of each ready to learn', await waitFor(f1, () => { const e = document.querySelector('.kr-skills'); return !e.hidden && e.querySelectorAll('.kr-sk-b').length === 3 && e.querySelectorAll('.kr-sk').length === 12 && e.querySelectorAll('.kr-sk.can').length === 3 && !e.querySelector('.kr-sk.got') && e.querySelector('.kr-sk-n').textContent === '2'; }, null, 8000), T.map(b => b.name).join(', '));
    await f1.click(`.kr-sk[data-id="${first.id}"]`, CLICK);
    ok('A point buys a skill, and every machine knows who has what', await agree(([w, id]) => KR.run.sk[w].p === 1 && KR.run.sk[w].got.join() === id, [who, first.id]) && await waitFor(f1, id => { const b = document.querySelector(`.kr-sk[data-id="${id}"]`); return b.classList.contains('got') && /LEARNED/.test(b.textContent) && document.querySelectorAll('.kr-sk.can').length === 3; }, first.id, 8000), `${first.name}: ${first.does}`);
    await f1.screenshot({ path: 'tests/out/skills.png' });
    const want = JSON.stringify(SK.statsOf(who, { [who]: { p: 1, got: [first.id] } }, await kr(host, () => KR.run.ms)));
    ok('What it does is worked out the same by the miner who has it and by the host', want !== JSON.stringify(SK.NONE) && await kr(f1, () => JSON.stringify(KR.my)) === want && await kr(host, id => JSON.stringify(KR.mods.get(id)), f1id) === want);
    await f1.click(`.kr-sk[data-id="${T[1].skills[2].id}"]`, CLICK);
    ok('A branch is learned from the top: a skill further down is refused, and the screen says why', await waitFor(f1, () => /before it/.test(document.querySelector('.kr-sk-why').textContent), null, 8000) && await kr(host, w => KR.run.sk[w].got.length === 1 && KR.run.sk[w].p === 1, who));
    await kr(f1, id => KR.buySkill(id), SK.TREES[who === 'dutch' ? 'mo' : 'dutch'][0].skills[0].id); await pause(host, 800);
    ok('Nobody learns another character\'s skill', await kr(host, w => KR.run.sk[w].got.length === 1 && Object.values(KR.run.sk).filter(v => v.got.length).length === 1, who));
    await f1.click('.kr-skills .kr-close', CLICK); await waitFor(f1, () => document.querySelector('.kr-skills').hidden, null, 8000);

    // the special moves: the controller plays the medic and the phone the scout; the foreman is whoever the foreman is
    await kr(pad, () => KR.pickCrew('doc')); await agree(id => KR.cast[id] === 'doc', await idOf(pad));
    await kr(phone, () => KR.pickCrew('juno')); await agree(id => KR.cast[id] === 'juno', await idOf(phone));
    const parts = await Promise.all(all.map(charOf)), dutch = all[parts.indexOf('dutch')], buddy = all.find(p => p !== dutch && p !== pad && p !== phone && p !== host);
    await kr(host, () => KR.givePoints(3));
    for (const [p, ids] of [[dutch, ['d-c1', 'd-c2', 'd-c3']], [pad, ['o-p1']], [phone, ['j-s1', 'j-s2']]]) for (const id of ids) await kr(p, i => KR.buySkill(i), id);
    ok('The skill a special move comes with puts it on the belt, and on a phone brings out a button named for it', await waitFor(dutch, n => KR.my.act === 'rally' && (document.querySelector('.kr-slot.act b') || {}).textContent === n, SK.ACTS.rally.name, 10000) && await waitFor(pad, () => KR.my.act === 'patch', null, 10000) && await waitFor(phone, n => KR.my.act === 'sonar' && [...document.querySelectorAll('#nk-touch .tb')].filter(b => !b.hidden).map(b => b.textContent).join() === 'JUMP,DIG,TOOL,BUILD,USE,KICK,ROLL,LAMP,' + n + ',HUB', SK.ACTS.sonar.name.toUpperCase(), 10000) && await kr(buddy, () => !KR.my.act && !document.querySelector('.kr-slot.act')));
    // far from the Rig: the foreman, the medic and one more. Everyone else stays on the bridge.
    const out = await kr(host, () => KR.makeSpot(600));
    await Promise.all(all.map(p => waitFor(p, () => !KR.dead, null, 30000))); await Promise.all(all.map(p => kr(p, () => KR.home())));
    for (const p of [dutch, pad, buddy]) { await caveAt(p, out); await kr(p, s => KR.goto(s.x, s.y), out); }
    const [did, pid, bid] = [await idOf(dutch), await idOf(pad), await idOf(buddy)];
    await waitFor(host, ([ids, s]) => ids.every(id => { const q = id === KIT.net.myId ? KR.me : (KR.players.get(id) || {}).last; return q && Math.hypot(q.x - s.x, q.y - s.y) < 30; }), [[did, pid, bid], out], 10000);
    await kr(buddy, () => { KR.suit = 0.3; });
    await dutch.bringToFront(); await waitFor(dutch, () => KR.t > KR.menuT, null, 8000); await dutch.keyboard.press('KeyG');
    ok('The foreman\'s rally (the G key) reaches the crew near them and nobody further off', await waitFor(buddy, () => KR.rallyT > KR.t + 5, null, 10000) && await waitFor(dutch, () => KR.rallyT > KR.t + 5 && KR.actT > KR.t + 30, null, 8000) && (await Promise.all(all.filter(p => ![dutch, pad, buddy].includes(p)).map(p => kr(p, () => !(KR.rallyT > KR.t))))).every(Boolean) && await kr(buddy, () => [...document.querySelectorAll('.nk-feed div')].some(d => /rallies the crew/.test(d.textContent))));
    await dutch.keyboard.press('KeyG'); await pause(dutch, 500);
    ok('A special move has to come round again before it can be used twice', await waitFor(dutch, () => [...document.querySelectorAll('.nk-feed div')].some(d => /ready in \d+ s/.test(d.textContent)), null, 3000) && await kr(host, id => Object.keys(KR.rally).length >= 2 && KR.actAt[id + 'rally'] > KR.t, did), await kr(dutch, () => `move ${KR.my.act}, back in ${(KR.actT - KR.t).toFixed(1)} s, menu wait ${Math.max(0, KR.menuT - KR.t).toFixed(1)}, focus ${document.hasFocus()}, told: ${[...document.querySelectorAll('.nk-feed div')].slice(-3).map(d => d.textContent.slice(0, 50)).join(' / ')}`) + await kr(host, id => `; host: rallied ${Object.keys(KR.rally).length}, back in ${((KR.actAt[id + 'rally'] || 0) - KR.t).toFixed(1)} s`, did));
    await pad.bringToFront(); await kr(pad, () => { window.__pad.buttons[6].pressed = true; window.__pad.buttons[6].value = 1; });
    const patched = await waitFor(buddy, () => KR.suit > 0.6 && [...document.querySelectorAll('.nk-feed div')].some(d => /patched your suit/.test(d.textContent)), null, 10000);
    await kr(pad, () => { window.__pad.buttons[6].pressed = false; window.__pad.buttons[6].value = 0; });
    ok('The medic\'s field patch (the left trigger) mends the suit of a miner beside them, and only theirs', patched && (await Promise.all(all.filter(p => ![dutch, pad, buddy].includes(p)).map(p => kr(p, () => ![...document.querySelectorAll('.nk-feed div')].some(d => /patched your suit/.test(d.textContent)))))).every(Boolean), `suit 0.30 to ${(await kr(buddy, () => KR.suit)).toFixed(2)}`);
    const sb = await kr(phone, () => { const r = document.querySelector('#nk-touch .tb[data-act="skill"]').getBoundingClientRect(); return [r.x + r.width / 2, r.y + r.height / 2]; });
    await phone.bringToFront(); await waitFor(phone, () => KR.t > KR.menuT, null, 8000); await tp('touchStart', sb[0], sb[1]); await pause(phone, 200); await tp('touchEnd');
    ok('The scout\'s sonar (the phone\'s own button for it) pings for the whole crew', await agree(() => !!KR.sonar && KR.sonar.until > KR.t && KR.sonar.r > 400, null) && await waitFor(phone, () => KR.actT > KR.t + 10, null, 8000));
    await phone.screenshot({ path: 'tests/out/skills-phone.png' });
    await Promise.all(all.map(p => kr(p, () => KR.home())));
  }

  // ---- tool mastery: a tool that is used gets better for that character, three ranks, for the rest of the descent ----
  {
    const MS = await import('../src/kr/mastery.js'), who = await charOf(f1), id = await idOf(f1), J = MS.MASTER.jack, other = await charOf(f2);
    const used = (c, k) => kr(host, ([c, k]) => KR.run.ms[c][k] || 0, [c, k]);
    ok('Nobody starts a descent with any mastery, on any machine', await agree(() => Object.keys(KR.run.ms).length === 7 && Object.values(KR.run.ms).every(v => !Object.keys(v).length), null));
    await Promise.all(all.map(p => waitFor(p, () => !KR.dead, null, 30000))); await Promise.all(all.map(p => kr(p, () => KR.home())));
    const cave = await kr(host, () => { KR.msOn = true; return KR.makeSpot(600); });
    // (the host burns from where it has the miner: wait until it has them on the bridge, or a tick that gets there first burns the cave they stood in a moment ago)
    const hm = await kr(f1, () => [KR.me.x, KR.me.y]); await waitFor(host, ([i, h]) => { const q = (KR.players.get(i) || {}).last; return q && Math.hypot(q.x - h[0], q.y - h[1]) < 16; }, [id, hm], 10000);
    // on the bridge: the jackhammer at the air and the burner at the hull do nothing, so they teach nothing
    for (let k = 0; k < 6; k++) { await kr(f1, () => { KR.fire('jack', -Math.PI / 2, KR.me.x, KR.me.y - 34); KIT.net.send({ t: 'dig', a: -Math.PI / 2, x: KR.me.x, y: KR.me.y }); }); await pause(f1, 110); }
    await pause(host, 500);
    const idle = [await used(who, 'jack'), await used(who, 'pick')];
    // (what the host has around that miner, for the day the burner finds something to burn on the bridge: grains that are not air or hull by their number, and anything loose or alive)
    const seen = await kr(host, i => { const q = (KR.players.get(i) || {}).last, w = KR.w; if (!q) return 'miner unknown'; const cx = Math.floor(q.x / 4), cy = Math.floor(q.y / 4), n = {}; for (let y = cy - 14; y <= cy; y++) for (let x = cx - 3; x <= cx + 3; x++) { const m = w.mat[y * 800 + x]; if (m) n[m] = (n[m] || 0) + 1; } const near = [...KR.ents.values()].filter(E => Math.hypot(E.x - q.x, E.y - q.y) < 70).map(E => `${E.k} ${Math.round(E.x - q.x)},${Math.round(E.y - q.y)}`); return `at ${Math.round(q.x)},${Math.round(q.y)}, grains by number ${JSON.stringify(n)}, near ${near.join('; ') || 'nothing'}`; }, id);
    // in a cave of the test's own: the floor under the boots is rock to bite
    await caveAt(f1, cave); await kr(f1, s => { KR.goto(s.x, s.y); KR.setBelt('jack', 'charge'); KR.hold(1); }, cave);
    await waitFor(host, ([i, s]) => { const q = (KR.players.get(i) || {}).last; return q && Math.hypot(q.x - s.x, q.y - s.y) < 30; }, [id, cave], 10000);
    const hitFloor = () => kr(f1, () => KR.fire('jack', Math.PI / 2, KR.me.x, KR.me.y + 5));
    await hitFloor();
    ok('A use that does something is counted for the character, and one that does nothing is not', await waitFor(host, c => (KR.run.ms[c].jack || 0) >= 1, who, 8000) && idle.join() === '0,0', `in the air and on the hull ${idle.join(' and ')} (${seen}), in the rock ${await used(who, 'jack')}`);
    // one short of the first rank, and then one more hit
    await kr(host, ([c, n]) => { KR.run.ms[c].jack = n; }, [who, J.at[0] - 1]);
    for (let k = 0; k < 40 && await used(who, 'jack') < J.at[0]; k++) { await hitFloor(); await pause(f1, 150); }
    ok('Enough of them make a rank, which every machine knows, and the miner is told what it does', await agree(([c, n]) => KR.run.ms[c].jack >= n, [who, J.at[0]]) && await waitFor(f1, t => [...document.querySelectorAll('.nk-feed div')].some(d => d.textContent.includes(t)), `Jackhammer I: ${J.mods[0].name}.`, 8000), `${J.at[0]} ${J.use}: ${J.mods[0].name}, ${J.mods[0].does.toLowerCase()}`);
    const want = JSON.stringify(SK.statsOf(who, await kr(host, () => KR.run.sk), await kr(host, () => KR.run.ms)));
    ok('What a rank does is worked out the same by the miner who has it and by the host, and nobody else has it', JSON.parse(want).k_jack === 2 && await waitFor(f1, w => JSON.stringify(KR.my) === w, want, 8000) && await kr(host, ([i, w]) => JSON.stringify(KR.mods.get(i)) === w, [id, want]) && await kr(f2, () => KR.my.k_jack === 1) && await kr(host, c => !Object.keys(KR.run.ms[c]).length, other));
    ok('The belt shows the rank on the tool', await waitFor(f1, () => (document.querySelector('.kr-slot em[data-ms="jack"]') || {}).textContent === 'I' && (document.querySelector('.kr-slot em[data-ms="charge"]') || {}).textContent === '', null, 8000));
    // the second rank of charges is a fourth stick
    const sticks = await kr(f1, () => KR.cap.charge);
    await kr(host, c => KR.masterTo('charge', 2, c), who);
    ok('A rank that adds to the belt adds to it: a fourth charge', await waitFor(f1, n => KR.cap.charge === n + 1 && KR.ammo.charge === n + 1, sticks, 8000) && await waitFor(f1, () => document.querySelector('.kr-slot em[data-ms="charge"]').textContent === 'II', null, 8000), `${sticks} to ${await kr(f1, () => KR.cap.charge)}`);
    // the third rank of the foam gun: a gob sets as a flat step. A plain gob first, for the difference, each in a room of its own
    // (a test cave made 22 grains longer, so that the gob lands on the floor well clear of the miner and of the walls)
    const room = () => kr(host, () => { const s = KR.makeSpot(600), cx = (s.x - 2) / 4 - 5, cy = s.y / 4; for (let y = cy - 9; y < cy; y++) for (let x = cx + 9; x <= cx + 30; x++) KR.setCell(x, y, 0); return s; });
    const foamAt = s => kr(host, s => { const w = KR.w, rows = {}; let n = 0; for (let y = s.y / 4 - 10; y < s.y / 4; y++) for (let x = Math.floor(s.x / 4) - 6; x <= Math.floor(s.x / 4) + 26; x++) if (w.mat[y * 800 + x] === 14) { n++; rows[y] = (rows[y] || 0) + 1; } return { n, rows: Object.keys(rows).length, wide: Math.max(0, ...Object.values(rows)) }; }, s);
    const gob = async s => { await caveAt(f1, s); await kr(f1, s => KR.goto(s.x, s.y), s); await waitFor(host, ([i, s]) => { const q = (KR.players.get(i) || {}).last; return q && Math.hypot(q.x - s.x, q.y - s.y) < 12; }, [id, s], 10000); await kr(f1, () => KR.fire('foam', 0.37)); await waitFor(host, s => { const w = KR.w; for (let y = s.y / 4 - 10; y < s.y / 4; y++) for (let x = Math.floor(s.x / 4) - 6; x <= Math.floor(s.x / 4) + 26; x++) if (w.mat[y * 800 + x] === 14) return true; return false; }, s, 8000); return foamAt(s); };
    const blob = await gob(await room());
    await kr(host, c => KR.masterTo('foam', 3, c), who); await waitFor(f1, () => KR.my.foamStep === 1, null, 8000);
    const stair = await gob(await room());
    ok('A mastered foam gun lays a flat step where a plain one lays a blob', blob.n > 0 && blob.wide <= 4 && stair.rows === 2 && stair.wide === 6 && stair.n === 12, `a blob of ${blob.n} grains, ${blob.wide} wide over ${blob.rows} rows; a step of ${stair.wide} by ${stair.rows}`);
    await kr(host, () => { KR.msOn = false; });
    await Promise.all(all.map(p => kr(p, () => KR.home())));
  }

  // ---- team combos: two miners' work meeting in one place, and never one miner's alone ----
  {
    const A = f1, B = f2, aid = await idOf(A), bid = await idOf(B), pid = await idOf(phone);
    const done = k => kr(host, k => KR.run.combos[k] || 0, k), hp = e => kr(host, e => { const E = KR.ents.get(e); return E ? E.hp : -1; }, e), at = e => kr(host, e => { const E = KR.ents.get(e); return [E.x, E.y]; }, e);
    const everyone = k => agree(k => KR.run.combos[k] === 1, k), told = (p, name) => waitFor(p, t => [...document.querySelectorAll('.nk-feed div')].some(d => d.textContent.includes(t)), `COMBO: ${name}.`, 8000);
    // a test cave made 22 grains longer: room for two miners, a creature and something thrown
    const room = () => kr(host, () => { const s = KR.makeSpot(600), cx = (s.x - 2) / 4 - 5, cy = s.y / 4; for (let y = cy - 9; y < cy; y++) for (let x = cx + 9; x <= cx + 30; x++) KR.setCell(x, y, 0); return s; });
    const put = async (p, x, y) => { const i = await idOf(p); await caveAt(p, { x, y }); await kr(p, ([x, y]) => { KR.goto(x, y); KR.suit = 1; KR.tank = 1; }, [x, y]); await waitFor(host, ([i, x, y]) => { const q = i === KIT.net.myId ? KR.me : (KR.players.get(i) || {}).last; return q && Math.hypot(q.x - x, q.y - y) < 10; }, [i, x, y], 10000); };
    const eater = (x, y) => kr(host, ([x, y]) => { const id = KR.spawnEnt('eater', x, y); KR.ents.get(id).hp = 10; return id; }, [x, y]);
    const boot = async (p, e) => { const q = await at(e); await kr(p, q => KIT.net.send({ t: 'kick', x: q[0] - 14, y: q[1], f: 1 }), q); };
    const gone = [];
    await Promise.all(all.map(p => waitFor(p, () => !KR.dead, null, 30000)));
    await kr(host, () => { KR.simOff = true; }); // (creatures stay where they are put)

    // sitting duck: A's foam, then A's own boot (no combo), then B's
    const R1 = await room(); await put(A, R1.x, R1.y); await put(B, R1.x + 24, R1.y);
    const e1 = await eater(R1.x + 70, R1.y - 6); gone.push(e1);
    await kr(A, () => KR.fire('foam', 0.08));
    const stuck = await waitFor(host, ([e, by]) => { const E = KR.ents.get(e); return E && E.foam > 0 && E.foamBy === by; }, [e1, aid], 8000);
    await boot(A, e1); await waitFor(host, e => KR.ents.get(e).hp < 9.99, e1, 8000); const h1 = await hp(e1);
    ok('One miner alone makes no combo: their own foam and their own boot', stuck && h1 < 9.99 && await done('duck') === 0, `health 10 to ${h1.toFixed(2)}`);
    const shot = waitFor(B, () => KR.pops.length > 0, null, 8000).then(() => B.screenshot({ path: 'tests/out/combo.png' })); // (a picture of the callout while it is up; not a check)
    await boot(B, e1); await waitFor(host, ([e, h]) => KR.ents.get(e).hp < h - 0.01, [e1, h1], 8000); const h2 = await hp(e1); await shot;
    ok('Sitting duck: a crewmate\'s boot into it does double, every machine counts it, and the crew is told', h1 - h2 >= (10 - h1) * 1.9 && await everyone('duck') && await told(A, 'Sitting duck') && await told(B, 'Sitting duck') && await told(host, 'Sitting duck'), `${(10 - h1).toFixed(2)} alone, ${(h1 - h2).toFixed(2)} together`);

    // tee-up: A's jackhammer stuns it, B's boot sends it
    await kr(host, e => KR.ents.delete(e), e1);
    const e2 = await eater(R1.x + 40, R1.y - 6); gone.push(e2); await put(A, R1.x + 14, R1.y);
    await kr(A, q => KR.fire('jack', 0, q[0] - 8, q[1]), await at(e2));
    // (the stun is a second and a half: held open here, so that the check does not race it)
    const teed = await waitFor(host, ([e, by]) => { const E = KR.ents.get(e); if (!E || E.st !== 2 || E.stunBy !== by) return false; E.stunT = KR.t + 60; return true; }, [e2, aid], 8000), h3 = await hp(e2);
    await boot(B, e2); await waitFor(host, ([e, h]) => KR.ents.get(e).hp < h - 0.01, [e2, h3], 8000); const h4 = await hp(e2);
    ok('Tee-up: a boot into something a crewmate has just stunned hits three times as hard and sends it twice as far', teed && h3 - h4 >= 2.9 && await kr(host, e => Math.abs(KR.ents.get(e).vx) >= 500, e2) && await everyone('tee') && await told(B, 'Tee-up'), `${(h3 - h4).toFixed(2)} of harm`);

    // a kicked boulder hurts what is in its way; and swing: A kicks one, B hooks it, and it comes back through a rock-eater at twice the harm
    const R2 = await room(); await put(B, R2.x - 2, R2.y); await put(A, R2.x + 20, R2.y);
    const e3 = await eater(R2.x + 55, R2.y - 6), b1 = await kr(host, s => KR.spawnEnt('boulder', s.x + 40, s.y - 8), R2); gone.push(e3, b1);
    await waitFor(host, b => { const E = KR.ents.get(b); return E && !E.vx && !E.vy; }, b1, 8000);
    await kr(A, q => KIT.net.send({ t: 'kick', x: q[0] - 12, y: q[1], f: 1 }), await at(b1));
    ok('A kicked boulder hurts what it hits', await waitFor(host, e => KR.ents.get(e).hp <= 6.01, e3, 8000), `health 10 to ${(await hp(e3)).toFixed(2)}`);
    await kr(host, ([e, b]) => { KR.ents.delete(e); KR.ents.delete(b); }, [e3, b1]);
    const e4 = await eater(R2.x + 12, R2.y - 6), b2 = await kr(host, s => KR.spawnEnt('boulder', s.x + 62, s.y - 8), R2); gone.push(e4, b2);
    await waitFor(host, b => { const E = KR.ents.get(b); return E && !E.vx && !E.vy; }, b2, 8000); const q2 = await at(b2);
    await waitFor(B, ([b, x]) => { const E = KR.ents.get(b); return E && Math.abs(E.x - x) < 2; }, [b2, q2[0]], 8000);
    // (the host says when the kicked boulder has come down again, and B throws the hook then: the rule gives three seconds, and this takes well
    // under one. Hooked while it is still in the air off the far wall, it comes round high and can sail over what it was meant for. The eater
    // stands just in front of B, where the boulder comes in at chest height whatever its arc)
    await kr(A, q => KIT.net.send({ t: 'kick', x: q[0] - 12, y: q[1], f: 1 }), q2);
    const landed = await waitFor(host, ([b, y]) => { const E = KR.ents.get(b); return !!E && E.kickT != null && KR.t - E.kickT > 0.2 && E.y >= y - 2 && Math.abs(E.vy) < 40; }, [b2, q2[1]], 8000);
    const hooked = landed ? kr(B, b => { KIT.net.send({ t: 'tool', k: 'hook', e: b, x: KR.me.x, y: KR.me.y - 13, a: 0 }); return true; }, b2) : Promise.resolve(false);
    const hk = await hooked, sw = hk && await everyone('swing'), hit2 = sw && await waitFor(host, e => KR.ents.get(e).hp <= 2.01, e4, 8000);
    // (for the day it misses: whether the hook went, the swing was counted, and where the boulder, the eater and the hooker are on the host)
    const where = await kr(host, ([b, e, i]) => { const B = KR.ents.get(b), E = KR.ents.get(e), q = (KR.players.get(i) || {}).last; return `boulder ${B ? `${Math.round(B.x)},${Math.round(B.y)} v${Math.round(B.vx || 0)},${Math.round(B.vy || 0)} kicked ${B.kicked != null} swing ${B.swing}` : 'gone'}, eater ${E ? `${Math.round(E.x)},${Math.round(E.y)}` : 'gone'}, hooker ${q ? `${Math.round(q.x)},${Math.round(q.y)}` : '?'}`; }, [b2, e4, bid]);
    ok('Swing: a boulder one miner kicked and another hooked comes round and hits twice as hard', hit2 && await told(B, 'Swing'), `health 10 to ${(await hp(e4)).toFixed(2)}; hook sent ${hk}, swing counted ${sw}, ${where}`);

    // skeet: A's charge on the far wall (a long fuse, so that the check does not race it), B's shot sets it off
    const R3 = await room(); await put(A, R3.x, R3.y); await put(B, R3.x + 24, R3.y);
    const c1 = await kr(host, ([s, by, b]) => { const id = KR.spawnEnt('charge', s.x + 99, s.y - 14), E = KR.ents.get(id); E.fuse = 600; E.by = by; E.stuck = 1; KR.givePack(b, [3, 0, 0]); return id; }, [R3, aid, bid]);
    await pause(host, 400); const held = await kr(host, c => { const E = KR.ents.get(c); return !!E && E.stuck === 1; }, c1);
    await kr(B, () => KR.fire('shot', -0.03));
    ok('Skeet: a chunk from the launcher sets a crewmate\'s charge off there and then', held && await waitFor(host, c => !KR.ents.has(c), c1, 8000) && await everyone('skeet') && await told(A, 'Skeet'));

    // packed charge: A's foam on the floor, B's charge on it, nobody near
    const R4 = await room(); await put(A, R4.x, R4.y);
    await kr(A, () => KR.fire('foam', 0.3));
    const foamAt = s => kr(host, s => { const w = KR.w; let n = 0, sx = 0, sy = 0; for (let y = s.y / 4 - 10; y < s.y / 4; y++) for (let x = Math.floor(s.x / 4) - 6; x <= Math.floor(s.x / 4) + 26; x++) if (w.mat[y * 800 + x] === 14) { n++; sx += x * 4 + 2; sy += y * 4 + 2; } return n ? [sx / n, sy / n] : null; }, s);
    await waitFor(host, s => { const w = KR.w; for (let y = s.y / 4 - 10; y < s.y / 4; y++) for (let x = Math.floor(s.x / 4) - 6; x <= Math.floor(s.x / 4) + 26; x++) if (w.mat[y * 800 + x] === 14) return true; return false; }, R4, 8000);
    const fq = await foamAt(R4); await Promise.all([A, B].map(p => kr(p, () => KR.home()))); await pause(host, 600);
    await kr(host, ([q, by]) => { const id = KR.spawnEnt('charge', q[0], q[1] - 7), E = KR.ents.get(id); E.fuse = 0.5; E.by = by; E.stuck = 1; }, [fq, bid]);
    ok('Packed charge: a charge that goes off beside a crewmate\'s foam is packed by it', !!fq && await everyone('packed') && await told(B, 'Packed charge'));

    // called shot: the scout's sonar shows it, B's lance goes through it
    await kr(phone, () => KR.pickCrew('juno')); await agree(i => KR.cast[i] === 'juno', pid);
    await kr(host, () => KR.givePoints(2, 'juno')); for (const i of ['j-s1', 'j-s2']) { await kr(phone, i => KR.buySkill(i), i); await pause(phone, 300); }
    const pinger = await waitFor(phone, () => KR.my.act === 'sonar', null, 10000); await waitFor(phone, () => !(KR.actT > KR.t), null, 40000);
    const R5 = await room(); await put(phone, R5.x - 4, R5.y); await put(B, R5.x + 10, R5.y);
    const e5 = await eater(R5.x + 44, R5.y - 6); gone.push(e5);
    await kr(phone, () => KR.useAct());
    // (the ping lasts eight seconds: held open here, so that the check does not race it)
    const pinged = await waitFor(host, i => { const S = KR.sonar; if (!S || S.by !== i || !(S.until > KR.t)) return false; S.until = KR.t + 60; return true; }, pid, 10000);
    await kr(B, () => KR.fire('lance', 0));
    ok('Called shot: a lance through something a crewmate\'s sonar is showing does double', pinger && pinged && await waitFor(host, e => KR.ents.get(e).hp <= 6.01, e5, 8000) && await everyone('called') && await told(phone, 'Called shot'), `health 10 to ${(await hp(e5)).toFixed(2)}`);

    // the log book lists all six, and marks the ones done
    await A.bringToFront(); await kr(A, () => KR.openBook(true)); await A.click('.kr-book [data-tab="combos"]', CLICK);
    ok('The log book has a page of the combos, with what the crew has done marked', await waitFor(A, () => { const e = document.querySelector('.kr-book .kr-combos'); return !!e && e.querySelectorAll('p.h').length === 6 && e.querySelectorAll('small.on').length === 6 && /6 of 6 done/.test(document.querySelector('.kr-book .kr-hub-h').textContent); }, null, 8000));
    await A.screenshot({ path: 'tests/out/combos.png' }); await kr(A, () => KR.openBook(false));
    await kr(host, ids => { for (const i of ids) KR.ents.delete(i); for (const E of [...KR.ents.values()]) if (E.k === 'eater' || E.k === 'charge') KR.ents.delete(E.id); KR.simOff = false; }, gone);
    await Promise.all(all.map(p => waitFor(p, () => !KR.dead, null, 30000))); await Promise.all(all.map(p => kr(p, () => { KR.home(); KR.suit = 1; KR.tank = 1; })));
  }

  // ---- the Queen: the first layer's guardian, asleep in the nest the Rig comes to rest in ----
  {
    const others = k => kr(host, k => [...KR.ents.values()].filter(E => E.k === k).length, k), qs = () => kr(host, () => { const q = KR.queen(); return q ? `doing ${q.st}, health ${q.hp.toFixed(1)} of ${q.max}, rage ${q.rage}, at ${Math.round(q.x)},${Math.round(q.y)}` : 'no Queen'; });
    await kr(host, () => { KR.calm = true; KR.simOff = false; for (const E of [...KR.ents.values()]) if (E.k === 'eater' || E.k === 'mite' || E.k === 'crawler' || E.k === 'walker' || E.k === 'spore') KR.ents.delete(E.id); KR.moodBy(-0.1 - KR.run.mood); KR.rigSet({ hull: 1, breaches: [], thr: 0, brk: 0, jam: 0 }); });
    const nest = await kr(host, () => KR.w.nest), qid = await kr(host, () => KR.spawnQueen()), crewN = all.length;
    ok('The Queen sleeps at one end of her nest, and every miner can see her there', !!nest && qid > 0 && (await Promise.all(all.map(p => waitFor(p, id => { const E = KR.ents.get(id); return !!E && E.k === 'queen' && document.querySelector('.kr-boss').hidden; }, qid, 10000)))).every(Boolean) && await kr(host, n => { const q = KR.queen(); return q.st === 0 && q.max === 20 + 16 * n && Math.abs(q.x - KR.w.nest.qx) < 4; }, crewN), await qs());
    await kr(host, () => KR.rigDown());
    await Promise.all(all.map(p => waitFor(p, () => KR.rig.cy === KR.rig.stopCy && KR.rig.done, null, 15000))); await Promise.all(all.map(p => kr(p, () => { KR.home(); KR.suit = 1; })));
    ok('When the Rig settles on her floor she wakes and takes hold of it: the list says so, and she has a bar over her head', (await Promise.all(all.map(p => waitFor(p, () => KR.rig.held === 1 && KR.todo().includes('held') && !KR.todo().includes('drop') && !!KR.boss && KR.boss.st > 0 && !document.querySelector('.kr-boss').hidden, null, 20000)))).every(Boolean), await qs());
    await host.bringToFront(); await kr(host, () => { const s = KR.station('throttle'); KR.goto(s.x, s.y); });
    const locked = await waitFor(host, () => /lever is locked/.test(document.querySelector('.nk-prompt').textContent) && KR.t > KR.menuT, null, 8000); await host.keyboard.press('KeyE'); await pause(host, 900);
    ok('The drop lever is locked while she has hold of the hull', locked && await kr(host, () => KR.rig.drop === 0 && KR.rig.held === 1 && !KR.over));
    ok('She goes to the hull and chews it', await waitFor(host, () => KR.queen().st === 2 && KR.rig.hull < 1, null, 60000), await qs());
    // (her own rules stop here, so that nothing below is a race with her: what the crew does to her is the host's to work out, clock or no clock)
    await kr(host, () => { KR.simOff = true; });
    const at = await kr(host, () => { const q = KR.queen(); return { x: q.x, y: q.y, side: q.x < KR.w.nest.x ? -1 : 1 }; });
    await kr(f2, a => { KR.setBelt('jack', 'charge'); KR.hold(1); KR.goto(a.x + a.side * 60, KR.w.nest.y - 2); KR.suit = 1; }, at);
    await waitFor(host, ([id, a]) => { const q = (KR.players.get(id) || {}).last; return q && Math.abs(q.x - (a.x + a.side * 60)) < 8; }, [f2id, at], 10000);
    const hp0 = await kr(host, () => { for (let k = 0; k < 6; k++) KR.queenHit(1, 'pick'); KR.queenHit(2, 'lance'); KR.queenHit(1, 'kick'); const q = KR.queen(); return [q.hp, q.max, q.st]; });
    ok('Her plates turn the burner, the lance and a boot', hp0[0] === hp0[1] && hp0[2] !== 3, await qs());
    const jack = n => kr(f2, ([a, n]) => { const B = KR.me, g = Math.atan2(a.y - (B.y - 13), a.x - B.x); for (let k = 0; k < n; k++) KR.fire('jack', g, B.x + Math.cos(g) * 20, B.y - 13 + Math.sin(g) * 20); }, [at, n]);
    await jack(12);
    ok('A jackhammer kept on her plates tips her onto her back, and the bar says so to everyone', await waitFor(host, () => KR.queen().st === 3, null, 10000) && (await Promise.all(all.map(p => waitFor(p, () => KR.boss && KR.boss.st === 3 && /On her back/.test(document.querySelector('.kr-boss small').textContent), null, 10000)))).every(Boolean), await qs());
    await jack(5);
    ok('On her back the same jackhammer hurts her, and everyone\'s bar goes down', await waitFor(host, () => { const q = KR.queen(); return q.hp < q.max - 1.5; }, null, 10000) && (await Promise.all(all.map(p => waitFor(p, () => KR.boss && KR.boss.hp < 0.999 && parseFloat(document.querySelector('.kr-boss u').style.width) < 100, null, 10000)))).every(Boolean), await qs());
    await host.screenshot({ path: 'tests/out/queen.png' });
    const cap = await kr(host, () => { KR.queenHit(1000, 'pick'); const q = KR.queen(); return q ? [q.hp, q.max, q.rage] : null; });
    ok('However hard the crew hits, one spell on her back costs her a third of her health and no more', !!cap && Math.abs(cap[0] - cap[1] * 0.66) < 0.01, await qs());
    ok('Under two thirds she screams, and rock-eaters come out from under her', !!cap && cap[2] === 1 && await others('eater') >= 2, `${await others('eater')} eaters`);
    await kr(host, () => { for (const E of [...KR.ents.values()]) if (E.k === 'eater') KR.ents.delete(E.id); KR.simOff = false; });
    ok('She gets back up with her plates shut, and a jackhammer does not tip her again straight away', await waitFor(host, () => { const q = KR.queen(); return q.st !== 3 && q.guard > 0; }, null, 20000) && await kr(host, () => { KR.simOff = true; KR.queenSet({ guard: 3 }); for (let k = 0; k < 14; k++) KR.queenHit(0.4, 'jack'); return KR.queen().st !== 3; }), await qs());
    await kr(f2, () => { KR.home(); KR.suit = 1; }); await waitFor(host, id => { const q = (KR.players.get(id) || {}).last; return q && Math.abs(q.x - KR.station('throttle').x) < 120; }, f2id, 10000);
    const b0 = await kr(host, () => { const q = KR.queen(), h = q.hp; KR.queenSet({ guard: 0, jack: 0 }); KR.boom(q.x, q.y - 4, 40); const r = KR.queen(); return [h, r.hp, r.st]; });
    ok('A blast gets through her plates and lays her out', b0[1] < b0[0] - 2 && b0[2] === 3, `${b0[0].toFixed(1)} to ${b0[1].toFixed(1)}`);
    const sk0 = await kr(host, () => Object.values(KR.run.sk).map(v => v.p).join());
    await kr(host, () => { KR.queenSet({ st: 3, t: 5, took: 0, hp: 0.5 }); KR.queenHit(1, 'kick'); KR.simOff = false; });
    ok('Killing her frees the Rig: she is gone from every screen, the bar with her, and the list says to pull the lever', (await Promise.all(all.map(p => waitFor(p, id => !KR.ents.has(id) && KR.rig.held === 0 && KR.todo().includes('drop') && !KR.todo().includes('held') && document.querySelector('.kr-boss').hidden, qid, 15000)))).every(Boolean));
    ok('All seven get a skill point for it, the diary has it, and she leaves ore behind', await waitFor(f1, was => Object.values(KR.run.sk).map(v => v.p - 1).join() === was && KR.run.diary.some(e => /killed the Queen with a boot/.test(e.x)), sk0, 10000) && await others('ore') >= 6, `${await others('ore')} ore`);
    // a planet the crew has been kind to has a Queen who only wants feeding
    await kr(host, () => { for (const E of [...KR.ents.values()]) if (E.k === 'ore' || E.k === 'shard' || E.k === 'eater') KR.ents.delete(E.id); KR.moodBy(0.5 - KR.run.mood); KR.rigSet({ hull: 1, breaches: [] }); });
    const qid2 = await kr(host, () => KR.spawnQueen());
    ok('On a kind planet she wakes hungry, not angry: she sits on the hull, harms nobody, and the bar says what she wants', (await Promise.all(all.map(p => waitFor(p, ([id, n]) => KR.ents.has(id) && KR.rig.held === 2 && !!KR.boss && KR.boss.calm === 1 && KR.boss.want === 3 + n && new RegExp(`wants ${3 + n} more ore`).test(document.querySelector('.kr-boss small').textContent), [qid2, crewN], 20000)))).every(Boolean), await qs());
    await waitFor(host, () => { const q = KR.queen(); return q.st === 6 && Math.abs(q.x - (q.x < KR.w.nest.x ? KR.rig.cx * 4 - 40 : (KR.rig.cx + 52) * 4 + 40)) < 8; }, null, 60000);
    const at2 = await kr(host, id => { const q = KR.queen(); KR.givePack(id, [14, 1, 0]); return { x: q.x, side: q.x < KR.w.nest.x ? -1 : 1, hull: KR.rig.hull }; }, f2id);
    await kr(f2, a => { KR.goto(a.x + a.side * 66, KR.w.nest.y - 2); KR.suit = 1; }, at2); await f2.bringToFront();
    ok('Beside her, the prompt offers to feed her', await waitFor(f2, () => KR.near && KR.near.id === 'queen' && KR.pack[0] === 14 && /Feed the Queen your ore/.test(document.querySelector('.nk-prompt').textContent) && KR.t > KR.menuT, null, 10000), await kr(f2, () => `${KR.near && KR.near.id}, pack ${KR.pack.join()}, ${document.querySelector('.nk-prompt').textContent}`));
    await f2.keyboard.press('KeyE');
    ok('Fed what she wants, she lets go of the Rig and takes only that much', await waitFor(host, () => KR.queen() && KR.queen().st === 7 && KR.rig.held === 0, null, 10000) && await waitFor(f2, n => KR.pack[0] === 14 - (3 + n) && KR.pack[1] === 1, crewN, 8000) && await kr(f2, () => KR.suit > 0.99) && await kr(host, h => KR.rig.hull === h, at2.hull), `${await qs()}, pack ${await kr(f2, () => KR.pack.join())}`);
    ok('She goes back into the rock, the planet likes the crew better for it, and all seven get a skill point', (await Promise.all(all.map(p => waitFor(p, id => !KR.ents.has(id) && document.querySelector('.kr-boss').hidden && KR.todo().includes('drop'), qid2, 30000)))).every(Boolean) && await waitFor(f1, was => KR.run.mood > 0.55 && Object.values(KR.run.sk).map(v => v.p - 2).join() === was && KR.run.diary.some(e => /fed the Queen/.test(e.x)), sk0, 10000), `mood ${await kr(host, () => KR.run.mood.toFixed(2))}`);
    await Promise.all(all.map(p => kr(p, () => { KR.home(); KR.suit = 1; }))); await host.bringToFront();
  }

  // ---- the Broodmother: the Bloom's guardian. The test's descent has no Bloom, so her garden is grown here, away from the Rig ----
  {
    // (her state, or a root's, as this machine has it: the host has the thing itself, everyone else the bits the host sends)
    await Promise.all(all.map(p => kr(p, () => { window.__st = E => !E ? -1 : KIT.net.host ? E.st : (E.f | 0) & (E.k === 'brood' ? 7 : 3); })));
    const bs = () => kr(host, () => { const b = KR.brood(); return (b ? `doing ${b.st}, ${b.n} of ${b.max} roots burnt, roots ${b.bulbs.map(q => `${q.i}:${q.st}:${q.hp.toFixed(1)}`).join(' ')}` : 'no Broodmother') + `, held ${KR.rig.held}, mood ${KR.run.mood.toFixed(2)}, diary ${KR.run.diary.length}`; });
    const hostHas = async p => { const i = await idOf(p), h = await kr(p, () => [KR.me.x, KR.me.y]); return waitFor(host, ([i, h]) => { const q = (KR.players.get(i) || {}).last; return q && Math.hypot(q.x - h[0], q.y - h[1]) < 16; }, [i, h], 10000); };
    const count = k => kr(host, k => [...KR.ents.values()].filter(E => E.k === k).length, k), sweep = (...ks) => kr(host, ks => { for (const E of [...KR.ents.values()]) if (ks.includes(E.k)) KR.ents.delete(E.id); }, ks);
    const m0 = await kr(host, () => { KR.calm = true; KR.simOff = true; const m = KR.run.mood; KR.moodBy(-0.1 - m); return m; }); await sweep('walker', 'spore', 'eater');
    const N = await kr(host, () => KR.makeGarden()), bid = await kr(host, () => KR.spawnBrood()), B0 = await kr(host, () => KR.brood()), crewN = all.length, ids = B0.bulbs.map(b => b.id), order = B0.order, d = -N.side; // (d: the way the garden opens from her wall)
    const sees = (p, bid, ids, want, ms = 15000) => waitFor(p, ([bid, ids, want]) => __st(KR.ents.get(bid)) === want[0] && ids.every((id, i) => __st(KR.ents.get(id)) === want[1][i]), [bid, ids, want], ms);
    const everyone = async f => (await Promise.all(all.map(f))).every(Boolean);
    const want = (open, k = 1) => [0, 1, 2, 3].map(i => order.indexOf(i) < open ? 2 : order.indexOf(i) === open ? k : 0); // (the roots before this one burnt, this one open, the rest shut)
    const barSays = re => everyone(p => waitFor(p, src => { const el = document.querySelector('.kr-boss'); return !el.hidden && el.querySelector('b').textContent === 'THE BROODMOTHER' && new RegExp(src).test(el.querySelector('small').textContent) && !!KR.boss && KR.boss.k === 'brood'; }, re.source, 10000));
    ok('The Broodmother sleeps in her garden with her four roots shut, on every machine, and her roots have the Rig: the list says so', bid > 0 && B0.max === 4 && B0.bulbs.every(b => b.max === 10 + 6 * crewN) && await everyone(p => sees(p, bid, ids, [0, [0, 0, 0, 0]])) && await everyone(p => waitFor(p, () => KR.rig.held === 3 && KR.todo().includes('held') && !KR.todo().includes('drop') && document.querySelector('.kr-boss').hidden, null, 10000)), await bs());
    await host.bringToFront(); await kr(host, () => { const s = KR.station('throttle'); KR.goto(s.x, s.y); });
    const locked = await waitFor(host, () => /lever is locked: the Broodmother has her roots/.test(document.querySelector('.nk-prompt').textContent) && KR.t > KR.menuT, null, 8000); await host.keyboard.press('KeyE'); await pause(host, 900);
    ok('The drop lever is locked while her roots are round the hull', locked && await kr(host, () => KR.rig.drop === 0 && KR.rig.held === 3 && !KR.over), await kr(host, () => document.querySelector('.nk-prompt').textContent));
    // one miner walks in and puts a jackhammer to her
    const by = { x: N.bx + d * 30, y: N.y }; await caveAt(f1, by);
    await kr(f1, ([s, d]) => { KR.goto(s.x, s.y - 2); KR.me.face = -d; KR.suit = 1; KR.tank = 1; }, [by, d]); await hostHas(f1);
    await kr(f1, a => KR.fire('jack', a), d > 0 ? Math.PI : 0);
    ok('A jackhammer on her bark wakes her angry: she has a bar, it says which root, and every machine sees the same one open', await everyone(p => sees(p, bid, ids, [1, want(0)])) && await barSays(/^Root 1 of 4/), await bs());
    await f1.bringToFront(); await pause(f1, 500); await f1.screenshot({ path: 'tests/out/brood.png' }); await host.bringToFront();
    // her own clock, let run for one breath (the rest of this section holds it still): with a root whole she spits spores at whoever is near
    await kr(host, () => { KR.broodSet({ pt: 0.01, wt: 999 }); KR.simOff = false; });
    const spat = await everyone(p => waitFor(p, () => [...KR.ents.values()].some(E => E.k === 'spore'), null, 10000));
    const cloud = await kr(host, () => { KR.simOff = true; const S = [...KR.ents.values()].find(E => E.k === 'spore'); if (!S) return 9999; let near = Math.hypot(KR.me.x - S.x, KR.me.y - 20 - S.y); for (const P of KR.players.values()) if (P.last) near = Math.min(near, Math.hypot(P.last.x - S.x, P.last.y - 20 - S.y)); return Math.round(near); });
    ok('While a root is whole she spits clouds of spores at the crew, wherever they are standing', spat && cloud < 60, `the cloud is ${cloud} px from the nearest miner`);
    await sweep('spore'); await Promise.all(all.map(p => kr(p, () => { KR.suit = 1; KR.tank = 1; })));
    // fire on a root she is not feeding from: the burner, then the cutter, on the last one she will get to
    const shut = await kr(host, ([i, id]) => { KR.bulbHit(i, 5, 'pick', id); KR.bulbHit(i, 5, 'cut', id); const b = KR.brood(); return { hp: b.bulbs[i].hp, max: b.bulbs[i].max, st: b.bulbs[i].st, n: b.n, spores: [...KR.ents.values()].filter(E => E.k === 'spore').length }; }, [order[3], f1id]);
    ok('Fire on a root she is not feeding from burns nothing, and gets one cloud of spores in the face', shut.hp === shut.max && shut.st === 0 && shut.n === 0 && shut.spores === 1, JSON.stringify(shut));
    await sweep('spore');
    // the four roots in her order: the first to hand that a miner can stand beside gets a real burner, the others the host's hand
    const opened = [], bar = []; let real = null, deaf = null, dropped = 0;
    for (let k = 0; k < 4; k++) {
      const i = order[k], b = B0.bulbs[i];
      opened.push(await everyone(p => sees(p, bid, ids, [1, want(k)])) && await barSays(new RegExp(`^Root ${k + 1} of 4`)));
      if (k === 0) deaf = await kr(host, ([i, id]) => { KR.bulbHit(i, 5, 'jack', id); KR.bulbHit(i, 5, 'kick', id); const q = KR.brood().bulbs[i]; return { hp: q.hp, max: q.max, st: q.st }; }, [i, f1id]);
      if (i === 1 || real) await kr(host, ([i, id, kind]) => KR.bulbHit(i, 999, kind, id), [i, f2id, k % 2 ? 'boom' : 'cut']);
      else {
        // the host's hand burns it down to its last, and every machine's bar shows that; then the miner's own burner, held on
        await kr(host, ([i, id]) => { const q = KR.brood().bulbs[i]; KR.bulbHit(i, q.hp - 4, 'pick', id); }, [i, f1id]);
        bar.push(await everyone(p => waitFor(p, () => KR.boss && KR.boss.hp > 0 && KR.boss.hp < 0.2, null, 10000)));
        const s = i === 0 ? { x: b.x - d * 24, y: b.y + 9, f: d } : { x: b.x - 12, y: b.y + 9, f: 1 };
        await caveAt(f1, s); await kr(f1, s => { KR.goto(s.x, s.y); KR.me.face = s.f; KR.suit = 1; KR.tank = 1; }, s); await hostHas(f1);
        real = await kr(f1, async ([id, f]) => { const t0 = performance.now(); let n = 0; while (performance.now() - t0 < 12000 && __st(KR.ents.get(id)) === 1) { KIT.net.send({ t: 'dig', a: f > 0 ? 0 : Math.PI, x: KR.me.x, y: KR.me.y }); n++; await new Promise(r => setTimeout(r, 85)); } return { root: 0, st: __st(KR.ents.get(id)), ticks: n, seconds: +((performance.now() - t0) / 1000).toFixed(1), pinned: !!KR.pinned, at: `${Math.round(KR.me.x)},${Math.round(KR.me.y)}` }; }, [ids[i], s.f]);
        real.root = i; real.spot = `${Math.round(s.x)},${Math.round(s.y)}`;
      }
      if (k === 0) { await waitFor(host, () => KR.brood().n === 1, null, 8000); dropped = await count('walker'); }
    }
    ok('A jackhammer or a boot on the root she feeds from does nothing: only fire burns it', !!deaf && deaf.hp === deaf.max && deaf.st === 1, JSON.stringify(deaf));
    ok('A burner held on the open root burns it through, and the bar over her head shows how much of it is left on every machine', !!real && real.st === 2 && bar.every(Boolean) && bar.length === 1, JSON.stringify(real));
    ok('When a root goes she drops walkers, and the next root opens: each in her order, one at a time, the same on every machine', opened.every(Boolean) && opened.length === 4 && dropped >= 1 && dropped <= 2, `opened ${opened.map(Number).join('')}, ${dropped} walkers after the first root, ${await bs()}`);
    await sweep('walker');
    ok('With every root burnt she wilts, and the bar says to put her down: her roots still have the Rig', await everyone(p => sees(p, bid, ids, [2, [2, 2, 2, 2]])) && await barSays(/^Every root is gone/) && await everyone(p => kr(p, () => KR.rig.held === 3)) && await kr(host, () => KR.run.diary.filter(e => /of the Broodmother's roots/.test(e.x)).length === 4), await bs());
    // a real boot from another miner, and a cloud of her spores hanging about to die with her
    const sk1 = await kr(host, () => Object.values(KR.run.sk).map(v => v.p).join()), mood1 = await kr(host, ([N, d]) => { KR.ents.get(KR.spawnEnt('spore', N.bx + d * 90, N.y - 30)).life = 20; return KR.run.mood; }, [N, d]);
    await kr(f2, ([s, d]) => { KR.goto(s.x, s.y - 2); KR.me.face = -d; KR.suit = 1; KR.tank = 1; }, [by, d]); await hostHas(f2);
    await kr(f2, () => KIT.net.send({ t: 'kick', x: KR.me.x, y: KR.me.y - 10, f: KR.me.face }));
    // (what one miner's machine has afterwards, for the day one of these misses: the points, the mood, the last of the diary, the list)
    const after = p => kr(p, () => `points ${Object.values(KR.run.sk).map(v => v.p).join()}, mood ${KR.run.mood.toFixed(2)}, list ${KR.todo().join()}, held ${KR.rig.held}, bar ${document.querySelector('.kr-boss').hidden ? 'hidden' : 'up'}, boss ${JSON.stringify(KR.boss)}, diary: ${KR.run.diary.slice(-3).map(e => e.x).join(' / ')}`);
    const gone = await everyone(p => waitFor(p, ([bid, ids]) => !KR.ents.has(bid) && !KR.boss && document.querySelector('.kr-boss').hidden && KR.rig.held === 0 && KR.todo().includes('drop') && ids.every(id => __st(KR.ents.get(id)) === 2), [bid, ids], 15000));
    const paid = await waitFor(f1, was => Object.values(KR.run.sk).map(v => v.p - 1).join() === was && KR.run.diary.some(e => /put the Broodmother down with a boot/.test(e.x)), sk1, 10000) && await kr(host, m => KR.run.mood < m - 0.1, mood1), clouds = await count('spore'); // (the mood is the host's: the others are told when it crosses a step)
    ok('Wilted, a boot puts her down: the bar goes, the lever is free, her spores die with her, the planet minds, and all seven get a skill point', gone && paid && clouds === 0, `gone ${gone}, paid ${paid} (points were ${sk1}, mood ${mood1.toFixed(2)}), ${clouds} clouds left; one miner has: ${await after(f1)}; the host: ${await bs()}`);
    // a planet the crew has been kind to has a Broodmother with one rotten root, who only wants it cut out
    await sweep('walker', 'spore', 'ore', 'shard'); await kr(host, () => KR.moodBy(0.6 - KR.run.mood));
    const bid2 = await kr(host, () => { const id = KR.spawnBrood(); KR.wakeBrood(false); return id; }), ids2 = (await kr(host, () => KR.brood())).bulbs.map(b => b.id), rot = order[0], rotten = [0, 1, 2, 3].map(i => i === rot ? 3 : 0);
    ok('On a kind planet she wakes with one rotten root and only wants it cut out: every machine sees which, and her roots keep the Rig until it is', bid2 > 0 && ids2.length === 4 && await everyone(p => sees(p, bid2, ids2, [6, rotten])) && await barSays(/wants the rot cut out/) && await everyone(p => kr(p, () => KR.rig.held === 4 && KR.todo().includes('held') && KR.boss.calm === 1)), await bs());
    await kr(host, ([i, id]) => KR.bulbHit(i, 3, 'pick', id), [order[2], f1id]);
    ok('Burn a healthy root instead and it is a fight after all', await everyone(p => sees(p, bid2, ids2, [1, want(0)])) && await barSays(/^Root 1 of 4/) && await everyone(p => waitFor(p, () => KR.rig.held === 3, null, 8000)), await bs());
    await kr(host, () => { KR.broodSet({ st: 0 }); KR.wakeBrood(false); }); await everyone(p => sees(p, bid2, ids2, [6, rotten]));
    const sk2 = await kr(host, () => Object.values(KR.run.sk).map(v => v.p).join()), mood2 = await kr(host, () => KR.run.mood);
    await kr(host, ([i, id]) => { KR.bulbHit(i, 5, 'jack', id); KR.bulbHit(i, 999, 'cut', id); }, [rot, f2id]);
    const let2 = await everyone(p => waitFor(p, ([bid, id]) => __st(KR.ents.get(bid)) === 7 && __st(KR.ents.get(id)) === 2 && KR.rig.held === 0 && document.querySelector('.kr-boss').hidden && KR.todo().includes('drop'), [bid2, ids2[rot]], 15000));
    const paid2 = await waitFor(f1, was => Object.values(KR.run.sk).map(v => v.p - 1).join() === was && KR.run.diary.some(e => /cut the rot out of the Broodmother/.test(e.x)), sk2, 10000) && await kr(host, m => KR.run.mood > m + 0.1, mood2);
    ok('The rot burnt out, she lets the Rig go and stays where she is: the planet likes the crew better for it, and all seven get a skill point', let2 && paid2, `let go ${let2}, paid ${paid2} (points were ${sk2}, mood ${mood2.toFixed(2)}); one miner has: ${await after(f1)}; the host: ${await bs()}`);
    // put away: nothing of hers is left for the sections below, and the planet feels as it did
    await sweep('brood', 'bulb', 'walker', 'spore', 'ore', 'shard'); await kr(host, m => { KR.moodBy(m - KR.run.mood); KR.simOff = false; }, m0);
    await Promise.all(all.map(p => kr(p, () => { KR.home(); KR.suit = 1; KR.tank = 1; }))); await everyone(p => waitFor(p, () => KR.rig.held === 0 && !KR.boss, null, 10000)); await host.bringToFront();
  }

  // ---- the Glass's last hall: no guardian. The Rig drills through a plug of crystal while the hall comes down. The test's descent has no Glass, so the hall is grown here ----
  {
    const RGm = await import('../src/kr/rig.js'), PLUG = RGm.TUNE.plug, everyone = async f => (await Promise.all(all.map(f))).every(Boolean);
    const hs = () => kr(host, () => `plug ${Math.round(KR.rig.plug)}, done ${KR.rig.done}, drop ${KR.rig.drop.toFixed(1)}, hull ${KR.rig.hull.toFixed(3)}, thr ${KR.rig.thr}, jam ${KR.rig.jam}, glass ${JSON.stringify(KR.shatState())}, list ${KR.todo().join()}`);
    const hostHas = async p => { const i = await idOf(p), h = await kr(p, () => [KR.me.x, KR.me.y]); return waitFor(host, ([i, h]) => { const q = (KR.players.get(i) || {}).last; return q && Math.hypot(q.x - h[0], q.y - h[1]) < 16; }, [i, h], 10000); };
    await kr(host, () => { KR.calm = true; KR.simOff = true; for (const E of [...KR.ents.values()]) if (E.k === 'eater' || E.k === 'mite' || E.k === 'crawler' || E.k === 'walker' || E.k === 'spore') KR.ents.delete(E.id); });
    await Promise.all(all.filter(p => p !== host).map(p => kr(p, () => KR.makeCath()))); // (all: whoever is in the crew now)
    const H = await kr(host, () => { const N = KR.makeCath(); KR.onPlug(); KR.rigSet({ hull: 1, breaches: [], fuel: 1, heat: 0, cool: 1, jam: 0, brk: 0, scram: 0 }); return N; });
    await Promise.all(all.map(p => kr(p, () => { KR.home(); KR.suit = 1; })));
    const barSays = (re, ms = 10000) => everyone(p => waitFor(p, src => { const el = document.querySelector('.kr-boss'); return !el.hidden && el.classList.contains('glass') && new RegExp(src).test(el.textContent); }, re.source, ms));
    ok('On the plug, the Rig is not done: the list says to drill out, the lever is only a throttle, and every machine has a bar for the plug', await everyone(p => waitFor(p, n => KR.rig.plug === n && !KR.rig.done && KR.todo().includes('plug') && !KR.todo().includes('drop'), PLUG, 10000)) && await barSays(/THE PLUG/), await hs());
    await kr(host, () => { KR.simOff = false; KR.rigSet({ thr: 1 }); }); // (the Rig's rules run only while the world's do)
    // (crystal jams the drill more than rock: a jam here is the game working, but this check is about the plug, so the host clears it)
    // (and it can jam again while the crew's bars are being read, which turns every bar to "jammed": CI's miss on 581c20a, planet 731622567. So it clears them the whole way through)
    await kr(host, () => { KR.unjamT = setInterval(() => { if (KR.rig.jam) KR.rigSet({ jam: 0 }); }, 50); });
    await waitFor(host, n => KR.rig.plug < n - 100, PLUG, 15000);
    ok('Running the drill grinds the plug, the hall starts coming apart, and every machine\'s bar shows how far through', await everyone(p => waitFor(p, n => KR.rig.plug < n - 100, PLUG, 15000)) && await barSays(/HALL IS COMING DOWN.*Drilling out: [0-9]+% through the plug/) && await kr(host, () => !!KR.shatState() && KR.run.diary.some(e => /hall started coming apart/.test(e.x))), await hs());
    await kr(host, () => { clearInterval(KR.unjamT); KR.rigSet({ thr: 0, jam: 0 }); KR.simOff = true; }); await pause(host, 300); // (from here the test says when glass falls)
    for (const E of await kr(host, () => [...KR.ents.values()].filter(E => E.k === 'spike').map(E => E.id))) await kr(host, id => KR.ents.delete(id), E);
    // glass over one of the crew: it glints on every machine, then falls on them
    // (a spike still hanging: while the drill ran, glass fell by itself, and on a slow machine the first spike may be gone already. CI's miss on f3ce27d, planet 402307260: dropGlass took the next one along, 28 px from the miner)
    const sp = await kr(host, () => KR.w.cath.spikes[KR.shat.hung[0]]);
    await caveAt(f1, { x: sp.x, y: H.y - 2 }); await kr(f1, ([x, y]) => { KR.goto(x, y); KR.suit = 1; KR.tank = 1; }, [sp.x, H.y - 2]); await hostHas(f1);
    await Promise.all(all.map(p => kr(p, () => { window.__glint = 0; const t = setInterval(() => { if (KR.glints.length) { window.__glint = 1; clearInterval(t); } }, 50); })));
    const g1 = await kr(host, x => KR.dropGlass(x), sp.x);
    const glinted = await everyone(p => waitFor(p, () => window.__glint === 1, null, 8000));
    ok('Glass glints on the roof first, on every machine, then falls on whoever is under it', !!g1 && glinted && await waitFor(f1, () => KR.suit < 0.9 || !!KR.dead, null, 10000), `${await kr(f1, () => `suit ${KR.suit.toFixed(2)}, at ${Math.round(KR.me.x)},${Math.round(KR.me.y)}`)}, glass from ${g1 && Math.round(g1.x)}; ${await hs()}`);
    // glass down the shaft onto the hull
    const hull0 = await kr(host, () => KR.rig.hull); await kr(host, () => KR.dropGlass('hull'));
    ok('Glass down the Rig\'s shaft dents the hull, and every machine sees it', await everyone(p => waitFor(p, h => KR.rig.hull < h - 0.03, hull0, 10000)), await hs());
    // a brace over a miner catches it
    const sp2 = await kr(host, x => { const L = KR.w.cath.spikes.filter(q => Math.abs(q.x - x) > 40); return L[0]; }, sp.x);
    await kr(host, ([q, fy]) => { const cx = Math.floor(q.x / 4), y = Math.floor(fy / 4) - 10; for (let x = cx - 3; x <= cx + 3; x++) KR.setCell(x, y, 15); }, [sp2, H.y]);
    await caveAt(f2, { x: sp2.x, y: H.y - 2 }); await waitFor(f2, ([x, y]) => KR.w.mat[(Math.floor(y / 4) - 10) * 800 + Math.floor(x / 4)] === 15, [sp2.x, H.y], 10000);
    await kr(f2, ([x, y]) => { KR.goto(x, y); KR.suit = 1; KR.tank = 1; }, [sp2.x, H.y - 2]); await hostHas(f2);
    await kr(host, x => KR.dropGlass(x), sp2.x);
    ok('A brace over a miner\'s head catches the glass', await waitFor(host, () => (KR.shatState() || {}).due === 0 && (KR.shatState() || {}).falling === 0, null, 10000) && await pause(f2, 600) === undefined && await kr(f2, () => KR.suit > 0.99 && !KR.dead), `${await kr(f2, () => `suit ${KR.suit.toFixed(2)}`)}; ${await hs()}`);
    // through: the floor goes and the drop counts down by itself, with the rest of the roof coming down
    await Promise.all(all.map(p => kr(p, () => { KR.home(); KR.suit = 1; }))); await kr(host, () => { KR.simOff = false; KR.rigSet({ plug: 40, thr: 2, jam: 0, brk: 0, fuel: 1 }); });
    ok('Through the plug, the floor goes: the drop counts down by itself on every machine, and the rest of the roof starts to come down', await everyone(p => waitFor(p, () => KR.rig.done && KR.rig.drop > 0 && KR.todo()[0] === 'drop' && document.querySelector('.kr-boss').hidden, null, 10000)) && await kr(host, () => (KR.shatState() || {}).down === 1 && KR.run.diary.some(e => /drilled out of the Glass/.test(e.x))), await hs());
    // put away before the drop happens: the floor of the first layer is checked next
    await kr(host, () => { KR.simOff = true; KR.rigSet({ drop: 0, plug: 0, done: 1, thr: 0, jam: 0, brk: 0, scram: 0, hull: 1, breaches: [] }); KR.shatOff(); for (const E of [...KR.ents.values()]) if (E.k === 'spike' || E.k === 'shard') KR.ents.delete(E.id); KR.simOff = false; });
    await everyone(p => waitFor(p, () => KR.rig.drop === 0 && KR.rig.plug === 0, null, 10000));
  }

  // ---- the Furnace Gate: no guardian. While the drill grinds the gate at the bottom of the Kiln, magma comes up through the vents and fills the chamber. The test's descent has no Kiln, so the chamber is made here ----
  {
    const RGm = await import('../src/kr/rig.js'), PLUG = RGm.TUNE.plug, everyone = async f => (await Promise.all(all.map(f))).every(Boolean);
    const gs = () => kr(host, () => `plug ${Math.round(KR.rig.plug)}, done ${KR.rig.done}, drop ${KR.rig.drop.toFixed(1)}, heat ${KR.rig.heat.toFixed(3)}, thr ${KR.rig.thr}, jam ${KR.rig.jam}, flood ${JSON.stringify(KR.floodState())}, list ${KR.todo().join()}`);
    await Promise.all(all.map(p => kr(p, () => { KR.w.cath = null; })));
    await kr(host, () => { KR.calm = true; KR.simOff = true; });
    await Promise.all(all.filter(p => p !== host).map(p => kr(p, () => KR.makeGate())));
    const N = await kr(host, () => { const N = KR.makeGate(); KR.onPlug(); KR.rigSet({ hull: 1, breaches: [], fuel: 1, heat: 0, cool: 1, jam: 0, brk: 0, scram: 0 }); return N; });
    await Promise.all(all.map(p => kr(p, () => { KR.home(); KR.suit = 1; })));
    const barSays = (re, ms = 10000) => everyone(p => waitFor(p, src => { const el = document.querySelector('.kr-boss'); return !el.hidden && el.classList.contains('gate') && new RegExp(src).test(el.textContent); }, re.source, ms));
    ok('The Kiln ends at the Furnace Gate: a chamber over the gate with glowing vents in its floor, and a bar for it on every machine', N.vents.length >= 4 && await everyone(p => waitFor(p, v => KR.w.mat[(KR.w.gate.fl + 1) * 800 + Math.floor(v.x / 4) + 1] === 21 || KR.w.mat[KR.w.gate.fl * 800 + Math.floor(v.x / 4)] === 21, N.vents[0], 10000)) && await barSays(/THE FURNACE GATE/), await gs());
    await kr(host, () => { KR.simOff = false; KR.rigSet({ thr: 1 }); KR.unjamT = setInterval(() => { if (KR.rig.jam) KR.rigSet({ jam: 0 }); }, 50); });
    const rose = await waitFor(host, () => { const F = KR.floodState(); return !!F && F.lvl <= F.fl - 2; }, null, 25000);
    const x = await kr(host, () => { const R = KR.rig, g = KR.w.gate; return Math.floor((g.x0 + 16) / 4) < R.cx - 4 ? Math.floor((g.x0 + 16) / 4) : Math.floor((g.x1 - 16) / 4); });
    ok('Running the drill on the gate brings the magma up through the vents: the chamber floor floods on every machine, and the bar says it is rising', rose && await everyone(p => waitFor(p, x => KR.w.mat[(KR.w.gate.fl - 1) * 800 + x] === 21, x, 10000)) && await barSays(/MAGMA IS RISING.*through the gate/) && await kr(host, () => KR.run.diary.some(e => /magma started coming up/.test(e.x))), await gs());
    await kr(host, () => { clearInterval(KR.unjamT); KR.rigSet({ thr: 0, jam: 0, heat: 0.1 }); });
    // a hull sunk in it runs hot
    await kr(host, () => { KR.flood.acc = 26; }); await waitFor(host, () => KR.floodState().lvl <= KR.floodState().fl - 25, null, 5000);
    const h0 = await kr(host, () => KR.rig.heat); await pause(host, 3000);
    ok('A hull sunk in magma heats up, even with the drill off', await kr(host, h => KR.rig.heat > h + 0.025, h0), `from ${h0.toFixed(3)}: ${await gs()}`);
    // foam on a vent shuts it
    const open0 = await kr(host, () => KR.floodState().open);
    await kr(host, v => { const x = Math.floor(v.x / 4), fl = KR.w.gate.fl; for (let d = 0; d < 6; d++) if (KR.w.mat[(fl + d) * 800 + x + (d & 1)] === 21) KR.setCell(x + (d & 1), fl + d, 2); }, N.vents[0]);
    ok('A vent sealed (foam sets magma to rock) stops spitting, and the magma comes up slower', await waitFor(host, n => KR.floodState().open === n - 1, open0, 5000), await gs());
    // through: the drop counts down by itself and the magma comes faster
    await Promise.all(all.map(p => kr(p, () => { KR.home(); KR.suit = 1; }))); await kr(host, () => { KR.rigSet({ plug: 40, thr: 2, jam: 0, brk: 0, fuel: 1, heat: 0, scram: 0 }); KR.unjamT = setInterval(() => { if (KR.rig.jam) KR.rigSet({ jam: 0 }); }, 50); }); // (a jam is the drill's luck, not what this check is about: a rehearsal on planet 214596268 jammed at 30 and stopped)
    ok('Through the gate, the floor goes: the drop counts down by itself on every machine and the magma comes faster', await everyone(p => waitFor(p, () => KR.rig.done && KR.rig.drop > 0 && KR.todo()[0] === 'drop', null, 10000)) && await kr(host, () => KR.floodState().out === 1), await gs());
    await kr(host, () => clearInterval(KR.unjamT));
    // put away: no magma, no gate, no drop
    await kr(host, () => { KR.simOff = true; KR.rigSet({ drop: 0, plug: 0, done: 1, thr: 0, jam: 0, brk: 0, scram: 0, heat: 0, hull: 1, breaches: [] }); KR.floodOff(); const g = KR.w.gate; for (let y = g.top - 4; y < g.fl + 8; y++) for (let x = Math.floor(g.x0 / 4) - 2; x <= Math.floor(g.x1 / 4) + 2; x++) if (KR.w.mat[y * 800 + x] === 21) KR.setCell(x, y, y >= g.fl ? 2 : 0); KR.simOff = false; });
    await Promise.all(all.map(p => kr(p, () => { KR.w.gate = null; })));
    await everyone(p => waitFor(p, () => KR.rig.drop === 0 && KR.rig.plug === 0, null, 10000));
  }

  // ---- the Ferryman: the Sump's guardian, wrapped round the hull. The test's descent has no Sump, so the cistern is made here ----
  {
    const everyone = async f => (await Promise.all(all.map(f))).every(Boolean), crewN = all.length;
    const hostHas = async p => { const i = await kr(p, () => KIT.net.myId), h = await kr(p, () => [KR.me.x, KR.me.y]); return waitFor(host, ([i, h]) => { const q = (KR.players.get(i) || {}).last; return q && Math.hypot(q.x - h[0], q.y - h[1]) < 16; }, [i, h], 10000); };
    const fs = () => kr(host, () => { const F = KR.ferry(); return `${F ? JSON.stringify({ ...F, coils: F.coils.length }) : 'no ferryman'} hull ${KR.rig.hull.toFixed(3)} held ${KR.rig.held} breaches ${JSON.stringify(KR.rig.breaches)} mood ${KR.run.mood.toFixed(2)}`; });
    const barSays = (re, ms = 10000) => everyone(p => waitFor(p, src => { const el = document.querySelector('.kr-boss'); return !el.hidden && el.classList.contains('ferry') && new RegExp(src).test(el.textContent); }, re.source, ms));
    const mood0 = await kr(host, () => KR.run.mood); await kr(host, () => { KR.calm = true; KR.run.mood = 0; });
    await Promise.all(all.filter(p => p !== host).map(p => kr(p, () => KR.makeCistern())));
    const N = await kr(host, () => { const N = KR.makeCistern(); KR.rigSet({ hull: 1, breaches: [], done: 1, drop: 0, plug: 0, thr: 0 }); return N; });
    await Promise.all(all.map(p => kr(p, () => { KR.home(); KR.suit = 1; KR.tank = 1; })));
    ok('The Sump ends in a drowned cistern: a deep pool either side of the Rig on every machine, its water under the door sills', N.pools.length === 2 && await everyone(p => waitFor(p, N => N.pools.every(P => KR.w.mat[Math.floor((P.lvl + 8) / 4) * 800 + Math.floor((P.x0 + P.x1) / 8)] === 12 && KR.w.mat[Math.floor((N.fl * 4 - 6) / 4) * 800 + Math.floor((P.x0 + P.x1) / 8)] === 0), N, 10000)), JSON.stringify(N.pools));
    const fid = await kr(host, () => KR.spawnFerry());
    ok('The Ferryman comes up out of its pool when the Rig lands and wraps itself round the hull: the lever is locked on every machine, and it has a bar', fid > 0 && await waitFor(host, () => { const F = KR.ferry(); return F && F.st === 2 && F.coils.length === 12; }, null, 10000) && await everyone(p => waitFor(p, () => KR.rig.held === 5 && KR.todo()[0] === 'held' && [...KR.ents.values()].filter(E => E.k === 'coil').length === 12, null, 10000)) && await barSays(/THE FERRYMAN.*inside and out/), await fs());
    await kr(host, () => KR.ferrySet({ sT: 999, pT: 999 }));
    await host.bringToFront(); await kr(host, () => { const s = KR.station('throttle'); KR.goto(s.x, s.y); });
    const locked = await waitFor(host, () => /lever is locked: the Ferryman/.test(document.querySelector('.nk-prompt').textContent) && KR.t > KR.menuT, null, 8000); await host.keyboard.press('KeyE'); await pause(host, 900);
    ok('The drop lever is locked while it is wrapped round the hull', locked && await kr(host, () => KR.rig.drop === 0 && KR.rig.held === 5 && !KR.over), await kr(host, () => document.querySelector('.nk-prompt').textContent));
    const h0 = await kr(host, () => KR.rig.hull); await pause(host, 3000);
    ok('While it holds the Rig it squeezes the hull', await kr(host, h => KR.rig.hull < h - 0.006, h0), `${h0.toFixed(3)} then ${await fs()}`);
    // outside: a real jackhammer on a coil beside the door
    const F0 = await kr(host, () => KR.ferry()), side = N.side, edge = await kr(host, sd => sd < 0 ? KR.rig.cx * 4 : (KR.rig.cx + 52) * 4, side), spot = { x: edge + side * 30, y: N.fl * 4 };
    const c = F0.coils.map((q, i) => ({ x: q[0], y: q[1], i, d: Math.hypot(q[0] - spot.x, q[1] - spot.y + 13) })).sort((a, b) => a.d - b.d)[0];
    await caveAt(f1, spot); await kr(f1, s => { KR.goto(s.x, s.y - 2); KR.suit = 1; KR.tank = 1; }, spot); await hostHas(f1);
    const aim = Math.atan2(c.y - (spot.y - 13), c.x - spot.x);
    for (let k = 0; k < 3; k++) { await kr(f1, a => KR.fire('jack', a), aim); await pause(f1, 400); }
    ok('A miner outside hurts it with a tool on its coils', await waitFor(host, () => KR.ferry().took > 0, null, 5000), `coil ${JSON.stringify(c)}, miner at ${JSON.stringify(spot)}: ${await fs()}`);
    const spent = await kr(host, () => { KR.ferryHit(2, 9999, 'kick'); const a = KR.ferry(); KR.ferryHit(3, 9999, 'boom'); const b = KR.ferry(); return { a: a.hp, b: b.hp, took: b.took, max: b.max }; });
    ok('Its coils take only so much: past that, only its head can be hurt, and the bar says so', Math.abs(spent.took - 0.55 * spent.max) < 0.01 && spent.a === spent.b && Math.abs(spent.b - 0.45 * spent.max) < 0.01 && await barSays(/coils are spent/), JSON.stringify(spent));
    // its head snaps at whoever is outside near it
    const rest = await kr(host, () => { const F = KR.ferry(); return { x: F.x, y: F.y }; }), sp2 = { x: rest.x + (rest.x > N.x ? -14 : 14), y: N.fl * 4 };
    await caveAt(f2, sp2); await kr(f2, s => { KR.goto(s.x, s.y - 2); KR.suit = 1; KR.tank = 1; }, sp2); await hostHas(f2); await kr(host, () => KR.ferrySet({ sT: 0.01 }));
    ok('Its head snaps at a miner outside within its reach: a bite', await waitFor(f2, () => KR.suit < 0.9, null, 8000), `miner at ${JSON.stringify(sp2)}, suit ${(await kr(f2, () => KR.suit)).toFixed(2)}: ${await fs()}`);
    await kr(f2, () => { KR.home(); KR.suit = 1; }); await kr(host, () => KR.ferrySet({ sT: 999 }));
    // it knocks, bites through the hull and puts its head in, where a miner inside is
    const wallSide = await kr(host, () => Math.sign(KR.ferry().x - (KR.rig.cx + 26) * 4));
    const inside = await kr(f3, sd => { const s = KR.station('throttle'), R = KR.rig; const x = sd < 0 ? R.cx * 4 + 46 : (R.cx + 52) * 4 - 46; KR.goto(x, s.y); KR.suit = 1; KR.tank = 1; return { x, y: s.y }; }, wallSide); await hostHas(f3);
    await kr(host, () => KR.ferrySet({ pT: 0.01 }));
    const went = await waitFor(host, () => KR.ferry().st === 4, null, 8000);
    ok('It knocks on the hull and bites through it: a breach on every machine, and its head comes in through it', went && await everyone(p => waitFor(p, sd => KR.rig.breaches.length === 1 && KR.rig.breaches[0][1] === sd, wallSide, 10000)) && await barSays(/head is in the Rig/), await fs());
    ok('In the Rig its head bites whoever is near the breach', await waitFor(f3, () => KR.suit < 0.95, null, 6000), `miner at ${JSON.stringify(inside)}, suit ${(await kr(f3, () => KR.suit)).toFixed(2)}: ${await fs()}`);
    await kr(f3, () => { KR.suit = 1; });
    const hd = await kr(host, () => { const F = KR.ferry(); return { x: F.x, y: F.y, hp: F.hp }; }), aim3 = await kr(f3, h => Math.atan2(h.y - (KR.me.y - 13), h.x - KR.me.x), hd);
    for (let k = 0; k < 3; k++) { await kr(f3, a => KR.fire('jack', a), aim3); await pause(f3, 300); }
    const hit3 = await kr(host, () => KR.ferry());
    ok('A miner inside hurts its head, and a head in the Rig takes three times the harm', hit3.vis > 0 && hit3.hp < hd.hp, `head at ${JSON.stringify(hd)}: ${await fs()}`);
    await kr(host, () => { const F = KR.ferry(); KR.ferryHit(-1, F.max * 0.13 / 3 + 0.5, 'kick'); });
    ok('Hurt enough while it is in, it pulls its head back out', await waitFor(host, () => KR.ferry().st === 2, null, 3000), await fs());
    // patched shut round its neck
    await kr(host, () => KR.ferrySet({ pT: 0.01 })); await waitFor(host, () => KR.ferry().st === 4, null, 8000);
    const hp4 = await kr(host, () => KR.ferry().hp); await kr(host, () => KR.rigSet({ breaches: [] }));
    ok('Patch the breach while its head is in it and it gets its neck caught: it hurts, and out it goes', await waitFor(host, h => KR.ferry().st === 2 && KR.ferry().hp < h, hp4, 3000), await fs());
    // dead: it sinks, leaves ore, the lever is free
    const sk0 = await kr(host, () => KR.run.sk.dutch.p);
    await kr(host, id => { KR.ferrySet({ pT: 999 }); KR.ferryHit(-1, 9999, 'pick', id); }, f1id);
    ok('Killed, it sinks back into its pool: the lever is free on every machine, it leaves ore, and every one of the seven gets a skill point', await everyone(p => waitFor(p, () => KR.rig.held === 0 && ![...KR.ents.values()].some(E => E.k === 'ferry' || E.k === 'coil'), null, 10000)) && await kr(host, s => KR.run.sk.dutch.p === s + 1 && KR.run.diary.some(e => /killed the Ferryman/.test(e.x)) && [...KR.ents.values()].some(E => E.k === 'ore'), sk0), await fs());
    // a planet the crew has been kind to: it only wants its fare, out of the hopper, at the lever
    await kr(host, () => { KR.run.mood = 0.4; KR.rigSet({ hull: 1, breaches: [], ore: 2 }); KR.spawnFerry(); });
    const calm = await waitFor(host, () => { const F = KR.ferry(); return F && F.st === 6; }, null, 10000);
    const toll = 8 + 2 * crewN, hc = await kr(host, () => KR.rig.hull); await pause(host, 2000);
    ok('On a planet the crew has been kind to, it comes up and only wants its fare: no squeeze, the list and the bar say what it wants', calm && await kr(host, h => KR.rig.hull === h && KR.rig.held === 6, hc) && await everyone(p => waitFor(p, () => KR.rig.held === 6, null, 10000)) && await barSays(new RegExp(`fare: ${toll} ore`)), await fs());
    await kr(host, () => { const s = KR.station('throttle'); KR.goto(s.x, s.y); }); await pause(host, 400); await host.keyboard.press('KeyE'); await pause(host, 900);
    const broke = await kr(host, () => KR.ferry() && KR.ferry().st === 6 && KR.rig.ore === 2);
    await kr(host, t => KR.rigSet({ ore: t + 3 }), toll); await pause(host, 600); await host.keyboard.press('KeyE');
    ok('The lever pays its fare out of the hopper (and will not with too little in it): it lets go and the planet likes the crew better', broke && await waitFor(host, () => { const F = KR.ferry(); return (!F || F.st === 7) && KR.rig.ore === 3 && KR.run.mood > 0.4; }, null, 5000) && await everyone(p => waitFor(p, () => KR.rig.held === 0, null, 10000)) && await kr(host, () => KR.run.diary.some(e => /paid the Ferryman/.test(e.x))), await fs());
    // put away: no Ferryman, no water by the doors, the hull as it was
    await kr(host, m => { KR.ferryGone(); KR.run.mood = m; KR.rigSet({ hull: 1, breaches: [], ore: 4, drop: 0 }); const F = KR.w.ferry; for (const P of F.pools) for (let y = F.fl; y < F.fl + 40; y++) for (let x = Math.floor(P.x0 / 4); x < Math.ceil(P.x1 / 4); x++) if (KR.w.mat[y * 800 + x] === 12) KR.setCell(x, y, 2); }, mood0);
    await Promise.all(all.map(p => kr(p, () => { KR.w.ferry = null; KR.home(); KR.suit = 1; KR.tank = 1; })));
    await everyone(p => waitFor(p, () => KR.rig.held === 0, null, 10000));
  }

  // ---- the Warden: the Works' guardian, clamped on the hull. The test's descent has no Works, so the hall is made here ----
  {
    const everyone = async f => (await Promise.all(all.map(f))).every(Boolean);
    const hostHas = async p => { if (p === host) return true; const i = await kr(p, () => KIT.net.myId), h = await kr(p, () => [KR.me.x, KR.me.y]); return waitFor(host, ([i, h]) => { const q = (KR.players.get(i) || {}).last; return q && Math.hypot(q.x - h[0], q.y - h[1]) < 16; }, [i, h], 10000); };
    const ws = () => kr(host, () => `${JSON.stringify(KR.ward())} held ${KR.rig.held} mood ${KR.run.mood.toFixed(2)} striders ${[...KR.ents.values()].filter(E => E.k === 'strider').length}`);
    const barSays = (re, ms = 10000) => everyone(p => waitFor(p, src => { const el = document.querySelector('.kr-boss'); return !el.hidden && el.classList.contains('ward') && new RegExp(src).test(el.textContent); }, re.source, ms));
    const stOn = (p, st) => waitFor(p, st => [...KR.ents.values()].some(E => E.k === 'ward' && ((KIT.net.host ? KR.ward().st : E.f & 7) === st)), st, 10000);
    const casts = await Promise.all(all.map(p => kr(p, () => KR.cast[KIT.net.myId]))), pip = all[casts.indexOf('pip')] || null, mates = all.filter((p, i) => p !== host && p !== pad && p !== phone && casts[i] !== 'pip'), [m1, m2, m3] = mates;
    const mood0 = await kr(host, () => KR.run.mood); await kr(host, () => { KR.calm = true; KR.run.mood = 0; if (KR.rig.cy !== KR.rig.stopCy) KR.onPlug(); }); // (the Rig on the floor it stops at, as the Warden's hall is made round it)
    await everyone(p => waitFor(p, () => KR.rig.cy === KR.rig.stopCy, null, 10000));
    await Promise.all(all.filter(p => p !== host).map(p => kr(p, () => KR.makeArmory())));
    const N = await kr(host, () => { const N = KR.makeArmory(); KR.rigSet({ hull: 1, breaches: [], done: 1, drop: 0, plug: 0, thr: 0 }); return N; });
    await Promise.all(all.map(p => kr(p, () => { KR.home(); KR.suit = 1; KR.tank = 1; })));
    ok('The Works ends in the Warden\'s hall: lined in alloy across the Rig\'s path, a bay in each end wall and three plates in its floor, on every machine', N.plates.length === 3 && N.bays.length === 2 && await everyone(p => waitFor(p, N => N.plates.every(q => KR.w.mat[Math.floor((q.y + 2) / 4) * 800 + Math.floor(q.x / 4)] === 22 && KR.w.mat[Math.floor((q.y - 10) / 4) * 800 + Math.floor(q.x / 4)] === 0) && N.bays.every(b => KR.w.mat[Math.floor(b.y / 4) * 800 + Math.floor(b.x / 4)] === 0), N, 10000)), JSON.stringify(N.plates));
    const wid = await kr(host, () => KR.spawnWard());
    ok('The Warden gets up when the Rig lands and clamps the hull: the lever is locked on every machine, and it has a bar', wid > 0 && await waitFor(host, () => { const W = KR.ward(); return W && W.st === 2; }, null, 10000) && await everyone(p => waitFor(p, () => KR.rig.held === 7 && KR.todo()[0] === 'held', null, 10000)) && await barSays(/THE WARDEN.*Armoured/), await ws());
    await kr(host, () => KR.wardSet({ hold: 1, bT: 999 }));
    const W0 = await kr(host, () => KR.ward()), d0 = N.side < 0 ? 1 : -1;
    const armour = await kr(host, () => { const a = KR.ward().hp; KR.wardHit(1, 'pick', null); return a - KR.ward().hp; });
    // a real jackhammer, kept on it, puts it on its knees
    const spot = { x: W0.x + d0 * 34, y: N.y };
    await caveAt(m1, spot); await kr(m1, s => { KR.goto(s.x, s.y - 2); KR.suit = 1; KR.tank = 1; }, spot); await hostHas(m1);
    const aim = await kr(m1, W => Math.atan2(W.y - (KR.me.y - 13), W.x - KR.me.x), W0);
    for (let k = 0; k < 16 && (await kr(host, () => KR.ward().st)) !== 3; k++) { await kr(m1, a => { KR.suit = 1; KR.fire('jack', a); }, aim); await pause(m1, 250); }
    ok('A jackhammer kept on it puts it on its knees with its core open, on every machine, and the bar says so', await waitFor(host, () => KR.ward().st === 3, null, 3000) && await everyone(p => stOn(p, 3)) && await barSays(/core open/), `miner at ${JSON.stringify(spot)}: ` + await ws());
    await kr(host, () => KR.wardSet({ t: 40 }));
    const open = await kr(host, () => { const a = KR.ward().hp; KR.wardHit(1, 'pick', null); return a - KR.ward().hp; });
    ok('Standing, its armour lets a third of the harm through; on its knees its open core takes more than all of it', Math.abs(armour - 0.3) < 0.01 && Math.abs(open - 1.6) < 0.01, `standing ${armour.toFixed(2)}, kneeling ${open.toFixed(2)}`);
    // the core: only the engineer can rewire it
    const core = { x: W0.x - (W0.fc ? -1 : 1) * 26 + d0 * 4, y: N.y };
    await kr(m1, () => { KR.home(); KR.suit = 1; }); await kr(m2, s => { KR.goto(s.x, s.y - 2); KR.suit = 1; }, core); await hostHas(m2); await m2.bringToFront(); await pause(m2, 300);
    await m2.keyboard.down('KeyE'); const told = await waitFor(m2, () => [...document.querySelectorAll('.nk-feed div')].some(d => /not the engineer|Only Pip knows/.test(d.textContent)), null, 10000); await m2.keyboard.up('KeyE');
    const still = await kr(host, () => KR.ward().st === 3 && KR.rig.held === 7); await kr(m2, () => { KR.home(); KR.suit = 1; });
    const sk0 = await kr(host, () => KR.run.sk.dutch.p);
    let wired = false; if (pip) { await kr(pip, s => { KR.goto(s.x, s.y - 2); KR.suit = 1; }, core); await hostHas(pip); await pip.bringToFront(); await pause(pip, 300); await pip.keyboard.down('KeyE'); wired = await waitFor(host, () => KR.ward().st === 5 && KR.ward().ally === 1, null, 10000); await pip.keyboard.up('KeyE'); await kr(pip, () => { KR.home(); KR.suit = 1; }); }
    ok('On its knees, only the engineer can rewire its core (anyone else is told): rewired, it lets the Rig go on every machine and stands with the crew, and every one of the seven gets a skill point', told && still && wired && await everyone(p => waitFor(p, () => KR.rig.held === 0, null, 10000)) && await kr(host, s => KR.run.sk.dutch.p === s + 1 && KR.run.diary.some(e => /rewired the Warden/.test(e.x)), sk0), `told ${told}, held ${still}, engineer ${!!pip} wired ${wired}: ` + await ws());
    const eat = await kr(host, W => { const id = KR.spawnEnt('eater', W.x + (W.fc ? -1 : 1) * 110, W.y + 20), E = KR.ents.get(id); E.foam = 60; E.foamBy = null; return id; }, W0);
    ok('Rewired, it shoots the creatures that come into its hall', await waitFor(host, e => { const E = KR.ents.get(e); return !E || E.hp < 2.5; }, eat, 12000), await kr(host, e => { const E = KR.ents.get(e); return E ? `eater hp ${E.hp.toFixed(1)} at ${Math.round(E.x)},${Math.round(E.y)}` : 'eater gone'; }, eat) + ' ' + await ws());
    await kr(host, e => { KR.ents.delete(e); KR.wardGone(); }, eat);
    // a fresh one: its beam, its stomp and its bays
    await kr(host, () => KR.spawnWard()); await waitFor(host, () => KR.ward() && KR.ward().st === 2, null, 10000); await kr(host, () => KR.wardSet({ hold: 1, bT: 999 }));
    const W1 = await kr(host, () => KR.ward()), d1 = W1.fc ? -1 : 1, far = { x: W1.x + d1 * 90, y: N.y };
    await caveAt(m3, far); await kr(m3, s => { KR.goto(s.x, s.y - 2); KR.suit = 1; KR.tank = 1; }, far); await hostHas(m3); await pause(m3, 500);
    await kr(host, () => KR.wardSet({ at: 2, aT: 0.3 }));
    ok('Its beam burns a miner standing in its way along the floor', await waitFor(m3, () => KR.suit < 0.9, null, 6000), await kr(m3, () => `suit ${KR.suit.toFixed(2)} at ${Math.round(KR.me.x)},${Math.round(KR.me.y)} h ${KR.me.h}; `) + await ws());
    const near = { x: W1.x + d1 * 40, y: N.y }; await kr(m3, s => { KR.goto(s.x, s.y - 2); KR.suit = 1; }, near); await hostHas(m3); await pause(m3, 400);
    await kr(host, () => KR.wardSet({ at: 4, aT: 0.2 }));
    ok('It stomps, and the floor jumps under a miner close to it', await waitFor(m3, () => KR.suit < 0.95, null, 6000), await kr(m3, () => `suit ${KR.suit.toFixed(2)}; `) + await ws());
    await kr(m3, () => { KR.home(); KR.suit = 1; });
    await kr(host, () => KR.wardSet({ bT: 0.01 }));
    ok('It lets striders out of the bays in its walls', await waitFor(host, () => [...KR.ents.values()].some(E => E.k === 'strider' && E.bay), null, 6000), await ws());
    const sk1 = await kr(host, () => KR.run.sk.dutch.p);
    await kr(host, id => { for (const E of [...KR.ents.values()]) if (E.k === 'strider' || E.k === 'bolt') KR.ents.delete(E.id); KR.wardHit(9999, 'boom', id); }, await kr(m1, () => KIT.net.myId));
    ok('Put down, it is a wreck: the lever is free on every machine, it leaves ore, and every one of the seven gets a skill point', await waitFor(host, () => KR.ward().st === 6, null, 5000) && await everyone(p => waitFor(p, () => KR.rig.held === 0, null, 10000)) && await kr(host, s => KR.run.sk.dutch.p === s + 1 && KR.run.diary.some(e => /put the Warden down/.test(e.x)) && [...KR.ents.values()].some(E => E.k === 'ore'), sk1), await ws());
    // a planet the crew has been kind to: a test, not a fight
    await kr(host, () => { KR.wardGone(); for (const E of [...KR.ents.values()]) if (E.k === 'ore' || E.k === 'shard') KR.ents.delete(E.id); KR.run.mood = 0.4; KR.spawnWard(); });
    ok('On a planet the crew has been kind to, it gets up and only tests them: three plates lit, the lever held, and the bar says what it wants', await waitFor(host, () => { const W = KR.ward(); return W && W.st === 4 && W.want === 3; }, null, 10000) && await everyone(p => waitFor(p, () => KR.rig.held === 8, null, 10000)) && await barSays(/every lit plate/), await ws());
    for (const [p, q] of [[m1, N.plates[0]], [m2, N.plates[1]], [m3, N.plates[2]]]) { await caveAt(p, q); await kr(p, s => { KR.goto(s.x, s.y - 2); KR.suit = 1; }, q); }
    ok('A miner on every lit plate at once passes its test: it stands aside, the lever is free on every machine and the diary says so', await waitFor(host, () => KR.ward().st === 5, null, 15000) && await everyone(p => waitFor(p, () => KR.rig.held === 0, null, 10000)) && await kr(host, () => KR.run.diary.some(e => /Warden's plates/.test(e.x))), await ws() + ' ' + (await Promise.all([m1, m2, m3].map(p => kr(p, () => `${Math.round(KR.me.x)},${Math.round(KR.me.y)}`)))).join(' '));
    // put away
    await kr(host, m => { KR.wardGone(); KR.run.mood = m; KR.rigSet({ hull: 1, breaches: [], drop: 0 }); for (const E of [...KR.ents.values()]) if (E.k === 'strider' || E.k === 'bolt' || E.k === 'eater') KR.ents.delete(E.id); }, mood0);
    await Promise.all(all.map(p => kr(p, () => { KR.w.ward = null; KR.home(); KR.suit = 1; KR.tank = 1; })));
    await everyone(p => waitFor(p, () => KR.rig.held === 0, null, 10000));
  }

  // ---- the team tutorial: POOP's briefing, and the first shift's list that the whole crew works through ----
  {
    const everyone = async f => (await Promise.all(all.map(f))).every(Boolean), shiftOf = p => kr(p, () => document.querySelector('.kr-shift').textContent);
    const heads = await kr(f1, () => { KR.openBrief(true); const h = []; for (let i = 0; i < 6; i++) { h.push(document.querySelector('.kr-brief h3').textContent); if (i < 5) document.querySelector('.kr-brief .kr-next').click(); } return h; });
    ok('POOP\'s briefing reads six pages, from what happened to the first shift, and the pause menu has it', heads.length === 6 && new Set(heads).size === 6 && /WHAT HAPPENED/.test(heads[0]) && /FIRST SHIFT/.test(heads[5]) && await kr(f1, () => KR.briefOpen && !!document.getElementById('kr-briefbtn')), heads.join(' / '));
    ok('The crew can see who is still reading it', await waitFor(f2, () => /Reading the briefing: Miner1/.test(document.querySelector('.kr-shift').textContent), null, 10000), await shiftOf(f2));
    await kr(f1, () => document.querySelector('.kr-brief .kr-next').click());
    ok('Done reading, the briefing closes and nobody is shown as reading it', await kr(f1, () => !KR.briefOpen && document.querySelector('.kr-brief').hidden) && await waitFor(f2, () => !/Reading/.test(document.querySelector('.kr-shift').textContent), null, 10000) && await waitFor(host, () => !KR.reading.length, null, 10000));
    await kr(pad, () => { const b = window.__pad.buttons[0]; b.pressed = true; b.value = 1; }); await waitFor(pad, () => KIT.input.device === 'pad', null, 5000); await kr(pad, () => { const b = window.__pad.buttons[0]; b.pressed = false; b.value = 0; }); // (the controller is what the pad's miner last touched)
    const devs = await Promise.all([phone, pad].map(p => kr(p, () => { KR.openBrief(true); for (let i = 0; i < 3; i++) document.querySelector('.kr-brief .kr-next').click(); const h = document.querySelector('.kr-brief h3').textContent, t = document.querySelector('.kr-brief').textContent; document.querySelector('.kr-brief .kr-skip').click(); return [h, t.includes('left half'), !KR.briefOpen]; })));
    ok('The controls page is for what each miner holds: the phone\'s on a phone, the controller\'s on a controller', /PHONE/.test(devs[0][0]) && devs[0][1] && /CONTROLLER/.test(devs[1][0]) && !devs[1][1] && devs.every(d => d[2]), JSON.stringify(devs));
    ok('The first shift\'s list is in the corner of every machine: none of the eight jobs done, and only the next three shown', await everyone(p => waitFor(p, () => { const e = document.querySelector('.kr-shift'); return !e.hidden && KR.run.tut === 0 && e.querySelectorAll('p:not(.h):not(.r)').length === 3 && /0\/8/.test(e.textContent); }, null, 10000)));
    // a job done by one miner is ticked for the crew: the hub, from a miner's own machine, and the reactor, on the host
    await kr(host, () => { KR.tutOn = true; KR.rigSet({ ore: 6, fuel: 0.5 }); }); await kr(f2, () => { KR.hubTold = false; });
    await f2.bringToFront(); await f2.keyboard.press('Tab'); await pause(f2, 600); await f2.keyboard.press('Tab');
    ok('Opening the hub ticks its job, for the whole crew', await everyone(p => waitFor(p, () => (KR.run.tut >> 6 & 1) === 1, null, 10000)), await kr(host, () => KR.run.tut));
    await at(f1, 'reactor'); await f1.keyboard.press('KeyE');
    ok('Feeding the reactor ticks its job, for the whole crew', await everyone(p => waitFor(p, () => (KR.run.tut >> 3 & 1) === 1 && /2\/8/.test(document.querySelector('.kr-shift').textContent), null, 10000)), await kr(host, () => `${KR.run.tut} fuel ${KR.rig.fuel.toFixed(2)} ore ${KR.rig.ore}`));
    const sk0 = await kr(host, () => Object.values(KR.run.sk).map(v => v.p + 1).join()), ids = await Promise.all([f1, f2, host].map(p => kr(p, () => KIT.net.myId)));
    await kr(host, ids => ['burn', 'tool', 'chute', 'go', 'build', 'skill'].forEach((k, i) => { for (let n = 0; n < 30; n++) KR.tutDo(k, ids[i % 3]); }), ids);
    ok('The whole list done, every one of the seven gets a skill point, on every machine, and the diary says so', await everyone(p => waitFor(p, was => KR.run.tut === 255 && Object.values(KR.run.sk).map(v => v.p).join() === was && KR.run.diary.some(e => /first shift/.test(e.x)), sk0, 10000)), await kr(host, () => `${KR.run.tut} ${Object.values(KR.run.sk).map(v => v.p).join()}`));
    ok('A done list leaves the corner a few seconds later', await everyone(p => waitFor(p, () => document.querySelector('.kr-shift').hidden, null, 20000)));
    await kr(host, () => { KR.tutOn = false; });
  }

  // ---- fights: the dodge roll, and what a blow does beyond the suit (a cracked visor, a nicked air line), and who patches it ----
  {
    const everyone = async f => (await Promise.all(all.map(f))).every(Boolean), F2 = friends[1], f2i = await kr(F2, () => KIT.net.myId);
    const hostHas = async p => { const i = await kr(p, () => KIT.net.myId), h = await kr(p, () => [KR.me.x, KR.me.y]); return waitFor(host, ([i, h]) => { const q = (KR.players.get(i) || {}).last; return q && Math.hypot(q.x - h[0], q.y - h[1]) < 16; }, [i, h], 10000); };
    // a flat room, far from the Rig, that has reached every machine whole
    const room = await kr(host, () => { const s = KR.makeSpot(600), x = s.x + 30, cx = Math.floor(x / 4), cy = Math.floor(s.y / 4); KR.fillDisc(x, s.y - 60, 170, 2); for (let y = cy - 14; y < cy; y++) for (let k = cx - 32; k <= cx + 32; k++) KR.setCell(k, y, 0); return { x, y: cy * 4 - 2 }; });
    const roomAt = p => waitFor(p, s => { for (let y = Math.floor(s.y / 4) - 13; y < Math.floor(s.y / 4); y++) for (const dx of [-28, -14, 0, 14, 28]) if (KR.w.mat[y * 800 + Math.floor(s.x / 4) + dx] !== 0) return false; return true; }, room, 15000);
    const put = async (p, x) => { await roomAt(p); await kr(p, ([x, y]) => { KR.goto(x, y); KR.suit = 1; }, [x, room.y]); await hostHas(p); await waitFor(p, () => KR.me.ground, null, 5000); };
    await put(F2, room.x - 90);
    await kr(host, id => { KR.rollSeen = 0; clearInterval(KR.rollW); KR.rollW = setInterval(() => { const P = KR.players.get(id); if (P && P.s && (P.s.l & 8)) KR.rollSeen = 1; }, 10); }, f2i);
    // (the game is watched step by step: on a slow machine one frame is several steps, and a whole roll fits inside one)
    const stepRoll = `(each) => new Promise(res => { const f = KR.frame, r0 = KR.rolls | 0, t0 = performance.now(), key = t => dispatchEvent(new KeyboardEvent(t, { code: 'ShiftLeft' })); let ph = 0, after = 0;
      const end = v => { KR.frame = f; res(v); }; KR.frame = (dt, d) => { f(dt, d); if (ph === 0) { key('keydown'); ph = 1; } else if (ph === 1) { key('keyup'); ph = 2; }
        const on = (KR.rolls | 0) > r0; if (on) { const v = each(after++); if (v) return end(v); } if (performance.now() - t0 > 10000) end({ timeout: true, rolls: KR.rolls | 0, ph }); }; })`;
    const R = await kr(F2, async sr => { const x0 = KR.me.x; let h = 99; const v = await eval(sr)(k => { if (KR.me.rollT > 0) h = Math.min(h, KR.me.h); return k > 12 && !(KR.me.rollT > 0) ? { ok: 1 } : null; }); return { moved: Math.round(Math.abs(KR.me.x - x0)), h, rolls: KR.rolls | 0, ...v }; }, stepRoll);
    ok('A roll (Shift) tucks the miner down to a crouch and carries them a good way along', R.moved > 60 && R.h === 16, JSON.stringify(R));
    ok('The crew sees the roll', await waitFor(host, () => KR.rollSeen === 1, null, 5000)); await kr(host, () => clearInterval(KR.rollW));
    // a blow mid-roll (a creature's, a spike's, a boulder, a blast) misses; a cloud of spores does not, and nor does the same blow a moment later
    const D = await kr(F2, async sr => { const zz = ms => new Promise(r => setTimeout(r, ms)); for (let k = 0; k < 100 && KR.t < KR.rollCd; k++) await zz(50); KR.suit = 1; const o = {};
      const hit = (a, why) => { KR.suit = 1; KIT.net.emit('hostmsg', { t: 'hurt', a, why }); return +KR.suit.toFixed(2); };
      await eval(sr)(k => { if (k === 0) { o.rolling = KR.me.rollT > 0; o.s1 = hit(0.3, 'glass'); o.s2 = hit(0.1, 'spores'); } if (KR.t > KR.dodgeT + 0.05) { o.s3 = hit(0.3, 'glass'); KR.suit = 1; return 1; } return null; });
      return { ...o, dodges: KR.dodges | 0 }; }, stepRoll);
    ok('A blow mid-roll misses (a cloud of spores does not), and the same blow a moment later lands', D.rolling && D.s1 === 1 && D.s2 < 1 && D.s3 < 0.8 && D.dodges >= 1, JSON.stringify(D));
    // a blow that lands may crack the visor or nick the air line
    const W = await kr(F2, () => { if (KR.t < KR.dodgeT) return { n: 0, w: {}, still: 'rolling' }; KR.woundOn = true; let n = 0; while (n++ < 16 && !KR.wound.crack && !KR.wound.leak) { KR.suit = 1; KIT.net.emit('hostmsg', { t: 'hurt', a: 0.25, why: 'queen' }); } KR.woundOn = false; KR.suit = 1; return { n, w: KR.wound }; });
    ok('A hard blow can crack the visor or nick the air line', !!(W.w.crack || W.w.leak), JSON.stringify(W));
    await kr(F2, () => { KR.addWound('crack'); KR.addWound('leak'); });
    ok('The crew can see a crewmate\'s cracked visor and leaking line', await everyone(p => waitFor(p, id => { if (id === KIT.net.myId) return true; const P = KR.players.get(id); return !!(P && P.s && (P.s.l & 48) === 48); }, f2i, 10000)));
    const T = await kr(F2, async () => { KR.tank = 1; const t0 = KR.t; await new Promise(r => setTimeout(r, 1200)); const el = document.querySelector('.kr-crack'); return { rate: +((1 - KR.tank) / (KR.t - t0) * 80).toFixed(2), line: !!KR.line, glass: !el.hidden, bars: [...document.querySelectorAll('.nk-bar span')].map(e => e.textContent).join('/') }; });
    ok('A cracked visor crazes the glass and says so on the suit bar; a nicked line empties the tank faster off the hose', T.glass && /visor cracked/i.test(T.bars) && /leaking/i.test(T.bars) && (T.line || T.rate > 1.4), JSON.stringify(T) + ' (rate: tanks a minute and twenty, 1 without a leak)');
    // Doc patches both out in the caves, holding use beside the crewmate
    const parts = await Promise.all(all.map(p => kr(p, () => KR.iAm))); let doc = all[parts.indexOf('doc')];
    if (!doc || doc === F2) { await kr(pad, () => KR.pickCrew('doc')); doc = pad; const pid = await kr(pad, () => KIT.net.myId); await everyone(p => waitFor(p, id => KR.cast[id] === 'doc', pid, 10000)); await waitFor(pad, () => KR.iAm === 'doc', null, 10000); }
    await put(F2, room.x - 90); await put(doc, room.x - 76);
    const sees = await waitFor(doc, id => { const P = KR.players.get(id); return !!(P && P.s && (P.s.l & 48) === 48 && Math.abs(P.s.x - KR.me.x) < 26); }, f2i, 10000);
    await doc.bringToFront(); if (doc === pad) await kr(pad, () => { window.__pad.buttons[1].pressed = true; }); else await doc.keyboard.down('KeyE');
    const mended = await waitFor(F2, () => !KR.wound.crack && !KR.wound.leak && [...document.querySelectorAll('.nk-feed div')].some(d => /patched your visor/.test(d.textContent)), null, 12000);
    const docHow = mended ? '' : await kr(doc, id => { const P = KR.players.get(id); return `doc ${KR.iAm} at ${Math.round(KR.me.x)},${Math.round(KR.me.y)}, crewmate ${P && P.s ? `${Math.round(P.s.x)},${Math.round(P.s.y)} flags ${P.s.l}` : '?'}, near ${KR.near ? KR.near.id : 'nothing'}, prompt ${document.querySelector('.nk-prompt').textContent}, hold ${KR.holdT.toFixed(2)}, menu ${Math.max(0, KR.menuT - KR.t).toFixed(1)}`; }, f2i);
    if (doc === pad) await kr(pad, () => { window.__pad.buttons[1].pressed = false; }); else await doc.keyboard.up('KeyE');
    ok('Doc patches a crewmate\'s visor and air line by holding use beside them, and the crewmate hears who did it', sees && mended, docHow || (sees ? '' : 'Doc never saw the wounds'));
    // ghosts: a dead miner flies through rock, can be raised by Doc, can still work the Rig's buttons, and comes home by itself
    const ghostHow = p => kr(p, () => `dead ${(+KR.dead || 0).toFixed(1)} at ${Math.round(KR.me.x)},${Math.round(KR.me.y)}, idle ${(+KR.ghostIdle || 0).toFixed(1)}, near ${KR.near ? KR.near.id : 'nothing'}, banner ${document.querySelector('.kr-dead').hidden ? 'hidden' : document.querySelector('.kr-dead').textContent}`);
    await put(F2, room.x - 90); await kr(F2, () => { KR.tank = 0; KR.suit = 0.02; });
    ok('A miner who dies is a ghost, and the whole crew sees it', await waitFor(F2, () => KR.dead > 0 && /ghost/i.test(document.querySelector('.kr-dead').textContent), null, 8000) && await everyone(p => waitFor(p, id => id === KIT.net.myId || !!(((KR.players.get(id) || {}).s || {}).d), f2i, 10000)), await ghostHow(F2));
    await F2.bringToFront(); const gy = await kr(F2, () => KR.me.y); await F2.keyboard.down('KeyW'); await pause(F2, 900); await F2.keyboard.up('KeyW');
    ok('A ghost flies where it is steered, through the rock, and the host sees it there', await kr(F2, y => KR.dead > 0 && KR.me.y < y - 60, gy) && await waitFor(host, ([id, y]) => { const q = (KR.players.get(id) || {}).last; return !!(q && q.d && q.y < y - 60); }, [f2i, gy], 8000), await ghostHow(F2));
    await kr(F2, ([x, y]) => { KR.me.x = x; KR.me.y = y; KR.ghostIdle = -60; }, [room.x - 90, room.y]); await put(doc, room.x - 76);
    const seesG = await waitFor(doc, id => KR.near && KR.near.id === 'raise' && KR.near.pid === id, f2i, 10000);
    await doc.bringToFront(); if (doc === pad) await kr(pad, () => { window.__pad.buttons[1].pressed = true; }); else await doc.keyboard.down('KeyE');
    const raisedOk = await waitFor(F2, () => !KR.dead && KR.suit > 0.3 && KR.suit < 0.8 && [...document.querySelectorAll('.nk-feed div')].some(d => /raised you/.test(d.textContent)), null, 12000);
    if (doc === pad) await kr(pad, () => { window.__pad.buttons[1].pressed = false; }); else await doc.keyboard.up('KeyE');
    ok('Doc raises a ghost where it is by holding use beside it', seesG && raisedOk && await kr(F2, x => Math.abs(KR.me.x - x) < 30, room.x - 90), `${seesG ? '' : 'Doc never saw the ghost; '}${await ghostHow(F2)}; doc near ${await kr(doc, () => KR.near ? KR.near.id : 'nothing')}`);
    await kr(F2, () => { KR.tank = 0; KR.suit = 0.02; }); await waitFor(F2, () => KR.dead > 0, null, 8000);
    // (the breaker: the throttle may be the drop lever by now)
    await kr(host, () => KR.rigSet({ brk: 1 }));
    const brkAt = await kr(F2, () => { const st = KR.station('breaker'); KR.me.x = st.x; KR.me.y = st.y; KR.ghostIdle = -60; KR.dead = 30; return [st.x, st.y]; });
    const atBrk = await waitFor(F2, () => KR.near && KR.near.id === 'breaker', null, 8000) && await waitFor(host, ([id, s]) => { const q = (KR.players.get(id) || {}).last; return !!(q && q.d && Math.hypot(q.x - s[0], q.y - s[1]) < 8); }, [f2i, brkAt], 8000);
    await F2.bringToFront(); await waitFor(F2, () => KR.t > KR.menuT, null, 5000); await F2.keyboard.press('KeyE');
    ok('A ghost can still work the Rig\'s buttons', atBrk && await waitFor(host, () => KR.rig.brk === 0, null, 8000), `${await ghostHow(F2)}; breaker ${await kr(host, () => KR.rig.brk)}`);
    await kr(host, () => KR.rigSet({ brk: 0 }));
    await kr(F2, ([x, y]) => { KR.me.x = x; KR.me.y = y; KR.ghostIdle = 0; KR.dead = 3.5; }, [room.x - 90, room.y]);
    ok('Left alone, the Rig pulls a ghost home, and a few seconds aboard bring it back to life', await waitFor(F2, () => !KR.dead && Math.abs(KR.me.y - KR.station('throttle').y) < 30, null, 30000), await ghostHow(F2));
    // aboard the Rig, a few seconds patches them too
    await kr(F2, () => { KR.addWound('crack'); KR.home(); });
    ok('A few seconds aboard the Rig patch a cracked visor', await waitFor(F2, () => !KR.wound.crack && document.querySelector('.kr-crack').hidden, null, 12000), await kr(F2, () => JSON.stringify(KR.wound)));
    // on a controller: the left stick pressed in; on a phone: the ROLL button
    await put(pad, room.x - 90); const r0 = await kr(pad, () => KR.rolls | 0);
    await pad.bringToFront(); await kr(pad, () => { window.__pad.buttons[10].pressed = true; }); const padRoll = await waitFor(pad, n => (KR.rolls | 0) > n, r0, 5000); await kr(pad, () => { window.__pad.buttons[10].pressed = false; });
    ok('On a controller, pressing the left stick in rolls', padRoll);
    await put(phone, room.x - 40); const r1 = await kr(phone, () => KR.rolls | 0), rb = await kr(phone, () => { const r = document.querySelector('#nk-touch .tb[data-act="roll"]').getBoundingClientRect(); return [r.x + r.width / 2, r.y + r.height / 2]; });
    await phone.bringToFront(); await waitFor(phone, () => KR.t > KR.menuT, null, 8000); await tp('touchStart', rb[0], rb[1]); await pause(phone, 120); await tp('touchEnd');
    ok('On a phone, the ROLL button rolls', await waitFor(phone, n => (KR.rolls | 0) > n, r1, 5000));
    await Promise.all(all.map(p => kr(p, () => { KR.home(); KR.suit = 1; })));
  }

  // ---- antibodies: the Heart's layer's own creature. They float to a miner, latch on, nip and slow them; a roll throws them off ----
  {
    const F2 = friends[1], f2i = await kr(F2, () => KIT.net.myId);
    const hostHas = async p => { const i = await kr(p, () => KIT.net.myId), h = await kr(p, () => [KR.me.x, KR.me.y]); return waitFor(host, ([i, h]) => { const q = (KR.players.get(i) || {}).last; return q && Math.hypot(q.x - h[0], q.y - h[1]) < 16; }, [i, h], 10000); };
    const room = await kr(host, () => { const s = KR.makeSpot(600), x = s.x + 30, cx = Math.floor(x / 4), cy = Math.floor(s.y / 4); KR.fillDisc(x, s.y - 60, 170, 2); for (let y = cy - 20; y < cy; y++) for (let k = cx - 32; k <= cx + 32; k++) KR.setCell(k, y, 0); return { x, y: cy * 4 - 2 }; });
    await waitFor(F2, s => { for (let y = Math.floor(s.y / 4) - 19; y < Math.floor(s.y / 4); y++) for (const dx of [-28, -14, 0, 14, 28]) if (KR.w.mat[y * 800 + Math.floor(s.x / 4) + dx] !== 0) return false; return true; }, room, 15000);
    await kr(F2, s => { KR.goto(s.x - 40, s.y); KR.suit = 1; }, room); await hostHas(F2);
    const mood0 = await kr(host, () => KR.run.mood); await kr(host, () => { KR.run.mood = 0; });
    const aid = await kr(host, s => KR.spawnEnt('anti', s.x + 20, s.y - 40), room);
    const on = await waitFor(F2, () => KR.latched === 1, null, 15000);
    ok('An antibody floats to a miner and latches on, and everyone sees it hanging there', on && await waitFor(host, ([id, who]) => { const E = KR.ents.get(id); return !!E && E.st === 2 && E.on === who; }, [aid, f2i], 5000) && await waitFor(friends[0], ([id, who]) => { const E = KR.ents.get(id), P = KR.players.get(who); return !!(E && P && P.s && Math.hypot(E.x - P.s.x, E.y - P.s.y + 13) < 20); }, [aid, f2i], 8000), await kr(host, id => { const E = KR.ents.get(id); return E ? `st ${E.st} at ${Math.round(E.x)},${Math.round(E.y)}` : 'gone'; }, aid));
    const nip = await kr(F2, async () => { KR.suit = 1; await new Promise(r => setTimeout(r, 2500)); return +(1 - KR.suit).toFixed(3); });
    ok('Hanging on, it nips the suit and slows the miner', nip > 0.02 && await kr(F2, () => KR.latched === 1), `the suit lost ${nip} in 2.5 s`);
    await kr(F2, async () => { dispatchEvent(new KeyboardEvent('keydown', { code: 'ShiftLeft' })); await new Promise(r => setTimeout(r, 40)); dispatchEvent(new KeyboardEvent('keyup', { code: 'ShiftLeft' })); });
    ok('A roll throws it off', await waitFor(F2, () => KR.latched === 0, null, 5000) && await waitFor(host, id => { const E = KR.ents.get(id); return !E || E.st !== 2; }, aid, 5000));
    // a kind planet's antibodies leave the crew alone
    await kr(host, id => { KR.ents.delete(id); KR.run.mood = 0.6; }, aid); await kr(F2, s => { KR.goto(s.x - 40, s.y); KR.suit = 1; }, room); await hostHas(F2);
    const aid2 = await kr(host, s => KR.spawnEnt('anti', s.x - 10, s.y - 30), room);
    await pause(F2, 4000);
    ok('On a kind planet they drift past and leave the crew alone', await kr(F2, () => (KR.latched | 0) === 0) && await kr(host, id => { const E = KR.ents.get(id); return !!E && E.st === 0; }, aid2));
    await kr(host, ([id, m]) => { KR.ents.delete(id); KR.run.mood = m; }, [aid2, mood0]);
    await kr(F2, () => { KR.home(); KR.suit = 1; });
  }

  // ---- the planet's traits that act: Feverish runs hot, Restless quakes, Hungry's creatures eat ore ----
  {
    const everyone = async f => (await Promise.all(all.map(f))).every(Boolean), F2 = friends[1], f2i = await kr(F2, () => KIT.net.myId);
    const room = await kr(host, () => { const s = KR.makeSpot(500), x = s.x + 30, cx = Math.floor(x / 4), cy = Math.floor(s.y / 4); KR.fillDisc(x, s.y - 60, 170, 2); for (let y = cy - 14; y < cy; y++) for (let k = cx - 32; k <= cx + 32; k++) KR.setCell(k, y, 0); return { x, y: cy * 4 - 2, cx, cy }; });
    await waitFor(F2, s => KR.w.mat[(s.cy - 5) * 800 + s.cx] === 0 && KR.w.mat[(s.cy - 5) * 800 + s.cx + 28] === 0 && KR.w.mat[(s.cy - 16) * 800 + s.cx] === 2, room, 15000);
    await kr(F2, ([x, y]) => { KR.goto(x, y); KR.suit = 1; }, [room.x, room.y]);
    await waitFor(host, ([i, x]) => { const q = (KR.players.get(i) || {}).last; return !!(q && Math.abs(q.x - x) < 16); }, [f2i, room.x], 10000);
    const was = await Promise.all(all.map(p => kr(p, () => [KR.tm.rigHeat, KR.my.heat])));
    await kr(host, () => KR.setTraits(['feverish', 'restless', 'hungry']));
    ok('A planet\'s traits reach the whole crew: on a Feverish one the Rig and the tools run hot', await agree(() => KR.run.traits.join() === 'feverish,restless,hungry', null, 10000) && (await Promise.all(all.map(async (p, k) => { const [r, h] = await kr(p, () => [KR.tm.rigHeat, KR.my.heat]); return Math.abs(r / was[k][0] - 1.3) < 0.01 && Math.abs(h / was[k][1] - 1.25) < 0.01; }))).every(Boolean), JSON.stringify(was));
    const n = await kr(host, () => KR.quake());
    const gravel = p => kr(p, s => { let g = 0; for (let y = s.cy - 40; y <= s.cy; y++) for (let x = s.cx - 45; x <= s.cx + 45; x++) if (KR.w.mat[y * 800 + x] === 11) g++; return g; }, room);
    ok('A Restless planet quakes: everyone feels it, and the roof over a miner out in the caves comes down as gravel', n > 0 && await everyone(p => waitFor(p, () => KR.quaked >= 1, null, 8000)) && await waitFor(F2, s => { let g = 0; for (let y = s.cy - 40; y <= s.cy; y++) for (let x = s.cx - 45; x <= s.cx + 45; x++) if (KR.w.mat[y * 800 + x] === 11) g++; return g > 0; }, room, 8000), `${n} grains loosened, ${await gravel(F2)} of gravel seen by the miner`);
    await kr(F2, () => { KR.home(); KR.suit = 1; });
    const ids = await kr(host, s => [KR.spawnEnt('eater', s.x + 60, s.y - 8), KR.spawnEnt('ore', s.x + 63, s.y - 6)], room);
    ok('On a Hungry planet the creatures eat ore lying about', await waitFor(host, o => !KR.ents.has(o), ids[1], 8000), await kr(host, ([e, o]) => { const E = KR.ents.get(e), O = KR.ents.get(o); return `eater ${E ? Math.round(E.x) + ',' + Math.round(E.y) : 'gone'}, ore ${O ? Math.round(O.x) + ',' + Math.round(O.y) : 'gone'}`; }, ids));
    await kr(host, ([e]) => { KR.ents.delete(e); KR.setTraits([]); }, ids);
    // a Drowned planet's eels: one leaps at a miner on the bank, and dies when its pool is drained away
    const pool = await kr(host, () => KR.makePool(400));
    if (pool) {
      await waitFor(F2, P => KR.w.mat[(P.y1) * 800 + P.x0 + 4] === 12 && KR.w.mat[(P.y0 - 4) * 800 + P.x0] === 0, pool, 15000);
      await kr(F2, P => { KR.goto(P.x, P.y - 2); KR.suit = 1; }, pool); await waitFor(host, ([i, x]) => { const q = (KR.players.get(i) || {}).last; return !!(q && Math.abs(q.x - x) < 16); }, [f2i, pool.x], 10000);
      const eel = await kr(host, P => KR.spawnEnt('eel', P.wx + 40, P.wy + 6), pool);
      const leapt = await waitFor(host, e => { const E = KR.ents.get(e); return !!E && E.st === 2; }, eel, 15000), bitten = await waitFor(F2, () => KR.suit < 0.97, null, 15000);
      ok('A cave eel in a pool leaps at a miner on the bank and bites, and everyone sees it', leapt && bitten && await everyone(p => waitFor(p, e => KR.ents.has(e), eel, 8000)), await kr(F2, () => `suit ${KR.suit.toFixed(2)}`) + await kr(host, e => { const E = KR.ents.get(e); return E ? ` eel st ${E.st} at ${Math.round(E.x)},${Math.round(E.y)}` : ' eel gone'; }, eel));
      await kr(F2, () => { KR.home(); KR.suit = 1; }); await kr(host, ([P, e]) => { const E = KR.ents.get(e); if (E) { E.leapT = 0; E.x = P.wx; E.y = P.wy; E.vx = 0; E.vy = 0; E.st = 0; } KR.drainPool(P); }, [pool, eel]);
      ok('A cave eel left high and dry dies', await waitFor(host, e => !KR.ents.has(e), eel, 20000) && await everyone(p => waitFor(p, e => !KR.ents.has(e), eel, 8000)), await kr(host, e => { const E = KR.ents.get(e); return E ? `st ${E.st} dry ${E.dry.toFixed(1)} at ${Math.round(E.x)},${Math.round(E.y)} wet ${KR.w.mat[Math.floor(E.y / 4) * 800 + Math.floor(E.x / 4)]}` : 'gone'; }, eel));
    } else ok('A cave eel in a pool leaps at a miner on the bank and bites, and everyone sees it', false, 'no room for a pool');
    await agree(() => !KR.run.traits.length && Math.abs(KR.tm.rigHeat - 1) < 0.5, null, 10000);
  }
  // ---- Deeper: a harder descent's nastier traits act, on every machine and on the host ----
  {
    const was = await Promise.all(all.map(p => kr(p, () => [KR.my.air, KR.my.lamp])));
    await kr(host, () => { KR.setTraits(['starving', 'dark', 'savage']); KR.setDeep(2); });
    const thin = (await Promise.all(all.map((p, i) => waitFor(p, w => Math.abs(KR.my.air - w[0] * 0.75) < 0.01 && Math.abs(KR.my.lamp - w[1] * 0.67) < 0.01, was[i], 8000)))).every(Boolean);
    const hp = await kr(host, () => { const id = KR.spawnEnt('eater', KR.me.x, KR.me.y - 400), h = KR.ents.get(id).hp; KR.ents.delete(id); return h; });
    ok('A Deeper descent\'s nastier traits act: a Starving planet\'s thin air leaves every suit a smaller tank, a Dark one\'s lamps reach less, and a Savage one\'s creatures, deeper down, take more killing', thin && Math.abs(hp - 3 * 1.3 * 1.5) < 0.01, `eater hp ${hp}`);
    await kr(host, () => { KR.setTraits([]); KR.setDeep(0); }); await Promise.all(all.map((p, i) => waitFor(p, w => Math.abs(KR.my.air - w[0]) < 0.01, was[i], 8000)));
  }
  // ---- the Kiln: magma hounds run a miner down and leave embers; foam freezes one and a boot shatters it. Lava cooks a suit ----
  {
    const everyone = async f => (await Promise.all(all.map(f))).every(Boolean), F2 = friends[1], f2i = await kr(F2, () => KIT.net.myId);
    const hostHas = async p => { const i = await kr(p, () => KIT.net.myId), h = await kr(p, () => [KR.me.x, KR.me.y]); return waitFor(host, ([i, h]) => { const q = (KR.players.get(i) || {}).last; return q && Math.hypot(q.x - h[0], q.y - h[1]) < 16; }, [i, h], 10000); };
    const room = await kr(host, () => { const s = KR.makeSpot(600), x = s.x + 30, cx = Math.floor(x / 4), cy = Math.floor(s.y / 4); KR.fillDisc(x, s.y - 60, 170, 2); for (let y = cy - 20; y < cy; y++) for (let k = cx - 40; k <= cx + 40; k++) KR.setCell(k, y, 0); return { x, y: cy * 4 - 2, cx, cy }; });
    await waitFor(F2, s => { for (let y = s.cy - 19; y < s.cy; y++) for (const dx of [-36, -18, 0, 18, 36]) if (KR.w.mat[y * 800 + s.cx + dx] !== 0) return false; return true; }, room, 15000);
    await kr(F2, s => { KR.goto(s.x - 60, s.y); KR.suit = 1; }, room); await hostHas(F2);
    const hid = await kr(host, s => KR.spawnEnt('hound', s.x + 70, s.y - 8), room);
    const ran = await waitFor(host, h => { const E = KR.ents.get(h); return !!E && E.st === 1; }, hid, 10000), embers = await waitFor(host, () => [...KR.ents.values()].some(E => E.k === 'ember'), null, 10000), bit = await waitFor(F2, () => KR.suit < 0.97, null, 15000);
    ok('A magma hound runs a miner down, leaving embers behind it, and bites; everyone sees it', ran && embers && bit && await everyone(p => waitFor(p, h => KR.ents.has(h), hid, 8000)), await kr(F2, () => `suit ${KR.suit.toFixed(2)}`) + await kr(host, h => { const E = KR.ents.get(h); return (E ? ` hound st ${E.st} at ${Math.round(E.x)},${Math.round(E.y)} v ${Math.round(E.vx)},${Math.round(E.vy)}` : ' hound gone') + `, embers ${[...KR.ents.values()].filter(e => e.k === 'ember').length}`; }, hid));
    // frozen (foam) and kicked: it shatters
    const at = await kr(host, ([h, s]) => { const E = KR.ents.get(h); if (!E) return null; E.x = s.x; E.y = s.y - 7; E.vx = E.vy = 0; E.st = 0; E.foam = 30; E.foamBy = null; return [E.x, E.y]; }, [hid, room]);
    await kr(F2, s => { KR.goto(s.x - 12, s.y); KR.me.face = 1; KR.suit = 1; }, room); await hostHas(F2); await F2.bringToFront(); await pause(F2, 300);
    await kr(F2, async () => { dispatchEvent(new KeyboardEvent('keydown', { code: 'KeyQ' })); await new Promise(r => setTimeout(r, 120)); dispatchEvent(new KeyboardEvent('keyup', { code: 'KeyQ' })); });
    ok('Foam freezes a hound solid, and a boot shatters it', !!at && await waitFor(host, h => !KR.ents.has(h), hid, 8000) && await everyone(p => waitFor(p, h => !KR.ents.has(h), hid, 8000)), await kr(host, h => { const E = KR.ents.get(h); return E ? `hound at ${Math.round(E.x)},${Math.round(E.y)} foam ${(E.foam || 0).toFixed(1)}` : 'gone'; }, hid) + await kr(F2, () => `; miner at ${Math.round(KR.me.x)},${Math.round(KR.me.y)} facing ${KR.me.face}, dead ${KR.dead}`));
    // lava on the floor: a miner standing in it loses most of a suit in two seconds
    await kr(host, s => { for (let y = s.cy - 4; y < s.cy; y++) for (let x = s.cx + 10; x <= s.cx + 30; x++) KR.setCell(x, y, 21); }, room);
    await waitFor(F2, s => KR.w.mat[(s.cy - 2) * 800 + s.cx + 20] === 21, room, 10000);
    await kr(F2, s => { KR.goto(s.x + 80, s.y - 2); KR.suit = 1; }, room);
    const cooked = await waitFor(F2, () => KR.suit < 0.7 || KR.dead > 0, null, 6000), how = await kr(F2, () => `suit ${KR.suit.toFixed(2)}, dead ${KR.dead}, at ${Math.round(KR.me.x)},${Math.round(KR.me.y)}, in ${KR.w.mat[Math.floor((KR.me.y - 3) / 4) * 800 + Math.floor(KR.me.x / 4)]}`);
    await kr(F2, () => { KR.home(); KR.suit = 1; });
    ok('Lava cooks a suit fast', cooked, how);
    await kr(host, s => { for (let y = s.cy - 8; y < s.cy; y++) for (let x = s.cx - 40; x <= s.cx + 40; x++) if (KR.w.mat[y * 800 + x] === 21) KR.setCell(x, y, 0); for (const E of [...KR.ents.values()]) if (E.k === 'ember') KR.ents.delete(E.id); }, room);
  }
  // ---- the gadgets: one won from each guardian, kept by every browser in the crew, a tool like the eight on the rack ----
  {
    const everyone = async f => (await Promise.all(all.map(f))).every(Boolean);
    const hostHas = async p => { const i = await kr(p, () => KIT.net.myId), h = await kr(p, () => [KR.me.x, KR.me.y]); return waitFor(host, ([i, h]) => { const q = (KR.players.get(i) || {}).last; return q && Math.hypot(q.x - h[0], q.y - h[1]) < 16; }, [i, h], 10000); };
    const F2 = all.find(p => p !== host && p !== pad && p !== phone), f2i = await kr(F2, () => KIT.net.myId);
    // locked until won: a click on it in the locker does nothing; the guardian beaten, everyone has it, and then it goes on the belt
    await kr(F2, () => { KR.openLocker(true); KR.openLocker(false); });
    const was = await kr(F2, () => { document.querySelector('.kr-tool[data-id=pod]').click(); return [document.querySelector('.kr-tool[data-id=pod]').classList.contains('locked'), KR.belt.includes('pod'), KR.unl.includes('pod')]; });
    await kr(host, () => KR.winGadget('pod')); // (the Broodmother's: the test descent has no Bloom)
    const got = await everyone(p => waitFor(p, () => KR.unl.includes('pod') && /New gadget: Spore lobber/.test(document.querySelector('.nk-feed').textContent), null, 8000));
    const now = await kr(F2, () => { KR.openLocker(true); KR.openLocker(false); document.querySelector('.kr-tool[data-id=pod]').click(); return [KR.belt.includes('pod'), JSON.parse(localStorage.getItem('kr-unlocks') || '[]').includes('pod')]; });
    ok('A gadget is locked until the crew beats the guardian that holds it; then every browser in the crew keeps it for good, and it goes on the belt like any tool', was[0] && !was[1] && !was[2] && got && now[0] && now[1], `before: locked ${was[0]} on belt ${was[1]}; after: on belt ${now[0]}, kept ${now[1]}`);
    await kr(F2, () => KR.setBelt('jack', 'charge'));
    const room = await kr(host, () => { const s = KR.makeSpot(600), x = s.x + 30, cx = Math.floor(x / 4), cy = Math.floor(s.y / 4); KR.fillDisc(x, s.y - 60, 170, 2); for (let y = cy - 20; y < cy; y++) for (let k = cx - 40; k <= cx + 40; k++) KR.setCell(k, y, 0); return { x, y: cy * 4 - 2, cx, cy }; });
    await waitFor(F2, s => { for (let y = s.cy - 19; y < s.cy; y++) for (const dx of [-36, -18, 0, 18, 36]) if (KR.w.mat[y * 800 + s.cx + dx] !== 0) return false; return true; }, room, 15000);
    const ent = (id, f) => kr(host, ([id, f]) => { const E = KR.ents.get(id); return E ? new Function('E', 'return ' + f)(E) : null; }, [id, f]);
    const mk = (k, x, y, o = {}) => kr(host, ([k, x, y, o]) => { const id = KR.spawnEnt(k, x, y); Object.assign(KR.ents.get(id), o); return id; }, [k, x, y, o]);
    const clear = () => kr(host, () => { for (const E of [...KR.ents.values()]) if (['flare', 'pod', 'spore', 'bolt', 'eater', 'crawler', 'turret', 'shard'].includes(E.k)) KR.ents.delete(E.id); });
    // the flare gun: a flare sticks where it lands and burns, and the crawlers come to look
    await kr(F2, s => { KR.goto(s.x - 70, s.y); KR.suit = 1; }, room); await hostHas(F2);
    const cr = await mk('crawler', room.x + 110, room.y - 7, { st: 0 });
    await kr(F2, () => KR.fire('flare', -0.6));
    const stuck = await waitFor(host, () => [...KR.ents.values()].some(E => E.k === 'flare' && E.stuck), null, 8000), called = await waitFor(host, id => { const E = KR.ents.get(id), F = [...KR.ents.values()].find(q => q.k === 'flare'); return !!E && !!F && E.st !== 0 && Math.hypot(E.hx - F.x, E.hy - F.y) < 20; }, cr, 10000);
    ok('The flare gun\'s flare sticks where it lands and burns, everyone sees it, and a sleeping glass crawler wakes and comes to look at it', stuck && called && await everyone(p => waitFor(p, () => [...KR.ents.values()].some(E => E.k === 'flare'), null, 8000)), JSON.stringify(await kr(host, () => [...KR.ents.values()].filter(E => E.k === 'flare' || E.k === 'crawler').map(E => [E.k, Math.round(E.x), Math.round(E.y), E.st, E.stuck | 0, Math.round(E.hx || 0)]))));
    await clear();
    // the tuning fork: crystal in front of it shatters, and a glass crawler there loses its shell
    await kr(F2, s => { KR.goto(s.x - 40, s.y); }, room); await hostHas(F2);
    await kr(host, s => { for (let y = s.cy - 9; y < s.cy - 3; y++) for (let x = s.cx - 2; x <= s.cx + 1; x++) KR.setCell(x, y, 6); }, room);
    const c2 = await mk('crawler', room.x + 14, room.y - 7, { st: 0 });
    await waitFor(F2, s => KR.w.mat[(s.cy - 6) * 800 + s.cx] === 6, room, 8000); await kr(F2, () => KR.fire('fork', 0));
    const rang = await waitFor(host, s => { let n = 0; for (let y = s.cy - 9; y < s.cy - 3; y++) for (let x = s.cx - 2; x <= s.cx + 1; x++) if (KR.w.mat[y * 800 + x] === 6) n++; return n === 0; }, room, 6000), bare = await waitFor(host, id => { const E = KR.ents.get(id); return !E || !(E.shell > 0); }, c2, 6000);
    ok('The tuning fork\'s note shatters the crystal in front of it and cracks a glass crawler\'s shell', rang && bare, await ent(c2, '`shell ${E.shell} st ${E.st} at ${Math.round(E.x)}`') || 'crawler gone');
    await clear();
    // the cryo gun: a creature in the spray freezes where it is, and everyone sees it in the ice
    const e1 = await mk('crawler', room.x - 6, room.y - 7, { st: 0 }); // (a glass crawler: a rock-eater burrows down into the floor, out of any spray)
    const shots = []; for (let k = 0; k < 14 && !(await ent(e1, 'E.ice === 1 && E.foam > 0')); k++) { const a = await kr(host, ([e, id]) => { const E = KR.ents.get(e), q = (KR.players.get(id) || {}).last; return E && q ? Math.atan2(E.y - (q.y - 13), E.x - q.x) : 0; }, [e1, f2i]); await kr(F2, a => KR.fire('cryo', a), a); await pause(F2, 150); shots.push(await kr(host, ([e, id]) => { const E = KR.ents.get(e), q = (KR.players.get(id) || {}).last; return `${E ? Math.round(E.x) + ',' + Math.round(E.y) + ' f' + (E.frost || 0).toFixed(1) : '-'}/${q ? Math.round(q.x) + ',' + Math.round(q.y) : '?'}`; }, [e1, f2i])); } // (aimed at the creature as a player would. Only a shot that finds it counts: spray till it is frozen)
    const froze = await waitFor(host, id => { const E = KR.ents.get(id); return !!E && E.ice === 1 && E.foam > 0; }, e1, 6000);
    ok('The cryo gun freezes a creature where it stands, and everyone sees it in the ice', froze && await everyone(p => waitFor(p, id => { const E = KR.ents.get(id); return !!E && !!((KIT.net.host ? (E.ice && E.foam > 0 ? 128 : 0) : E.f) & 128); }, e1, 8000)), (await ent(e1, '`frost ${(E.frost || 0).toFixed(2)} ice ${E.ice | 0} foam ${(E.foam || 0).toFixed(1)} at ${Math.round(E.x)}`') || 'eater gone') + ` room ${room.x}; shots (creature/miner on the host) ${shots.join(' ')}`);
    await clear();
    // the spore lobber: a pod bursts into a cloud, and a creature in it reels and sickens
    const e2 = await mk('eater', room.x + 30, room.y - 8, { foam: 0 }), hp0 = await ent(e2, 'E.hp');
    await kr(F2, () => KR.fire('pod', 0.15)); // (thrown flat, it comes down on the creature; thrown up it sails over)
    const reeled = await waitFor(host, ([id, h]) => { const E = KR.ents.get(id); return !E || (E.st === 2 && E.hp < h - 0.05); }, [e2, hp0], 10000);
    ok('The spore lobber\'s pod bursts into a cloud of the crew\'s own, and a creature in it reels and sickens', reeled && await kr(host, () => [...KR.ents.values()].some(E => E.k === 'spore' && E.by != null)), (await ent(e2, '`st ${E.st} hp ${E.hp.toFixed(2)} at ${Math.round(E.x)},${Math.round(E.y)}`') || 'eater gone') + '; ' + JSON.stringify(await kr(host, () => [...KR.ents.values()].filter(E => E.k === 'spore' || E.k === 'pod').map(E => [E.k, Math.round(E.x), Math.round(E.y), E.by != null]))) + ` miner ${await kr(F2, () => Math.round(KR.me.x) + ',' + Math.round(KR.me.y))}`);
    await clear(); await kr(F2, () => { KR.home(); KR.blind = 0; KR.suit = 1; });
    // the turret kit: a little turret of the Works' make at the boots shoots the creatures; a second kit folds the first one up
    await kr(F2, s => { KR.goto(s.x - 60, s.y); KR.suit = 1; }, room); await hostHas(F2);
    const e3 = await mk('eater', room.x + 10, room.y - 8, { foam: 60 });
    await kr(F2, () => KR.fire('kit', 0));
    const set = await waitFor(host, i => [...KR.ents.values()].some(E => E.k === 'turret' && E.kit === i && E.ally), f2i, 6000), shotAt = await waitFor(host, id => { const E = KR.ents.get(id); return !E || E.hp < 2.5; }, e3, 15000);
    await kr(F2, () => KR.fire('kit', 0)); await pause(F2, 600);
    const one = await kr(host, i => [...KR.ents.values()].filter(E => E.k === 'turret' && E.kit === i).length, f2i);
    ok('The turret kit sets a little turret down that shoots the creatures and leaves the crew alone; a miner has one out at a time', set && shotAt && one === 1 && await kr(F2, () => KR.suit > 0.99), `turrets ${one}, ` + (await ent(e3, '`eater hp ${E.hp.toFixed(1)}`') || 'eater gone'));
    await clear();
    // the arc prod: touched to a pool, it shocks what swims in it
    const pool = await kr(host, () => KR.makePool(400));
    if (pool) {
      await waitFor(F2, P => KR.w.mat[(P.y1) * 800 + P.x0 + 4] === 12, pool, 15000);
      await kr(F2, P => { KR.goto(P.x + 6, P.y - 2); KR.suit = 1; }, pool); await hostHas(F2);
      const eel = await kr(host, P => KR.spawnEnt('eel', P.wx + 40, P.wy + 6), pool), h0 = await ent(eel, 'E.hp');
      await kr(F2, () => KR.fire('prod', 0.7));
      const zapped = await waitFor(host, ([id, h]) => { const E = KR.ents.get(id); return !E || E.hp < h - 0.2; }, [eel, h0], 6000);
      ok('The arc prod touched to a pool shocks whatever swims in it, a long way off', zapped, (await ent(eel, '`eel hp ${E.hp.toFixed(2)} at ${Math.round(E.x)},${Math.round(E.y)}`') || 'eel gone') + await kr(F2, () => ` miner ${Math.round(KR.me.x)},${Math.round(KR.me.y)}`));
      await kr(host, ([P, e]) => { KR.ents.delete(e); KR.drainPool(P); }, [pool, eel]); await kr(F2, () => { KR.home(); KR.suit = 1; });
    } else ok('The arc prod touched to a pool shocks whatever swims in it, a long way off', false, 'no room for a pool');
  }
  // ---- the Works: the first people's machines. A turret wakes and shoots; stunned, anyone can rewire one; awake, only the engineer ----
  {
    const everyone = async f => (await Promise.all(all.map(f))).every(Boolean);
    const hostHas = async p => { const i = await kr(p, () => KIT.net.myId), h = await kr(p, () => [KR.me.x, KR.me.y]); return waitFor(host, ([i, h]) => { const q = (KR.players.get(i) || {}).last; return q && Math.hypot(q.x - h[0], q.y - h[1]) < 16; }, [i, h], 10000); };
    const casts = await Promise.all(all.map(p => kr(p, () => KR.cast[KIT.net.myId]))), pip = all[casts.indexOf('pip')] || null, F2 = all.find((p, i) => p !== host && p !== pad && p !== phone && casts[i] !== 'pip'); // (the crew as it is now: a miner has left and another joined since the start)
    const room = await kr(host, () => { const s = KR.makeSpot(600), x = s.x + 30, cx = Math.floor(x / 4), cy = Math.floor(s.y / 4); KR.fillDisc(x, s.y - 60, 170, 2); for (let y = cy - 20; y < cy; y++) for (let k = cx - 40; k <= cx + 40; k++) KR.setCell(k, y, 0); return { x, y: cy * 4 - 2, cx, cy }; });
    await waitFor(F2, s => { for (let y = s.cy - 19; y < s.cy; y++) for (const dx of [-36, -18, 0, 18, 36]) if (KR.w.mat[y * 800 + s.cx + dx] !== 0) return false; return true; }, room, 15000);
    const mk = (k, x, y) => kr(host, ([k, x, y]) => { const id = KR.spawnEnt(k, x, y), E = KR.ents.get(id); if (k === 'turret') { E.up = 0; E.vx = E.vy = 0; } return id; }, [k, x, y]);
    const st = (p, id) => kr(p, id => { const E = KR.ents.get(id); return E ? ((KIT.net.host ? E.st : (E.f >> 1) & 7)) : -1; }, id);
    const why = async id => (await kr(host, id => { const E = KR.ents.get(id); return E ? `machine st ${E.st} ally ${E.ally | 0} hp ${E.hp.toFixed(1)} at ${Math.round(E.x)},${Math.round(E.y)}` : 'machine gone'; }, id)) + `, bolts ${await kr(host, () => [...KR.ents.values()].filter(e => e.k === 'bolt').length)}`;
    // a turret on the floor, a miner walking up to it
    await kr(F2, s => { KR.goto(s.x - 110, s.y); KR.suit = 1; }, room); await hostHas(F2);
    const t1 = await mk('turret', room.x + 40, room.y - 7);
    const woke = await waitFor(host, id => { const E = KR.ents.get(id); return !!E && E.st === 1; }, t1, 10000), shot = await waitFor(F2, () => KR.suit < 0.97, null, 15000);
    ok('One of the first people\'s turrets wakes when a miner comes near and shoots them, and everyone sees it awake', woke && shot && await everyone(p => waitFor(p, id => { const E = KR.ents.get(id); return !!E && (KIT.net.host ? E.st : (E.f >> 1) & 7) === 1; }, t1, 8000)), await kr(F2, () => `suit ${KR.suit.toFixed(2)}, miner at ${Math.round(KR.me.x)},${Math.round(KR.me.y)}; `) + await why(t1));
    // stunned (as a jackhammer leaves it), anyone can rewire it by holding use beside it; then it shoots the creatures instead
    await kr(host, id => { const E = KR.ents.get(id); if (E) { E.st = 2; E.t = 12; } }, t1);
    await kr(F2, s => { KR.goto(s.x + 26, s.y); KR.suit = 1; }, room); await hostHas(F2); await F2.bringToFront(); await pause(F2, 300);
    await F2.keyboard.down('KeyE'); const wired = await waitFor(host, id => { const E = KR.ents.get(id); return !!E && E.ally === 1; }, t1, 10000); await F2.keyboard.up('KeyE');
    ok('Stunned, anyone can rewire one by holding use beside it, and everyone sees it change sides', wired && await everyone(p => waitFor(p, id => { const E = KR.ents.get(id); return !!E && !!((KIT.net.host ? (E.ally ? 32 : 0) : E.f) & 32); }, t1, 8000)), await why(t1) + await kr(F2, () => `; miner at ${Math.round(KR.me.x)},${Math.round(KR.me.y)} prompt ${document.querySelector('.kr-prompt')?.textContent}`));
    await kr(host, id => { const E = KR.ents.get(id); if (E) E.t = 0; }, t1); await kr(F2, s => { KR.goto(s.x - 110, s.y); KR.suit = 1; }, room);
    const eat = await kr(host, s => { const id = KR.spawnEnt('eater', s.x - 30, s.y - 8), E = KR.ents.get(id); E.foam = 60; E.foamBy = null; return id; }, room); // (foamed where it is: a rock-eater left alone burrows off into the rock, out of the turret's sight)
    ok('A rewired turret shoots the creatures, and leaves the crew alone', await waitFor(host, e => { const E = KR.ents.get(e); return !E || E.hp < 2.5; }, eat, 15000) && await kr(F2, () => KR.suit > 0.99), await kr(host, e => { const E = KR.ents.get(e); return E ? `eater hp ${E.hp.toFixed(1)} st ${E.st} at ${Math.round(E.x)},${Math.round(E.y)}` : 'eater gone'; }, eat) + ', ' + await why(t1) + await kr(F2, () => `, suit ${KR.suit.toFixed(2)}`));
    await kr(host, ([a, b]) => { KR.ents.delete(a); KR.ents.delete(b); for (const E of [...KR.ents.values()]) if (E.k === 'bolt') KR.ents.delete(E.id); }, [t1, eat]);
    // a strider wakes, walks up to a miner and kicks them
    await kr(F2, s => { KR.goto(s.x - 60, s.y); KR.suit = 1; }, room); await hostHas(F2);
    const s1 = await mk('strider', room.x + 30, room.y - 7);
    const walked = await waitFor(host, id => { const E = KR.ents.get(id); return !!E && E.st === 1 && Math.abs(E.vx) > 10; }, s1, 10000), kicked = await waitFor(F2, () => KR.suit < 0.95, null, 15000);
    ok('A strider wakes when a miner comes near, walks up to them and kicks', walked && kicked, await kr(F2, () => `suit ${KR.suit.toFixed(2)}; `) + await why(s1));
    // awake, only the engineer can rewire one: anyone else is told to stun it first
    await kr(host, id => KR.ents.delete(id), s1); const t2 = await mk('turret', room.x + 40, room.y - 7);
    await kr(F2, s => { KR.goto(s.x + 32, s.y); KR.suit = 1; }, room); await hostHas(F2); await waitFor(host, id => { const E = KR.ents.get(id); return !!E && E.st === 1; }, t2, 10000);
    await F2.bringToFront(); await pause(F2, 300); await F2.keyboard.down('KeyE');
    const told = await waitFor(F2, () => [...document.querySelectorAll('.nk-feed div')].some(d => /Stun it first|Jackhammer it/.test(d.textContent)), null, 10000); await F2.keyboard.up('KeyE');
    const still = await kr(host, id => !KR.ents.get(id)?.ally, t2); await kr(F2, () => { KR.home(); KR.suit = 1; });
    let byPip = false; if (pip) { await kr(pip, s => { KR.goto(s.x + 32, s.y); KR.suit = 1; }, room); if (pip !== host) await hostHas(pip); await pip.bringToFront(); await pause(pip, 300); await pip.keyboard.down('KeyE'); byPip = await waitFor(host, id => { const E = KR.ents.get(id); return !!E && E.ally === 1; }, t2, 10000); await pip.keyboard.up('KeyE'); await kr(pip, () => { KR.home(); KR.suit = 1; }); }
    ok('Awake, only the engineer can rewire one; anyone else is told to stun it first', told && still && byPip, `told ${told}, held ${still}, pip ${!!pip} rewired ${byPip}; ` + await why(t2));
    await kr(host, id => { KR.ents.delete(id); for (const E of [...KR.ents.values()]) if (E.k === 'bolt' || E.k === 'ore') KR.ents.delete(E.id); }, t2);
  }
  // ---- relics: one strange power each, sealed in a vault on the layer; whoever takes one gives it to the character they play ----
  let relicsHeld = '{}';
  {
    const everyone = async f => (await Promise.all(all.map(f))).every(Boolean), RLm = await import('../src/kr/relics.js');
    const hostHas = async p => { const i = await kr(p, () => KIT.net.myId), h = await kr(p, () => [KR.me.x, KR.me.y]); return waitFor(host, ([i, h]) => { const q = (KR.players.get(i) || {}).last; return q && Math.hypot(q.x - h[0], q.y - h[1]) < 16; }, [i, h], 10000); };
    const take = async (p, x, y) => { await caveAt(p, { x, y }); await kr(p, ([x, y]) => { KR.goto(x, y); KR.suit = 1; }, [x, y]); await hostHas(p); await p.bringToFront(); await pause(p, 300); await p.keyboard.press('KeyE'); };
    // (the vault itself was looked at as the dig started: by now the test's garden, cistern or hall may have been built over it, so its relic is carried to a room of the test's own)
    const room = await kr(host, () => { const s = KR.makeSpot(600), x = s.x + 30, cx = Math.floor(x / 4), cy = Math.floor(s.y / 4); KR.fillDisc(x, s.y - 60, 170, 2); for (let y = cy - 30; y < cy; y++) for (let k = cx - 32; k <= cx + 32; k++) KR.setCell(k, y, 0); return { x, y: cy * 4 - 2 }; });
    const want = await kr(host, () => [...KR.ents.values()].find(E => E.k === 'relic')?.rl), V = want ? { x: room.x - 40, y: room.y - 7, d: -1 } : null; // (like a vault: the relic at x, y, and whoever takes it stands 12 px to the d side with their boots 7 px lower)
    if (V) await kr(host, ([r, s]) => { for (const E of [...KR.ents.values()]) if (E.k === 'relic') KR.ents.delete(E.id); KR.spawnRelic(r, s.x, s.y - 4); }, [want, V]);
    ok('The vault\'s relic is there to take, on every machine', !!V && await everyone(p => waitFor(p, v => [...KR.ents.values()].some(E => E.k === 'relic' && Math.abs(E.x - v.x) < 6 && Math.abs(E.y - v.y) < 14), V, 10000)), `${want}; ` + (await Promise.all(all.map(p => kr(p, () => `${KIT.net.myId.slice(-3)} at ${Math.round(KR.me.x)},${Math.round(KR.me.y)}${KR.dead ? ' dead' : ''}: ` + [...KR.ents.values()].filter(E => E.k === 'relic').map(E => `${E.rl || '?'} ${Math.round(E.x)},${Math.round(E.y)}`).join(' '))))).join(' | '));
    const c1 = await kr(f1, () => KR.cast[KIT.net.myId]); if (V) await take(f1, V.x + V.d * 12, V.y + 7);
    ok('Taking it gives its power to the character the miner plays, on every machine, and the crew hears who took what', await everyone(p => waitFor(p, ([c, r]) => KR.run.rl[c] === r && ![...KR.ents.values()].some(E => E.k === 'relic'), [c1, want], 10000)) && await waitFor(f2, r => [...document.querySelectorAll('.nk-feed div')].some(d => d.textContent.includes('took the ' + r)), RLm.RELICS[want].name, 8000), `${await kr(host, () => JSON.stringify(KR.run.rl))}; miner ${await kr(f1, () => `at ${Math.round(KR.me.x)},${Math.round(KR.me.y)} ground ${KR.me.ground} prompt ${document.querySelector('.nk-prompt').textContent} dead ${KR.dead} menu ${Math.max(0, KR.menuT - KR.t).toFixed(1)}`)}; host has them at ${await kr(host, id => { const q = (KR.players.get(id) || {}).last; return q ? `${Math.round(q.x)},${Math.round(q.y)}` : '?'; }, await kr(f1, () => KIT.net.myId))}; relics ${await kr(host, () => [...KR.ents.values()].filter(E => E.k === 'relic').map(E => `${E.rl} ${Math.round(E.x)},${Math.round(E.y)}`).join(' '))}`);
    // a character holds one relic: the one they had is left where the new one lay
    const R1 = want === 'eye' ? 'lung' : 'eye', at1 = V ? { x: V.x + V.d * 12, y: V.y + 7 } : null;
    if (V) { await kr(host, ([r, s]) => KR.spawnRelic(r, s.x, s.y - 14), [R1, at1]); await pause(f1, 600); await take(f1, at1.x, at1.y); }
    ok('A character holds one relic: taking another leaves the old one where the new one lay, for anyone', !!V && await everyone(p => waitFor(p, ([c, r, s]) => KR.run.rl[c] === r && [...KR.ents.values()].some(E => E.k === 'relic' && Math.abs(E.x - s.x) < 14 && Math.abs(E.y - s.y) < 20), [c1, R1, at1], 10000)), await kr(host, () => JSON.stringify(KR.run.rl)) + '; ' + (await Promise.all(all.map(p => kr(p, () => `${KIT.net.myId.slice(-3)}: ` + [...KR.ents.values()].filter(E => E.k === 'relic').map(E => `${E.rl || '?'} ${Math.round(E.x)},${Math.round(E.y)}`).join(' ') || 'none')))).join(' | ') + `; miner ${await kr(f1, () => `at ${Math.round(KR.me.x)},${Math.round(KR.me.y)} dead ${KR.dead} prompt ${document.querySelector('.nk-prompt')?.textContent || '-'}`)}`);
    await kr(host, () => { for (const E of [...KR.ents.values()]) if (E.k === 'relic') KR.ents.delete(E.id); });
    // a relic of numbers: the Deep Pouch, for a second miner, and both machines work it out the same
    const c2 = await kr(f2, () => KR.cast[KIT.net.myId]), f2id2 = await kr(f2, () => KIT.net.myId), pk0 = await kr(f2, () => KR.my.pack);
    // a flat room tall enough to jump twice in, far from the Rig
    const sp = { x: room.x - 96, y: room.y };
    await kr(host, s => KR.spawnRelic('pouch', s.x, s.y - 5), sp); await take(f2, sp.x, sp.y);
    ok('The Deep Pouch makes that character\'s pack six chunks bigger, on their machine and in the host\'s sums', await waitFor(f2, n => KR.my.pack === n + 6, pk0, 10000) && await waitFor(host, ([id, n]) => KR.mods.get(id).pack === n + 6, [f2id2, pk0], 10000), `${pk0} to ${await kr(f2, () => KR.my.pack)}`);
    // the Spring Heel: a jump in mid-air (the second press made on the miner's own machine at the top of the first, as a player would)
    const hall = { x: room.x + 8, y: room.y };
    await waitFor(f2, s => { for (let y = Math.floor(s.y / 4) - 29; y < Math.floor(s.y / 4); y++) for (const dx of [-8, 0, 8]) if (KR.w.mat[y * 800 + Math.floor(s.x / 4) + dx] !== 0) return false; return true; }, hall, 15000); // (the whole room has reached this miner's machine, roof and all)
    await kr(host, s => KR.spawnRelic('heel', s.x, s.y - 8), hall); await take(f2, hall.x, hall.y);
    await waitFor(f2, () => KR.my.jumps === 1 && KR.my.pack < 10, null, 10000); await waitFor(f2, () => KR.me.ground, null, 5000); await pause(f2, 400);
    const J = await kr(f2, async () => {
      const zz = ms => new Promise(r => setTimeout(r, ms)), key = t => dispatchEvent(new KeyboardEvent(t, { code: 'Space' })), y0 = KR.me.y;
      let m = y0, mid = y0, ph = 0; const f = KR.frame; // (each press is made between two of the game's own steps: on a slow machine one frame is several steps, and a let-go and a press again inside one frame are no press at all)
      await new Promise(res => { const t0 = performance.now(), end = () => { key('keyup'); KR.frame = f; res(); }; KR.frame = (dt, d) => { f(dt, d); m = Math.min(m, KR.me.y);
        if (ph === 0) { key('keydown'); ph = 1; } else if (ph === 1 && !KR.me.ground && KR.me.vy > -80) { mid = KR.me.y; key('keyup'); ph = 2; } else if (ph === 2) { key('keydown'); ph = 3; } else if (ph >= 3 && ++ph > 8 && KR.me.ground) end();
        if (performance.now() - t0 > 12000) end(); }; });
      return { rise: Math.round(y0 - m), first: Math.round(y0 - mid), at: [Math.round(KR.me.x), Math.round(KR.me.y)], roof: (() => { let n = 0; while (n < 40 && KR.w.mat[(Math.floor(y0 / 4) - 1 - n) * 800 + Math.floor(KR.me.x / 4)] === 0) n++; return n; })() };
    });
    ok('The Spring Heel jumps again in mid-air', J.rise > J.first + 20 && J.rise > 60, JSON.stringify(J) + ' (one jump rises about 50)');
    // Second Wind: a blow that would kill leaves the miner standing, once a layer
    const sp3 = { x: room.x + 72, y: room.y };
    await kr(host, s => KR.spawnRelic('wind', s.x, s.y - 8), sp3); await take(f2, sp3.x, sp3.y);
    await waitFor(f2, () => KR.my.spare === 1, null, 10000);
    await kr(host, id => KIT.net.sendTo(id, { t: 'hurt', a: 3, why: 'eaten' }), f2id2);
    ok('Second Wind leaves a miner standing after a blow that should have killed them, and the diary says so', await waitFor(f2, () => !KR.dead && KR.suit > 0.3 && KR.windUsed, null, 10000) && await waitFor(host, () => KR.run.diary.some(e => /should have died/.test(e.x)), null, 10000), await kr(f2, () => `suit ${KR.suit.toFixed(2)} dead ${KR.dead}`));
    await kr(host, id => KIT.net.sendTo(id, { t: 'hurt', a: 3, why: 'eaten' }), f2id2);
    ok('Only once a layer: the next one kills', await waitFor(f2, () => !!KR.dead, null, 10000));
    await waitFor(f2, () => !KR.dead, null, 30000);
    relicsHeld = await kr(host, () => JSON.stringify(KR.run.rl));
    await kr(host, () => { for (const E of [...KR.ents.values()]) if (E.k === 'relic') KR.ents.delete(E.id); });
  }

  // ---- the floor of the first layer: the drop lever, a camp night, a save, and the layer under it ----
  ok('A descent is two layers, and the heart is not in the first one', (await Promise.all(all.map(p => kr(p, () => KR.run.layers === 2 && KR.run.layer === 0 && !KR.w.last && !KR.rig.last)))).every(Boolean));
  await kr(host, () => { KR.calm = true; for (const E of [...KR.ents.values()]) if (E.k === 'eater' || E.k === 'mite' || E.k === 'crawler' || E.k === 'queen') KR.ents.delete(E.id); KR.rigSet({ done: 1, thr: 0, ore: 23, hull: 0.8, heat: 0.2, breaches: [] }); });
  ok('On the floor of a layer the list says to pull the drop lever', await waitFor(f1, () => KR.todo()[0] === 'drop', null, 10000));
  const far = await kr(host, () => KR.makeSpot());
  await Promise.all(all.map(p => waitFor(p, () => !KR.dead, null, 30000)));
  await Promise.all(all.filter(p => p !== f1).map(p => kr(p, () => KR.home()))); await caveAt(f1, far); await kr(f1, s => KR.goto(s.x, s.y), far); // everyone aboard but one
  await host.bringToFront(); await kr(host, () => { const s = KR.station('throttle'); KR.goto(s.x, s.y); }); await pause(host, 800);
  await waitFor(host, () => KR.t > KR.menuT, null, 8000); await host.keyboard.press('KeyE');
  ok('Pulling the lever starts a count that everyone sees', (await Promise.all(all.map(p => waitFor(p, () => KR.rig.drop > 0 && !document.querySelector('.kr-drop').hidden && /DROP IN/.test(document.querySelector('.kr-drop').textContent), null, 10000)))).every(Boolean), await kr(host, () => `drop ${KR.rig.drop}, done ${KR.rig.done}, held ${KR.rig.held}, plug ${KR.rig.plug}, dead ${KR.rig.dead}, last ${KR.rig.last}, prompt '${document.querySelector('.nk-prompt').textContent}', near ${JSON.stringify(KR.near)}, at ${Math.round(KR.me.x)},${Math.round(KR.me.y)}, list ${KR.todo().join()}, drop box ${document.querySelector('.kr-drop').hidden ? 'hidden' : document.querySelector('.kr-drop').textContent}`));
  ok('A miner who is outside is told so', await waitFor(f1, () => document.querySelector('.kr-drop').classList.contains('out'), null, 8000) && await kr(f2, () => !document.querySelector('.kr-drop').classList.contains('out')));
  await host.screenshot({ path: 'tests/out/drop.png' });
  await pause(host, 600); await waitFor(host, () => KR.t > KR.menuT, null, 8000); await host.keyboard.press('KeyE');
  ok('Pulling it again calls the drop off', await waitFor(f1, () => KR.rig.drop === 0 && document.querySelector('.kr-drop').hidden, null, 10000) && await kr(host, () => !KR.over));
  await pause(host, 600); await waitFor(host, () => KR.t > KR.menuT, null, 8000); await host.keyboard.press('KeyE'); await waitFor(host, () => KR.rig.drop > 0, null, 8000); await kr(host, () => KR.rigSet({ drop: 1.5 }));
  const atCamp = await Promise.all(all.map(p => waitFor(p, () => KR.camp.open && KR.camp.state.crew.length === 7 && document.querySelector('.kr-camp-talk p'), null, 30000)));
  ok('When the count runs out the whole crew is at the camp night table', atCamp.every(Boolean), atCamp.map(Number).join(''));
  ok('The miner left outside is dead, and POOP brings it up at the table', await waitFor(f1, () => /LEFT BEHIND/.test(document.querySelector('.kr-dead').textContent), null, 10000) && await kr(f2, () => KR.camp.state.lines.some(l => /Miner1/.test(l))) && await waitFor(host, n => KR.tally[n] && KR.tally[n].deaths >= 1, 'Miner1', 8000));
  ok('The descent is saved in the host\'s browser, with what the Rig is carrying', await kr(host, () => { const S = KR.readSave(); return !!S && S.layer === 1 && S.layers === 2 && S.rig.ore === 23 && KR.camp.state.saved; }) && await kr(f2, () => !KR.readSave()));
  // the camp table is painted again on every message that changes it, so a button found and then clicked a moment later may be one that was just replaced: press it inside one step of the page, and say what the page had if it never showed
  const tapCamp = async (p, sel) => { const r = await p.evaluate(async q => { const t0 = performance.now(); while (performance.now() - t0 < 20000) { const b = document.querySelector(q), R = b && b.getBoundingClientRect(); if (b && R.width > 0 && R.height > 0) { b.click(); return 'ok'; } await new Promise(f => setTimeout(f, 100)); } const b = document.querySelector(q), c = document.querySelector('.kr-camp'); return `no ${q}: found ${!!b}, box ${b ? JSON.stringify(b.getBoundingClientRect()) : '-'}, camp ${!!c} ${c ? getComputedStyle(c).display : ''}, cv ${(document.querySelector('.kr-cv') || {}).innerHTML?.length}`; }, sel); if (r !== 'ok') throw new Error(r); };
  await f2.bringToFront(); await tapCamp(f2, '.kr-meals button:nth-child(2)'); await tapCamp(f3, '.kr-meals button:nth-child(2)'); await tapCamp(f1, '.kr-meals button:nth-child(1)');
  ok('Dinner is a vote, and everyone sees how it stands', (await Promise.all(all.map(p => waitFor(p, () => { const v = Object.values(KR.camp.state.votes); return v.length === 3 && v.filter(x => x === 1).length === 2 && document.querySelectorAll('.kr-meals button:nth-child(2) span i').length === 2; }, null, 10000)))).every(Boolean));
  await tapCamp(f2, '.kr-camp .kr-cv-o button:nth-child(2)'); await tapCamp(f3, '.kr-camp .kr-cv-o button:nth-child(2)'); await tapCamp(f1, '.kr-camp .kr-cv-o button:nth-child(1)');
  ok('The table has a crew vote too, and everyone sees the hands', (await Promise.all(all.map(p => waitFor(p, () => { const S = KR.camp.state, v = Object.values(S.cv || {}); return !!S.vote && S.vote.opts.length === 2 && v.length === 3 && v.filter(x => x === 1).length === 2 && document.querySelectorAll('.kr-camp .kr-cv-o button:nth-child(2) span i').length === 2 && document.querySelectorAll('.kr-camp .kr-cv-o button:nth-child(1) span i').length === 1; }, null, 10000)))).every(Boolean), await kr(host, () => KR.camp.state.vote.title));
  {
    const c3 = await charOf(f3), had = await kr(host, c => KR.run.sk[c], c3);
    ok('The camp table says how many skill points are waiting', await waitFor(f3, n => { const b = document.querySelector('.kr-camp .kr-skbtn'); return b.classList.contains('on') && b.textContent.includes(`${n} point`); }, had.p, 8000), `${c3}: ${had.p}`);
    await f3.click('.kr-camp .kr-skbtn', CLICK); await waitFor(f3, () => !document.querySelector('.kr-skills').hidden && !!document.querySelector('.kr-skills .kr-sk.can'), null, 8000);
    const got = await kr(f3, () => document.querySelector('.kr-skills .kr-sk.can').dataset.id); await f3.click(`.kr-skills .kr-sk[data-id="${got}"]`, CLICK);
    ok('A skill learned at the table is in the save on the table, with the two points the night is worth', await agree(([c, id]) => KR.run.sk[c].got.includes(id), [c3, got]) && await waitFor(host, ([c, id, p]) => { const S = KR.readSave(); return !!S && S.sk[c].got.includes(id) && S.sk[c].p === p - 1 + 2; }, [c3, got, had.p], 8000), SK.skillById(got).name);
    await f3.click('.kr-skills .kr-close', CLICK);
    ok('Done goes back to the table', await waitFor(f3, () => document.querySelector('.kr-skills').hidden && KR.camp.open && !document.querySelector('.kr-camp').hidden, null, 8000));
  }
  await f3.click('.kr-toasts button:nth-child(4)', CLICK);
  ok('A miner says something, and the table hears it', (await Promise.all(all.map(p => waitFor(p, () => [...document.querySelectorAll('.kr-camp-talk p')].some(e => /^\w+ \(Miner3\):/.test(e.textContent) && /kick it/.test(e.textContent)), null, 10000)))).every(Boolean));
  for (const p of [f1, f2, phone]) await p.click('.kr-ready', CLICK);
  ok('Ready shows for the crew, and only the host can drill on', await waitFor(late, () => KR.camp.state.ready.length === 3 && /3 of 7 ready/.test(document.querySelector('.kr-camp-who').textContent) && document.querySelector('.kr-go').hidden, null, 10000) && await kr(host, () => !document.querySelector('.kr-go').hidden));
  await host.bringToFront(); await pause(host, 400); await host.screenshot({ path: 'tests/out/camp.png' }); await phone.screenshot({ path: 'tests/out/camp-phone.png' });
  const dinner = await kr(host, () => KR.camp.state.meals[1]);
  const sk0 = await kr(host, () => KR.run.sk);
  const told = await kr(host, () => ({ flags: Object.keys(KR.run.flags).length, vote: KR.camp.state.vote.id, mood: KR.run.mood, rig: { ...KR.carry.rig }, logs: KR.run.logs.slice(), diary: KR.run.diary.length, quoted: KR.camp.state.lines.some(l => /diary|For the record/.test(l)) })), won = (await import('../src/kr/story.js')).voteById(told.vote).opts[1], moodWant = Math.max(-1, Math.min(1, told.mood + (won.mood || 0)));
  // one of the host's own past crews, as if it were on the host's Wall of Crews: it comes back as a wreck in the next layer
  await kr(host, () => KR.setPast({ at: '2026-12-01', planet: 'XQ-7, "the Test": Old', crew: [{ name: 'Old One', who: 'Boom' }, { name: 'Old Two', who: '' }], depth: 300, layer: 3, layers: 8, end: 'The Rig was lost', won: false, best: 'Old Two kicked a boulder into a Queen' }));
  await host.click('.kr-go', CLICK);
  const below = await Promise.all(all.map(p => waitFor(p, () => KR.running && KR.run.layer === 1 && KR.w.last && !KR.camp.open && !KR.over && KR.players.size === 7, null, 40000)));
  ok('Drill on: every miner is in the layer below, the one with the heart in it', below.every(Boolean), below.map(Number).join(''));
  await kr(host, () => { KR.calm = true; KR.simOff = true; }); await pause(host, 1500);
  const sum2 = await kr(host, () => KR.checksum());
  ok('It is the same sealed cave for everyone', (await Promise.all(all.map(p => waitFor(p, h => KR.checksum() === h && KR.w.mat[4 * 800 + 400] === 3, sum2, 20000)))).every(Boolean), sum2);
  ok('The camp night leaves a postcard of the crew round the fire in every crewmate\'s own browser', await agree(() => Array.isArray(KR.cards) && KR.cards.length === 1 && /^data:image\/png;base64,/.test(KR.cards[0].u) && KR.cards[0].u.length < 64000 && KR.cards[0].l === 0, null, 10000), await kr(host, () => (KR.cards || []).map(c => `${c.u.length} chars, layer ${c.l}`).join('; ')));
  {
    const P = await kr(host, () => KR.w.past), at = { x: P ? P.x : 0, y: P ? P.y - 4 : 0 };
    const same = P && (await Promise.all(all.map(p => kr(p, q => !!KR.w.past && KR.w.past.x === q.x && KR.w.past.y === q.y && KR.run.past && KR.run.past.crew[0].name === 'Old One', P)))).every(Boolean);
    if (P) { await kr(f2, q => KR.goto(q.x, q.y), at); await waitFor(host, ([id, q]) => { const p = KR.players.get(id); return !!p && !!p.last && Math.hypot(p.last.x - q.x, p.last.y - q.y) < 12; }, [f2id, at], 10000); await f2.bringToFront(); await pause(f2, 300); await waitFor(f2, () => KR.t > KR.menuT, null, 8000); await f2.keyboard.press('KeyE'); }
    const heard = P && (await Promise.all(all.map(p => waitFor(p, () => KR.pastHeard, null, 10000)))).every(Boolean);
    const said = P && await waitFor(f2, () => /Boom \(Old One\) here/.test(document.querySelector('.kr-log').textContent) && /Old Two: Tell them we were close/.test(document.querySelector('.kr-log').textContent), null, 30000);
    const noted = P && await kr(host, () => KR.run.diary.some(d => /recorder of an old crew: Boom, Old Two/.test(d.x || d)));
    ok('A crew that lost its Rig on the host\'s Wall of Crews lies wrecked in a later layer, the same for everyone, and its recorder speaks in their names', !!(P && same && heard && said && noted), `at ${P && P.x},${P && P.y} same ${same} heard ${heard} said ${said} diary ${noted}: ${await kr(f2, () => document.querySelector('.kr-log').textContent.slice(0, 120))}`);
    if (P) { await waitFor(f2, () => KR.t > KR.menuT, null, 8000); await f2.keyboard.press('KeyE'); await kr(f2, () => KR.home()); }
  }
  await kr(host, () => { KR.simOff = false; });
  ok('It is the planet\'s living layer: flesh and bone, in its own colours', (await Promise.all(all.map(p => kr(p, () => { let f = 0, b = 0; const m = KR.w.mat; for (let i = 0; i < m.length; i += 7) { if (m[i] === 18) f++; else if (m[i] === 19) b++; } return KR.w.biome === 'living' && f > 15000 && b > 800 && KR.view.amb[0] > KR.view.amb[2]; })))).every(Boolean));
  ok('The vote went the way of the most hands, and the layer below knows it', (await Promise.all(all.map(p => waitFor(p, ([v, m, c, e]) => KR.run.mod.vote === v && KR.run.mod.pick === 1 && KR.run.mod.calm === c && KR.run.mod.meaner === e && Math.abs(KR.run.mood - m) < 0.05, [told.vote, moodWant, won.calm || 0, won.meaner || 0], 10000)))).every(Boolean), `${told.vote}: ${won.name}`);
  ok('What the vote cost or bought is in the Rig, and the planet\'s mood moved with it', await kr(host, ([rig, d]) => Object.entries(d).every(([k, v]) => Math.abs(KR.rig[k] - Math.max(0, Math.min(1, (rig[k] || 0) + v))) < 0.04), [told.rig, won.rig || {}]), `mood ${told.mood.toFixed(2)} to ${moodWant.toFixed(2)}${won.rig ? ', rig ' + JSON.stringify(won.rig) : ''}`);
  ok('POOP read from the diary at the table, and the diary rode down too, vote and all', told.quoted && (await Promise.all(all.map(p => kr(p, n => KR.run.diary.length >= Math.min(n + 1, 40) && KR.run.diary.some(e => /camp table/.test(e.x)), told.diary)))).every(Boolean) && await kr(host, n => { const S = KR.readSave(); return S.diary.length === Math.min(n + 1, 40) && /camp table/.test(S.diary[S.diary.length - 1].x); }, told.diary), `${told.diary} lines before (the diary keeps the last 40)`);
  ok('The recordings found and the mood ride down with the Rig, and are in the save', (await Promise.all(all.map(p => kr(p, l => KR.run.logs.length === l.length && l.every(i => KR.run.logs.includes(i)), told.logs)))).every(Boolean) && await kr(host, ([v, m, l]) => { const S = KR.readSave(); return !!S && S.mod.vote === v && S.mod.pick === 1 && Math.abs(S.mood - m) < 0.01 && S.logs.length === l.length && Object.keys(S.flags).length === 1 && Object.keys(KR.run.flags).length === 1; }, [told.vote, moodWant, told.logs]) && told.flags === 1);
  ok('Skills ride down with the Rig, every character two points richer, on every machine and in the save', await agree(was => Object.keys(was).every(c => KR.run.sk[c].p === was[c].p + 2 && KR.run.sk[c].got.join() === was[c].got.join()), sk0) && await kr(host, () => JSON.stringify(KR.readSave().sk) === JSON.stringify(KR.run.sk)) && await kr(phone, () => KR.my.act === 'sonar'), Object.entries(sk0).map(([c, v]) => `${c} ${v.got.length}`).join(', '));
  ok('Tool mastery rides down with the Rig too, on every machine and in the save', await agree(() => KR.run.ms && Object.values(KR.run.ms).filter(v => v.jack >= 400 && v.charge >= 12 && v.foam >= 480).length === 1 && Object.values(KR.run.ms).filter(v => Object.keys(v).length).length === 1, null) && await kr(host, () => JSON.stringify(KR.readSave().ms) === JSON.stringify(KR.run.ms)));
  ok('So do the relics, held by the same characters, on every machine and in the save', relicsHeld !== '{}' && await agree(h => JSON.stringify(KR.run.rl) === h, relicsHeld) && await kr(host, h => JSON.stringify(KR.readSave().rl) === h, relicsHeld), relicsHeld);
  ok('So do the combos the crew has pulled off', await agree(() => Object.keys(KR.run.combos).length === 6 && Object.values(KR.run.combos).every(n => n === 1), null) && await kr(host, () => JSON.stringify(KR.readSave().combos) === JSON.stringify(KR.run.combos)));
  ok('The Rig brought its hopper down with it, and dinner counts', await waitFor(f2, d => KR.rig.ore === 23 && KR.run.buff === d, dinner, 10000) && await kr(host, d => KR.run.buff === d, dinner), dinner);
  await host.screenshot({ path: 'tests/out/layer2.png' });

  // ---- the heart: five kicks and the dig is over ----
  await host.bringToFront();
  await kr(host, () => { const h = KR.w.heart; KR.me.x = (h.x + 0.5) * 16 - 53; KR.me.y = KR.me.peakY = (h.y + 0.5) * 16 + 30; KR.me.vx = KR.me.vy = 0; KR.me.face = 1; });
  ok('A miner can stand beside the heart', await waitFor(host, () => KR.me.ground && !KR.me.buried, null, 10000));
  await host.keyboard.press('KeyQ'); await pause(host, 1500);
  ok('Kicking the heart does nothing until the drill has it pinned', await kr(host, () => KR.team.hits === 0 && !KR.over));
  await kr(host, () => KR.rigSet({ done: 1, thr: 0 }));
  ok('When the Rig is through, the list says to go and kick it', await waitFor(friends[0], () => KR.todo()[0] === 'heart', null, 10000));
  // the heart's final fight (the owner's pick): its defences, the heart, then the kick
  const BONE = (await import('../src/kr/world.js')).M.BONE;
  const boneAt = p => kr(p, B => { const h = KR.w.heart, hx = (h.x + 0.5) * 16, hy = (h.y + 0.5) * 16; let n = 0; for (let y = Math.floor((hy - 45) / 4); y <= (hy + 45) / 4; y++) for (let x = Math.floor((hx - 45) / 4); x <= (hx + 45) / 4; x++) { const d = Math.hypot((x + 0.5) * 4 - hx, (y + 0.5) * 4 - hy); if (d >= 38 && d <= 45 && KR.w.mat[y * 800 + x] === B) n++; } return n; }, BONE);
  ok('Then the heart fights back: nerve knots grow on the chamber\'s walls and hold a sheath of bone round it, on every machine', await agree(() => !!KR.finC && KR.finC.ph === 1 && KR.finC.n >= 3 && [...KR.ents.values()].filter(E => E.k === 'knot').length === KR.finC.n, null, 15000) && await boneAt(friends[0]) > 20, `${await kr(host, () => JSON.stringify(KR.finC))}, ${await boneAt(friends[0])} grains of bone`);
  await waitFor(host, () => KR.kickT === 0, null, 10000); await kr(host, () => { KR.me.face = 1; }); await host.keyboard.press('KeyQ'); await pause(host, 800);
  ok('While the knots hold, a boot does nothing to it', await kr(host, () => KR.team.hits === 0 && KR.fin.ph === 1 && !KR.over));
  await kr(host, () => { KR.fin.waveT = 0; });
  ok('Antibodies pour out of the walls while any knot lives, and come for the crew whatever the planet\'s mood', await waitFor(host, () => [...KR.ents.values()].some(E => E.k === 'anti' && E.mad > 50), null, 10000));
  await kr(host, () => { for (const E of [...KR.ents.values()]) if (E.k === 'anti') KR.ents.delete(E.id); KR.fin.waveT = 999; });
  const kn = await kr(host, () => KR.fin.knots.length), f1i = await kr(friends[0], () => KIT.net.myId);
  await kr(host, id => KR.finHit(0, 999, 'pick', id), f1i);
  ok('A knot burnt out is gone for everyone, and the bar counts what is left', await agree(n => KR.finC && KR.finC.n === n - 1 && [...KR.ents.values()].filter(E => E.k === 'knot').length === n - 1, kn, 10000));
  await kr(host, () => { while (KR.fin.knots.length) KR.finHit(0, 999, 'cut'); KR.fin.waveT = 999; });
  ok('With every knot dead the bone falls away and the heart can be hurt', await agree(() => KR.finC && KR.finC.ph === 2 && KR.finC.hp === KR.finC.max, null, 10000) && await (async () => { for (let k = 0; k < 40; k++) { if (await boneAt(friends[0]) === 0) return true; await pause(friends[0], 250); } return false; })());
  // every third beat it swells and heaves: it hurts, and a roll goes through it (the roll made between the game's own steps, as the swell ends)
  const heave = roll => kr(host, async roll => { const f = KR.frame; KR.suit = 1; KR.rolls = KR.rolls | 0; const h = KR.w.heart; KR.goto((h.x + 0.5) * 16 - 53, (h.y + 0.5) * 16 + 30); let ph = 0, out = null; const key = t => dispatchEvent(new KeyboardEvent(t, { code: 'ShiftLeft' }));
    return new Promise(res => { const t0 = performance.now(); KR.frame = (dt, d) => { f(dt, d); const F = KR.fin;
      if (ph === 0 && F.warnT > 0 && F.warnT < 0.3) { if (roll) key('keydown'); ph = 1; } else if (ph === 1) { if (roll) key('keyup'); ph = 2; }
      if (ph === 2 && !(F.warnT > 0)) { out = { suit: +KR.suit.toFixed(2), dodges: KR.dodges | 0, rolled: KR.rolls }; ph = 3; }
      if (ph === 3 || performance.now() - t0 > 15000) { KR.frame = f; res(out || { timeout: 1, warn: F.warnT, beats: F.beats }); } }; }); }, roll);
  const hv = await heave(false);
  ok('Every third beat the heart swells and heaves a shockwave through the chamber', hv.suit < 0.95, JSON.stringify(hv));
  await pause(host, 400); const hv2 = await heave(true);
  ok('A roll goes through the heave', hv2.suit === 1 && hv2.dodges > hv.dodges, JSON.stringify(hv2));
  const hp0 = await kr(host, () => KR.fin.hp); await kr(host, () => { const h = KR.w.heart; KR.goto((h.x + 0.5) * 16 - 53, (h.y + 0.5) * 16 + 30); KR.me.face = 1; }); await waitFor(host, () => KR.kickT === 0 && KR.me.ground, null, 10000); await host.keyboard.press('KeyQ');
  ok('Now a boot hurts it', await waitFor(host, n => KR.fin.hp < n, hp0, 8000), `${hp0} to ${await kr(host, () => KR.fin.hp)}`);
  // hurt enough, it stops: the crew votes on what the kick is for (the mood decides which two), and kicks it
  await kr(host, () => { KR.run.mood = 0; KR.finHit(-1, 9999, 'pick'); });
  ok('Hurt enough, it stops, and the crew votes on what the kick is for', await agree(() => KR.finC && KR.finC.ph === 3 && !!KR.callC && KR.callC.id === 'fin1' && /What the kick is for/.test(document.querySelector('.kr-call').textContent), null, 10000));
  for (const p of [host, ...friends.slice(0, 3)]) { await p.bringToFront(); await waitFor(p, () => KR.t > KR.menuT, null, 5000); await p.keyboard.press('Digit2'); }
  await host.bringToFront(); await kr(host, () => { const h = KR.w.heart; KR.goto((h.x + 0.5) * 16 - 53, (h.y + 0.5) * 16 + 30); KR.me.face = 1; }); await waitFor(host, () => KR.me.ground, null, 5000);
  for (let k = 0; k < 5; k++) { await waitFor(host, () => KR.kickT === 0, null, 10000); await kr(host, () => { KR.me.face = 1; }); await host.keyboard.press('KeyQ'); await waitFor(host, n => KR.team.hits > n, k, 10000); }
  ok('Five kicks while it is stopped end the dig, the way the crew voted', await waitFor(host, () => KR.team.hits === 5 && KR.over && KR.fin.end === 'wake'), `hits ${await kr(host, () => KR.team.hits)}, ${await kr(host, () => JSON.stringify(KR.finState()))}`);
  await host.screenshot({ path: 'tests/out/heart.png' });
  ok('Everyone hears it: "Kick rocks, bubba."', (await Promise.all(all.map(p => waitFor(p, () => /Kick rocks, bubba/.test((document.querySelector('.kr-say') || {}).textContent || ''), null, 20000)))).every(Boolean));
  const res = await Promise.all(all.map(p => waitFor(p, () => document.querySelectorAll('#nk-results tbody tr').length === 7, null, 30000)));
  ok('Every miner sees the results with all 7', res.every(Boolean), res.map(Number).join(''));
  ok('And the results say what the kick did: it woke the planet', (await Promise.all(all.map(p => kr(p, () => /It woke it/.test(document.getElementById('nk-results').textContent))))).every(Boolean));
  ok('The crew goes up on the Wall of Crews in every crewmate\'s own browser: who, how deep, how it ended, and its best moment', await agree(() => { const e = KR.readWall()[0]; return !!e && e.won && e.end === 'Wake it' && e.crew.length === 7 && e.crew.every(c => c.who) && /last kick/.test(e.best) && e.cards.length === 1; }, null, 10000), await kr(host, () => { const e = KR.readWall()[0]; return JSON.stringify({ ...e, cards: e && e.cards.map(c => c.u.length) }); }));
  await host.screenshot({ path: 'tests/out/results.png' });
  const seed0 = await kr(host, () => KR.w.seed);
  await host.waitForTimeout(900 * SLOW); await host.click('#nk-results [data-v="again"]', CLICK);
  const again = await Promise.all(all.map(p => waitFor(p, s => !document.getElementById('nk-results') && KR.running && KR.w.seed !== s && !KR.over, seed0, 15000)));
  ok('Play again: a new descent for everyone, from the top', again.every(Boolean) && (await Promise.all(all.map(p => kr(p, () => KR.run.layer === 0 && !KR.w.last)))).every(Boolean), again.map(Number).join(''));
  ok('The heart cracked, so the saved descent is gone', await kr(host, () => !KR.readSave()));
  ok('Skills go when the descent does: one point each again, nothing learned, and the phone\'s button for the move is put away', await agree(() => Object.values(KR.run.sk).every(v => v.p === 1 && !v.got.length) && !KR.my.act, null) && await kr(phone, () => !!document.querySelector('#nk-touch .tb[data-act="skill"][hidden]')));
  ok('Tool mastery goes with it', await agree(() => Object.values(KR.run.ms).every(v => !Object.keys(v).length) && KR.cap.charge === 3 && !KR.my.foamStep, null));
  ok('And so do the combos', await agree(() => !Object.keys(KR.run.combos).length, null));

  // ---- losing: the hull gives out ----
  await pause(host, 1500); await kr(host, () => KR.rigSet({ hull: 0 }));
  ok('If the hull gives out the dig is lost: "The Rig is scrap."', (await Promise.all(all.map(p => waitFor(p, () => /The Rig is scrap/.test((document.getElementById('nk-results') || {}).textContent || ''), null, 30000)))).every(Boolean));
  ok('A lost Rig goes up on the wall too, and the wall shows every crew, newest first', await kr(host, () => { const W = KR.readWall(); KR.openWall(true); const rows = [...document.querySelectorAll('.kr-wall-row')], ok = W.length >= 2 && W[0].end === 'The Rig was lost' && !W[0].won && rows.length === W.length && /lost/.test(rows[0].className) && /Wake it/.test(rows[1].textContent) && !!rows[1].querySelector('.kr-wall-cards img') && rows[1].querySelector('.kr-wall-cards img').naturalWidth >= 0; KR.openWall(false); return ok; }), await kr(host, () => JSON.stringify(KR.readWall().slice(0, 2).map(e => e.end))));
  await host.screenshot({ path: 'tests/out/scrap.png' });
} catch (e) { ok('Test run finished without crashing', false, e.message); }

ok('No page threw an error', errors.length === 0, errors.slice(0, 3).join(' | '));
await browser.close(); http.close(); peer.kill();
const failed = results.filter(r => !r.pass).length;
console.log(`\n${results.length - failed} of ${results.length} passed`);
process.exit(failed ? 1 : 0);
