// ---------- the planet's first creatures (host rules) ----------
// Rock-eaters burrow through anything toward the Rig and chew holes in its hull. Frost mites sleep in the ice;
// break their ice and they swarm whoever has a lamp on. Glass crawlers sleep by the crystal, blind under a shell nothing
// but a jackhammer cracks; they go for what they hear. Spore walkers amble about the Bloom, waddle up to anyone who
// moves, swell and burst into a cloud nobody can see or breathe in; only fire kills one clean.
// The host runs them; everyone else draws them from snapshots.
import { CELL, WPX, HPX, M, solidPx, matPx, fillDisc, caveIn } from './world.js';
import * as RIG from './rig.js';

export const CRITTER = { eater: { r: 6, hp: 3 }, mite: { r: 3, hp: 1 }, crawler: { r: 6, hp: 2, shell: 5 }, walker: { r: 7, hp: 1 } };
export const CLOUD = { r: 54, life: 16 }; // what a spore walker leaves behind
const keep = m => m === M.METAL || m === M.DOOR || m === M.HEART || m === M.WATER; // what an eater can't get its teeth through
// is it standing on something: the same two corners the fall (stepEnt) lands on, and the middle. Asking only about
// the middle froze anything that came to rest on the edge of a step, with its middle over the drop
const onFloor = (w, E, r) => solidPx(w, E.x, E.y + r + 2) || solidPx(w, E.x - r + 1, E.y + r + 2) || solidPx(w, E.x + r - 1, E.y + r + 2);
// is there rock close enough to grip: under it, on a ring `pad` out from it, or under either corner it can come to
// rest on. Without the corners, a crawler or an eater that landed on one grain of a curved wall had nothing to grip
// and nowhere to fall, and lay there for good
function grip(w, x, y, r, pad) {
  const rad = r + pad; if (solidPx(w, x, y + rad) || solidPx(w, x - r + 1, y + r + 2) || solidPx(w, x + r - 1, y + r + 2)) return true;
  for (let a = 0; a < 7; a++) if (solidPx(w, x + Math.cos(a * 0.9 - 0.2) * rad, y + Math.sin(a * 0.9 - 0.2) * rad)) return true; return false;
}

export function initCritter(E, R) {
  const p = RIG.rigPx(R); E.hp = CRITTER[E.k].hp; E.st = 0; E.t = 0; E.bt = 0; E.f = 0;
  // an eater goes for the wall of the bridge, the reactor or coolant room, or the drill deck, at chest height: where a miner inside can get at the hole
  if (E.k === 'eater') { E.side = E.x < p.x + p.w / 2 ? -1 : 1; E.ty = [10, 28, 37][Math.floor(Math.random() * 3)] * RIG.SQ * CELL - 14; }
  else if (E.k === 'crawler') { E.shell = CRITTER.crawler.shell; E.hx = E.x; E.hy = E.y; E.alert = 0; E.turn = Math.random() < 0.5 ? -1 : 1; E.ha = 0; E.best = 1e9; E.bestT = 0; E.follow = 0; E.lt = 0; }
  else if (E.k === 'walker') { E.t = 0.4 + Math.random(); E.dir = Math.random() < 0.5 ? -1 : 1; }
  else { E.life = 70; E.t = 0.3 + Math.random() * 0.5; }
}

// a place to stand out in the caves: open, on a floor, between r0 and r1 px from (x, y). Host only, so it may roll dice
export function openSpot(w, x, y, r0, r1, room = 8) {
  for (let k = 0; k < 60; k++) {
    const a = Math.random() * 6.283, d = r0 + Math.random() * (r1 - r0); let px = x + Math.cos(a) * d, py = y + Math.sin(a) * d * 0.7;
    if (px < 60 || px > WPX - 60 || py < 60 || py > HPX - 60 || solidPx(w, px, py)) continue;
    let n = 0; while (n < 40 && !solidPx(w, px, py + room)) { py += CELL; n++; } if (n >= 40 || py > HPX - 50) continue;
    if (solidPx(w, px, py - room) || solidPx(w, px - room, py) || solidPx(w, px + room, py) || matPx(w, px, py) === M.WATER) continue;
    return { x: px, y: py };
  }
  return null;
}
// when the next thing turns up, what it is, and where. D: { t }. ctx: { w, R, ents, crew, crit, spawn(k, x, y), say(k) }
// crit is the layer's mix (biome.js): how likely each family is when the director sends something
export function director(D, dt, ctx) {
  const { w, R, ents, crew } = ctx;
  if (R.done || R.dead || R.cy - R.cy0 < 8) return;        // nothing comes until the drill has gone a little way
  D.t -= dt * (RIG.drilling(R) ? 1 : 0.3);                 // it's the noise that brings them
  if (D.t > 0) return;
  D.t = (60 + Math.random() * 45) / (0.75 + 0.1 * crew);
  const mix = ctx.crit || { eater: 1 }, fams = ['eater', 'walker', 'crawler'].filter(k => mix[k]); let roll = Math.random() * fams.reduce((a, k) => a + mix[k], 0), fam = fams[0];
  for (const k of fams) { roll -= mix[k]; if (roll <= 0) { fam = k; break; } }
  const alive = k => { let n = 0; for (const E of ents.values()) if (E.k === k) n++; return n; };
  const p = RIG.rigPx(R);
  if (fam === 'walker') { // a few of them come out of the growth, off to one side
    if (alive('walker') >= 8 + crew) return;
    for (let n = 0, want = 2 + (crew >= 4 ? 1 : 0); n < want; n++) { const q = openSpot(w, p.x + p.w / 2, p.y + p.h * 0.6, 190, 420); if (q) ctx.spawn('walker', q.x, q.y - 2); }
    ctx.say('walker'); return;
  }
  if (fam === 'crawler') { // one that was asleep out there has heard the drill
    if (alive('crawler') >= 5 + Math.floor(crew / 2)) return;
    const q = openSpot(w, p.x + p.w / 2, p.y + p.h * 0.6, 260, 480); if (!q) return;
    const E = ctx.spawn('crawler', q.x, q.y + 1); E.hx = p.x + p.w / 2; E.hy = p.y + p.h * 0.7; E.alert = 14; E.st = 3; E.t = 0.6;
    return;
  }
  if (alive('eater') >= 1 + (crew >= 3 ? 1 : 0) + (crew >= 6 ? 1 : 0)) return;
  // out in the rock to one side, level with the lower rooms
  const far = 210 + Math.random() * 90; let side = Math.random() < 0.5 ? -1 : 1;
  if ((side < 0 ? p.x - far : p.x + p.w + far) < 60 || (side < 0 ? p.x - far : p.x + p.w + far) > WPX - 60) side = -side;
  ctx.spawn('eater', side < 0 ? p.x - far : p.x + p.w + far, Math.min(HPX - 80, p.y + 100 + Math.random() * 190));
  ctx.say('eater');
}

// one frame of one creature. ctx: { w, R, bodies: [[id, x, y, lamp, threat (skills: 3 draws them, 0.35 sends them to someone else)]], fall(E, dt), hurt(id, a, why), chew(E), remove(E) }
export function stepCritter(E, dt, ctx) {
  E.t -= dt; E.bt -= dt;
  if (E.k === 'eater') stepEater(E, dt, ctx); else if (E.k === 'crawler') stepCrawler(E, dt, ctx); else if (E.k === 'walker') stepWalker(E, dt, ctx); else stepMite(E, dt, ctx);
}

function stepEater(E, dt, ctx) {
  const { w, R } = ctx, p = RIG.rigPx(R), r = CRITTER.eater.r;
  // anyone who touches it gets bitten
  if (E.bt <= 0) for (const [id, bx, by] of ctx.bodies) if (id != null && Math.abs(bx - E.x) < 13 && Math.abs(by - 13 - E.y) < 18) { E.bt = 0.9; ctx.hurt(id, 0.18, 'eaten'); break; }
  if (E.st === 2) { ctx.fall(E, dt); if (E.t <= 0) E.st = 0; return; } // knocked loose and tumbling
  const tx = E.side < 0 ? p.x - r - 1 : p.x + p.w + r + 1, ty = p.y + E.ty, dx = tx - E.x, dy = ty - E.y, d = Math.hypot(dx, dy);
  E.f = dx < -1 ? 1 : dx > 1 ? 0 : E.side < 0 ? 0 : 1;
  if (E.st === 1) { // on the hull, chewing; the hull keeps sinking, so it keeps shuffling down after it
    if (d > 14) { E.st = 0; return; }
    E.x += dx * Math.min(1, dt * 6); E.y += dy * Math.min(1, dt * 6); fillDisc(w, E.x, E.y, r + 1, M.AIR, keep);
    if (E.t <= 0) { E.t = 7; ctx.chew(E); }
    return;
  }
  // burrowing: straight at the hull through whatever is in the way. With nothing to grip it drops
  if (!grip(w, E.x, E.y, r, 4)) { ctx.fall(E, dt); return; }
  E.vx = E.vy = 0;
  const sp = 17 * dt, sx = Math.sign(dx) || 1;
  // straight for it if there's rock to hold on the way; else along the floor; else down the wall
  for (const [ux, uy] of [d > 1 ? [dx / d, dy / d] : [0, 0], [sx, 0], [sx * 0.7, 0.7], [0, 1]]) {
    const nx = E.x + ux * Math.min(d, sp), ny = E.y + uy * Math.min(d, sp);
    if (grip(w, nx, ny, r, 4)) { E.x = nx; E.y = ny; break; }
  }
  fillDisc(w, E.x, E.y, r + 1, M.AIR, keep);
  if ((E.cave = (E.cave || 0) + dt) > 0.7) { E.cave = 0; const cx = Math.floor(E.x / CELL), cy = Math.floor(E.y / CELL); caveIn(w, cx - 3, cy - 3, cx + 3, cy + 3, null); }
  if (d < 3) { E.st = 1; E.t = 4; }
}

function stepMite(E, dt, ctx) {
  const { w } = ctx; ctx.fall(E, dt); E.life -= dt;
  // the nearest lamp that's on
  let best = null, bd = 300, bs = 1e9; for (const b of ctx.bodies) { if (!b[3]) continue; const d = Math.hypot(b[1] - E.x, b[2] - 14 - E.y), sc = d / (b[4] || 1); if (d < 300 && sc < bs) { bs = sc; bd = d; best = b; } }
  if (best && bd < 14 && E.bt <= 0) { E.bt = 1; if (best[0] != null) ctx.hurt(best[0], 0.025, 'mites'); } // (a lamp the crew built has no id: they swarm it and bite nothing)
  if (E.vy === 0 && E.t <= 0 && onFloor(w, E, CRITTER.mite.r)) {
    if (best) { const dir = Math.sign(best[1] - E.x) || 1, up = best[2] - 14 < E.y - 16; E.vx = dir * (70 + Math.random() * 70); E.vy = -(up ? 235 : 150) - Math.random() * 40; E.t = 0.3 + Math.random() * 0.4; E.f = dir < 0 ? 1 : 0; E.life = Math.max(E.life, 20); }
    else { E.vx = (Math.random() - 0.5) * 80; E.vy = -90; E.t = 1.5 + Math.random() * 2.5; E.f = E.vx < 0 ? 1 : 0; }
  }
  if (E.life <= 0) ctx.remove(E); // nothing to chase: back into the cracks
}

// ---------- spore walkers ----------
// st: 0 ambling, 1 swelling. It hops along the cave floor toward the nearest miner it can feel moving; close enough,
// it plants its feet, swells for a breath and goes off (ctx.burst). Anything that kills it sets it off too, except fire.
function stepWalker(E, dt, ctx) {
  const { w } = ctx, r = CRITTER.walker.r; ctx.fall(E, dt);
  if (E.st === 1) { E.vx = 0; if (E.t <= 0) ctx.burst(E, null); return; }
  let best = null, bd = 230, bs = 1e9; for (const b of ctx.bodies) { if (b[0] == null) continue; const d = Math.hypot(b[1] - E.x, b[2] - 14 - E.y), sc = d / (b[4] || 1); if (d < 230 && sc < bs) { bs = sc; bd = d; best = b; } }
  if (best && bd < 44) { E.st = 1; E.t = 0.9; ctx.swell(E); return; }
  if (E.vy === 0 && E.t <= 0 && onFloor(w, E, r)) {
    if (best) E.dir = Math.sign(best[1] - E.x) || 1; else if (Math.random() < 0.22) E.dir = -E.dir;
    const wall = solidPx(w, E.x + E.dir * (r + 3), E.y), high = solidPx(w, E.x + E.dir * (r + 3), E.y - 14), step = solidPx(w, E.x + E.dir * (r + 2), E.y + r - 3);
    if (wall && high && !best) E.dir = -E.dir; // too tall to hop, and nobody to hop it for
    const stuck = Math.abs(E.x - (E.lx ?? -99)) < 1.5; E.lx = E.x; // the last hop got it nowhere: jump for it
    E.vx = E.dir * (best ? 48 : 24); E.vy = wall || stuck ? -150 : step ? -105 : -64; E.t = best ? 0.34 : 0.6 + Math.random() * 0.8; E.f = E.dir < 0 ? 1 : 0;
  }
}

// ---------- glass crawlers ----------
// st: 0 asleep, 1 after a sound, 2 in the air (a lunge, or knocked flying), 3 stopped to listen
// A sound at (x, y) that carries r px: every crawler in earshot turns toward it. Answers how many woke up
export function hear(ents, x, y, r) {
  let woke = 0;
  for (const E of ents.values()) {
    if (E.k !== 'crawler' || Math.hypot(E.x - x, E.y - y) > r) continue;
    E.hx = x; E.hy = y; E.alert = 7; E.best = 1e9; E.bestT = 0; E.follow = 0;
    if (E.st === 0) { woke++; E.st = 3; E.t = 0.5; } else if (E.st === 3 && E.t > 0.5) E.t = 0.25; // a beat to turn its head, then it comes
  }
  return woke;
}
const room = (w, x, y, r) => !solidPx(w, x, y) && !solidPx(w, x - r, y) && !solidPx(w, x + r, y) && !solidPx(w, x, y - r) && !solidPx(w, x, y + r);
const sight = (w, ax, ay, bx, by) => { const n = Math.ceil(Math.hypot(bx - ax, by - ay) / 4); for (let k = 1; k < n; k++) if (solidPx(w, ax + (bx - ax) * k / n, ay + (by - ay) * k / n)) return false; return true; };
const FAN = [0, 0.5, -0.5, 1, -1, 1.5, -1.5, 2.1, -2.1, 2.7, -2.7];
function stepCrawler(E, dt, ctx) {
  const { w } = ctx, r = CRITTER.crawler.r;
  E.alert -= dt; E.lt -= dt;
  // awake, it cuts whoever is up against it, and then it knows where they are
  if (E.st !== 0 && E.bt <= 0) for (const [id, bx, by] of ctx.bodies) if (id != null && Math.abs(bx - E.x) < 14 && Math.abs(by - 13 - E.y) < 19) { E.bt = 1.3; ctx.hurt(id, E.shell > 0 ? 0.17 : 0.1, 'glass'); E.hx = bx; E.hy = by - 13; E.alert = 5; break; }
  if (E.st === 0) { if (!grip(w, E.x, E.y, r, 3)) ctx.fall(E, dt); else E.vx = E.vy = 0; return; }
  if (E.st === 2) { ctx.fall(E, dt); if (E.t <= 0 && grip(w, E.x, E.y, r, 3)) { E.st = E.alert > 0 ? 1 : 3; E.t = 2.5; E.vx = E.vy = 0; } return; }
  if (E.st === 3) { // listening: stock still. Nothing more to hear, and it settles back to sleep where it is
    if (!grip(w, E.x, E.y, r, 3)) ctx.fall(E, dt); else E.vx = E.vy = 0;
    if (E.t <= 0) E.st = E.alert > 0 ? 1 : 0;
    return;
  }
  // after the sound: over floors, walls and roofs, anywhere there's rock to hold
  if (!grip(w, E.x, E.y, r, 3)) { ctx.fall(E, dt); return; }
  E.vx = E.vy = 0;
  const dx = E.hx - E.x, dy = E.hy - E.y, d = Math.hypot(dx, dy);
  if (d < 9 || E.alert <= 0 || (d < 40 && E.bestT > 0.8)) { E.st = 3; E.t = 3; return; } // there, or as near as it can get: stop and listen
  // close, with nothing in the way: it jumps at the sound
  if (d < 84 && d > 22 && E.lt <= 0 && E.alert > 4.5 && sight(w, E.x, E.y, E.hx, E.hy)) { E.lt = 2.2; E.st = 2; E.t = 0.25; E.vx = dx / d * 250; E.vy = dy / d * 250 - 70; E.y -= 1; E.f = dx < 0 ? 1 : 0; ctx.leap && ctx.leap(E); return; }
  // no closer for a while: it's behind something, so follow the wall round for a bit, the other way each time
  if (d < E.best - 2) { E.best = d; E.bestT = 0; } else if ((E.bestT += dt) > 1.6 && E.follow <= 0) { E.follow = 2.6; E.turn = -E.turn; E.bestT = 0; E.best = 1e9; }
  E.follow -= dt;
  const a0 = E.follow > 0 ? E.ha : Math.atan2(dy, dx), step = Math.min(d, 62 * dt);
  for (const off of FAN) {
    const a = a0 + off * E.turn, nx = E.x + Math.cos(a) * step, ny = E.y + Math.sin(a) * step;
    if (!room(w, nx, ny, r - 2) || !grip(w, nx, ny, r, 3)) continue;
    E.x = nx; E.y = ny; E.ha = a; if (Math.abs(Math.cos(a)) > 0.3) E.f = Math.cos(a) < 0 ? 1 : 0; return;
  }
  // boxed in (rubble came down on it): shove up and out
  if (solidPx(w, E.x, E.y)) E.y -= CELL;
}
