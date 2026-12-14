// ---------- KICK ROCKS headless test: a full crew of 7 on one machine ----------
// Starts a local PeerJS broker and a static server, opens a host and 6 friends in headless Chromium (4 on mouse and
// keyboard, 1 with a fake Xbox controller, 1 phone with touch), turns an 8th away, then checks the dig: everyone has
// the same cave, moves sync, digging, a cave-in, sand and water, the Rig (throttle, going down, a jam, the breaker,
// the reactor, the coolant, the hub), packs and the ore chute, air lines, a rock-eater and frost mites, kicks, the suit
// and the gore, a late
// joiner, the heart and Play again, and losing the Rig.
// Usage: npm test (or node tests/room.mjs after npm run build). Screenshots land in tests/out/.
// Headless Chromium draws with SwiftShader (software): judge speed by draw calls, not fps.
import { createRequire } from 'node:module';
import { spawn } from 'node:child_process';
import { mkdirSync } from 'node:fs';
import { serve } from '../tools/serve.mjs';
const require = createRequire(import.meta.url);
let playwright; try { playwright = require('playwright'); } catch { playwright = await import('playwright'); }
const { chromium, devices } = playwright;

const PORT = 8099, BASE = `http://127.0.0.1:${PORT}/?nosplash=1&nofs=1&peerhost=127.0.0.1&peerport=9000&turn=off&test=1`, CODE = 'ROCKS';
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
const pause = (p, ms) => p.waitForTimeout(ms * SLOW);

try {
  const host = await open('host', `${BASE}&autohost=1&name=Host&code=${CODE}`);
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
  await kr(host, () => { KR.simOff = true; }); await pause(host, 800);
  const sums = await Promise.all(all.map(p => kr(p, () => KR.checksum())));
  ok('Every machine built the same cave from the seed', sums.every(s => s === sums[0]), sums.join(','));
  await kr(host, () => { KR.simOff = false; });
  await host.screenshot({ path: 'tests/out/start-host.png' });
  ok('Everyone starts on the Rig\'s bridge, with the hub strip showing', (await Promise.all(all.map(p => kr(p, () => { const s = KR.station('throttle'); return Math.abs(KR.me.y - s.y) < 3 && Math.abs(KR.me.x - s.x) < 90 && !document.querySelector('.kr-strip').hidden && /DEPTH/.test(document.querySelector('.kr-strip').textContent); })))).every(Boolean));

  // ---- moving: keyboard, controller, touch ----
  const f1 = friends[0], f1id = await kr(f1, () => KIT.net.myId);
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
  await kr(pad, () => { window.__pad.buttons[0].pressed = true; }); const padJump = await waitFor(pad, () => KR.me.vy < 0 || !KR.me.ground, null, 5000);
  await kr(pad, () => { window.__pad.buttons[0].pressed = false; });
  ok('The A button jumps', padJump);
  ok('A phone shows the touch buttons: jump, dig, use, kick, lamp, hub', await kr(phone, () => document.getElementById('nk-touch').classList.contains('on') && [...document.querySelectorAll('#nk-touch .tb')].map(b => b.textContent).join() === 'JUMP,DIG,USE,KICK,LAMP,HUB'));
  const cdp = await phone.context().newCDPSession(phone);
  const t0 = await own(phone);
  const tp = (type, x, y) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: type === 'touchEnd' ? [] : [{ x, y, id: 1 }] });
  await tp('touchStart', 150, 250); for (let i = 1; i <= 6; i++) { await tp('touchMove', 150 + i * 10, 250); await pause(phone, 30); }
  await waitFor(phone, a => Math.abs(KR.me.x - a[0]) > 24, t0, 15000); await tp('touchEnd');
  const t1 = await own(phone);
  ok('The touch stick walks the miner', Math.abs(t1[0] - t0[0]) > 24, `${(t1[0] - t0[0]).toFixed(0)} px`);

  // ---- digging: hold the dig key until the rock in front gives way, for everyone ----
  const spot = await kr(host, () => KR.makeSpot());
  const grain = spot ? Math.floor(spot.ty / 4) * 800 + Math.floor(spot.tx / 4) : -1;
  await waitFor(f1, i => KR.w.mat[i - 5] === 0 && KR.w.mat[i] === 1, grain, 15000);
  await kr(f1, s => KR.goto(s.x, s.y), spot);
  await f1.bringToFront(); await f1.keyboard.down('KeyJ');
  const dugHost = await waitFor(host, i => KR.w.mat[i] === 0, grain, 20000);
  ok('Holding dig bites into the rock in front, on the host', grain > 0 && dugHost, `grain ${grain}`);
  ok('Every other miner sees the hole', (await Promise.all(friends.slice(1).map(p => waitFor(p, i => KR.w.mat[i] === 0, grain, 10000)))).every(Boolean));
  const x0 = await kr(f1, () => KR.me.x); await f1.keyboard.down('KeyD');
  const walkedIn = await waitFor(f1, x => KR.me.x > x + 14, x0, 25000); await f1.keyboard.up('KeyD'); await f1.keyboard.up('KeyJ');
  ok('The bite is tall enough to walk into: digging forward makes a tunnel', walkedIn, `${((await kr(f1, () => KR.me.x)) - x0).toFixed(0)} px in`);
  await f1.mouse.move(700, 250); await f1.mouse.down();
  ok('The mouse reaches the game: a left click swings the pick where the cursor points', await waitFor(f1, () => KR.swing > 0 && Math.abs(KR.aim) < 1, null, 8000), `aim ${(await kr(f1, () => KR.aim)).toFixed(2)}`);
  await f1.mouse.up();
  ok('The host counts the grains dug for that miner', await kr(host, id => KR.stats[id].dug >= 12, f1id), `${await kr(host, id => KR.stats[id].dug, f1id)} grains`);
  await f1.screenshot({ path: 'tests/out/dig.png' });

  // ---- cave-in: rock left hanging in mid-air comes down as rubble ----
  await kr(host, () => { for (let y = 18; y < 32; y++) for (let x = 96; x < 110; x++) KR.setCell(x, y, 2); for (let x = 110; x < 172; x++) { KR.setCell(x, 24, 1); KR.setCell(x, 25, 1); } });
  await pause(host, 300); await kr(host, () => KR.bite(113 * 4 + 2, 100, 0, 30));
  ok('Rock cut loose caves in and falls as rubble', await waitFor(host, () => { const w = KR.w; let lump = 0, gravel = 0; for (let y = 18; y < 32; y++) for (let x = 96; x < 110; x++) if (w.mat[y * 800 + x] === 2) lump++; for (let y = 32; y < 110; y++) for (let x = 84; x < 122; x++) if (w.mat[y * 800 + x] === 11) gravel++; return lump === 0 && gravel > 100; }, null, 15000));
  ok('The rest of the rock stays put', await kr(host, () => KR.w.mat[24 * 800 + 150] === 1));

  // ---- sand and water fall, and everyone ends up with the same grains ----
  const sand = await kr(host, () => { const w = KR.w; for (let y = 160; y < 560; y++) for (let x = 20; x < 780; x++) { const i = y * 800 + x; let free = w.back[i] !== 0 && w.back[i] !== 8; for (let k = 0; k < 6 && free; k++) free = w.mat[i + k * 800] === 0; if (free) { KR.setCell(x, y, 4); KR.setCell(x + 1, y, 12); return i; } } return -1; });
  ok('Sand with nothing under it falls', await waitFor(host, i => KR.w.mat[i] === 0 && [1, 2, 3, 4, 5, 6, 7, 8].some(k => KR.w.mat[i + k * 800] === 4), sand, 8000));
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
  ok('The drill grinds the rock under it and the Rig goes down', await waitFor(host, c => KR.rig.cy >= c + 3, cy0, 120000), `${await kr(host, () => KR.rig.cy)} from ${cy0}`);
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
  await kr(host, a => { KR.spawnEnt('ore', a[0] + 3, a[1] - 14); KR.spawnEnt('shard', a[0] - 3, a[1] - 14); KR.spawnEnt('ice', a[0], a[1] - 20); }, here);
  ok('Ore, ice and crystal a miner touches go in their pack', await waitFor(f3, () => KR.pack.join() === '1,1,1', null, 10000), (await kr(f3, () => KR.pack)).join());
  const hop0 = await kr(host, () => [KR.rig.ore, KR.rig.cool]);
  await at(f3, 'chute'); await f3.keyboard.press('KeyE');
  ok('Emptying the pack down the chute fills the hopper and tops up the coolant', await waitFor(host, a => KR.rig.ore === a[0] + 1 && KR.rig.shards === 1 && KR.rig.cool > a[1], hop0, 10000) && await waitFor(f3, () => KR.pack.join() === '0,0,0', null, 8000));
  ok('Every miner sees the hopper fill', (await Promise.all(all.map(p => waitFor(p, n => KR.rig.ore === n, hop0[0] + 1, 8000)))).every(Boolean));
  ok('The host counts the haul for that miner (1 + 3)', await kr(host, id => KR.stats[id].ore === 4, f3id));

  // ---- air: a line from the airlock door, and the suit's own tank beyond it ----
  await kr(host, () => { const R = KR.rig; for (let x = R.cx - 22; x < R.cx; x++) { for (let y = R.cy + 28; y < R.cy + 38; y++) KR.setCell(x, y, 0); KR.setCell(x, R.cy + 38, 1); KR.setCell(x, R.cy + 39, 1); } });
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

  // ---- creatures: a rock-eater chews through the hull, a pick through the hole kills it, the hole gets patched ----
  const eid = await kr(host, () => { const R = KR.rig, id = KR.spawnEnt('eater', R.cx * 4 - 40, R.cy * 4 + 282); KR.ents.get(id).ty = 282; return id; });
  ok('Every miner sees the rock-eater', (await Promise.all(friends.map(p => waitFor(p, id => KR.ents.has(id) && KR.ents.get(id).k === 'eater', eid, 10000)))).every(Boolean));
  ok('It burrows to the hull and chews a breach in it', await waitFor(host, () => KR.rig.breaches.length === 1 && KR.rig.hull < 1, null, 120000), `hull ${await kr(host, () => KR.rig.hull)}`);
  ok('Everyone\'s to-do list says to patch it', (await Promise.all(all.map(p => waitFor(p, () => KR.todo().some(k => k.startsWith('breach')), null, 10000)))).every(Boolean));
  await kr(f3, () => { const R = KR.rig, b = R.breaches[0]; KR.goto(R.cx * 4 + 22, R.cy * 4 + b[2] + 14); KR.me.face = -1; }); await f3.bringToFront(); await pause(f3, 500);
  await f3.screenshot({ path: 'tests/out/breach.png' });
  await f3.keyboard.down('KeyJ');
  ok('A pick swung through the hole kills it, and the host counts the kill', await waitFor(host, ([id, pid]) => !KR.ents.has(id) && KR.stats[pid].kills === 1, [eid, f3id], 40000));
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

  // ---- draw calls ----
  const draws = await kr(host, () => KR.lastDraws);
  ok('The whole picture is a handful of draw calls', draws > 0 && draws <= 6, `${draws} draw calls`);

  // ---- a miner leaves, a new one joins mid-dig and gets the dug-up cave ----
  const gone = friends[3];
  await gone.context().close();
  ok('When a miner closes the tab, everyone drops them', await waitFor(host, () => KIT.net.players.size === 6 && KR.players.size === 6) && await waitFor(friends[0], () => KR.players.size === 6));
  const late = await open('late', `${join}&name=Latecomer`);
  ok('A latecomer drops straight into the dig', await waitFor(late, () => window.KR && KR.running && KR.players.size === 7));
  await kr(host, () => { KR.simOff = true; }); await pause(host, 1500);
  const hostSum = await kr(host, () => KR.checksum());
  const lateOk = await waitFor(late, h => KR.checksum() === h, hostSum, 20000);
  ok('The latecomer gets every grain dug so far', lateOk && await kr(late, i => KR.w.mat[i] === 0, grain), `${await kr(late, () => KR.checksum())} vs ${hostSum}`);
  await kr(host, () => { KR.simOff = false; });
  all.splice(all.indexOf(gone), 1, late);

  // ---- the heart: five kicks and the dig is over ----
  await host.bringToFront();
  await kr(host, () => { const h = KR.w.heart; KR.me.x = (h.x + 0.5) * 16 - 53; KR.me.y = KR.me.peakY = (h.y + 0.5) * 16 + 30; KR.me.vx = KR.me.vy = 0; KR.me.face = 1; });
  ok('A miner can stand beside the heart', await waitFor(host, () => KR.me.ground && !KR.me.buried, null, 10000));
  await host.keyboard.press('KeyQ'); await pause(host, 1500);
  ok('Kicking the heart does nothing until the drill has it pinned', await kr(host, () => KR.team.hits === 0 && !KR.over));
  await kr(host, () => KR.rigSet({ done: 1, thr: 0 }));
  ok('When the Rig is through, the list says to go and kick it', await waitFor(friends[0], () => KR.todo()[0] === 'heart', null, 10000));
  for (let k = 0; k < 5; k++) { await waitFor(host, () => KR.kickT === 0, null, 10000); await kr(host, () => { KR.me.face = 1; }); await host.keyboard.press('KeyQ'); await waitFor(host, n => KR.team.hits > n, k, 10000); }
  ok('Five kicks to the heart end the dig', await waitFor(host, () => KR.team.hits === 5 && KR.over), `hits ${await kr(host, () => KR.team.hits)}`);
  await host.screenshot({ path: 'tests/out/heart.png' });
  ok('Everyone hears it: "Kick rocks, bubba."', (await Promise.all(all.map(p => waitFor(p, () => /Kick rocks, bubba/.test((document.querySelector('.kr-say') || {}).textContent || ''), null, 20000)))).every(Boolean));
  const res = await Promise.all(all.map(p => waitFor(p, () => document.querySelectorAll('#nk-results tbody tr').length === 7, null, 30000)));
  ok('Every miner sees the results with all 7', res.every(Boolean), res.map(Number).join(''));
  await host.screenshot({ path: 'tests/out/results.png' });
  const seed0 = await kr(host, () => KR.w.seed);
  await host.waitForTimeout(900 * SLOW); await host.click('#nk-results [data-v="again"]', CLICK);
  const again = await Promise.all(all.map(p => waitFor(p, s => !document.getElementById('nk-results') && KR.running && KR.w.seed !== s && !KR.over, seed0, 15000)));
  ok('Play again: a new cave for everyone', again.every(Boolean), again.map(Number).join(''));

  // ---- losing: the hull gives out ----
  await pause(host, 1500); await kr(host, () => KR.rigSet({ hull: 0 }));
  ok('If the hull gives out the dig is lost: "The Rig is scrap."', (await Promise.all(all.map(p => waitFor(p, () => /The Rig is scrap/.test((document.getElementById('nk-results') || {}).textContent || ''), null, 30000)))).every(Boolean));
  await host.screenshot({ path: 'tests/out/scrap.png' });
} catch (e) { ok('Test run finished without crashing', false, e.message); }

ok('No page threw an error', errors.length === 0, errors.slice(0, 3).join(' | '));
await browser.close(); http.close(); peer.kill();
const failed = results.filter(r => !r.pass).length;
console.log(`\n${results.length - failed} of ${results.length} passed`);
process.exit(failed ? 1 : 0);
