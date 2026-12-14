// ---------- the planet's first creatures (host rules) ----------
// Rock-eaters burrow through anything toward the Rig and chew holes in its hull. Frost mites sleep in the ice;
// break their ice and they swarm whoever has a lamp on. Glass crawlers sleep by the crystal, blind under a shell nothing
// but a jackhammer cracks; they go for what they hear. The host runs them; everyone else draws them from snapshots.
import { CELL, WPX, HPX, M, solidPx, fillDisc, caveIn } from './world.js';
import * as RIG from './rig.js';

export const CRITTER = { eater: { r: 6, hp: 3 }, mite: { r: 3, hp: 1 }, crawler: { r: 6, hp: 2, shell: 5 } };
const keep = m => m === M.METAL || m === M.DOOR || m === M.HEART || m === M.WATER; // what an eater can't get its teeth through
// is there rock close enough to grip
function grip(w, x, y, rad) { if (solidPx(w, x, y + rad)) return true; for (let a = 0; a < 7; a++) if (solidPx(w, x + Math.cos(a * 0.9 - 0.2) * rad, y + Math.sin(a * 0.9 - 0.2) * rad)) return true; return false; }

export function initCritter(E, R) {
  const p = RIG.rigPx(R); E.hp = CRITTER[E.k].hp; E.st = 0; E.t = 0; E.bt = 0; E.f = 0;
  // an eater goes for the wall of the bridge, the reactor or coolant room, or the drill deck, at chest height: where a miner inside can get at the hole
  if (E.k === 'eater') { E.side = E.x < p.x + p.w / 2 ? -1 : 1; E.ty = [10, 28, 37][Math.floor(Math.random() * 3)] * RIG.SQ * CELL - 14; }
  else if (E.k === 'crawler') { E.shell = CRITTER.crawler.shell; E.hx = E.x; E.hy = E.y; E.alert = 0; E.turn = Math.random() < 0.5 ? -1 : 1; E.ha = 0; E.best = 1e9; E.bestT = 0; E.follow = 0; E.lt = 0; }
  else { E.life = 70; E.t = 0.3 + Math.random() * 0.5; }
}

// when and where the next rock-eater turns up. D: { t }. ctx: { w, R, ents, crew, spawn(k, x, y), say(k) }
export function director(D, dt, ctx) {
  const { R, ents, crew } = ctx;
  if (R.done || R.dead || R.cy - R.cy0 < 8) return;        // nothing comes until the drill has gone a little way
  D.t -= dt * (RIG.drilling(R) ? 1 : 0.3);                 // it's the noise that brings them
  if (D.t > 0) return;
  D.t = (60 + Math.random() * 45) / (0.75 + 0.1 * crew);
  let alive = 0; for (const E of ents.values()) if (E.k === 'eater') alive++;
  if (alive >= 1 + (crew >= 3 ? 1 : 0) + (crew >= 6 ? 1 : 0)) return;
  // out in the rock to one side, level with the lower rooms
  const p = RIG.rigPx(R), far = 210 + Math.random() * 90; let side = Math.random() < 0.5 ? -1 : 1;
  if ((side < 0 ? p.x - far : p.x + p.w + far) < 60 || (side < 0 ? p.x - far : p.x + p.w + far) > WPX - 60) side = -side;
  ctx.spawn('eater', side < 0 ? p.x - far : p.x + p.w + far, Math.min(HPX - 80, p.y + 100 + Math.random() * 190));
  ctx.say('eater');
}

// one frame of one creature. ctx: { w, R, bodies: [[id, x, y, lamp]], fall(E, dt), hurt(id, a, why), chew(E), remove(E) }
export function stepCritter(E, dt, ctx) {
  E.t -= dt; E.bt -= dt;
  if (E.k === 'eater') stepEater(E, dt, ctx); else if (E.k === 'crawler') stepCrawler(E, dt, ctx); else stepMite(E, dt, ctx);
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
  if (!grip(w, E.x, E.y, r + 4)) { ctx.fall(E, dt); return; }
  E.vx = E.vy = 0;
  const sp = 17 * dt, sx = Math.sign(dx) || 1;
  // straight for it if there's rock to hold on the way; else along the floor; else down the wall
  for (const [ux, uy] of [d > 1 ? [dx / d, dy / d] : [0, 0], [sx, 0], [sx * 0.7, 0.7], [0, 1]]) {
    const nx = E.x + ux * Math.min(d, sp), ny = E.y + uy * Math.min(d, sp);
    if (grip(w, nx, ny, r + 4)) { E.x = nx; E.y = ny; break; }
  }
  fillDisc(w, E.x, E.y, r + 1, M.AIR, keep);
  if ((E.cave = (E.cave || 0) + dt) > 0.7) { E.cave = 0; const cx = Math.floor(E.x / CELL), cy = Math.floor(E.y / CELL); caveIn(w, cx - 3, cy - 3, cx + 3, cy + 3, null); }
  if (d < 3) { E.st = 1; E.t = 4; }
}

function stepMite(E, dt, ctx) {
  const { w } = ctx; ctx.fall(E, dt); E.life -= dt;
  // the nearest lamp that's on
  let best = null, bd = 300; for (const b of ctx.bodies) { if (!b[3]) continue; const d = Math.hypot(b[1] - E.x, b[2] - 14 - E.y); if (d < bd) { bd = d; best = b; } }
  if (best && bd < 14 && E.bt <= 0) { E.bt = 1; if (best[0] != null) ctx.hurt(best[0], 0.025, 'mites'); } // (a lamp the crew built has no id: they swarm it and bite nothing)
  if (E.vy === 0 && E.t <= 0 && solidPx(w, E.x, E.y + CRITTER.mite.r + 2)) {
    if (best) { const dir = Math.sign(best[1] - E.x) || 1, up = best[2] - 14 < E.y - 16; E.vx = dir * (70 + Math.random() * 70); E.vy = -(up ? 235 : 150) - Math.random() * 40; E.t = 0.3 + Math.random() * 0.4; E.f = dir < 0 ? 1 : 0; E.life = Math.max(E.life, 20); }
    else { E.vx = (Math.random() - 0.5) * 80; E.vy = -90; E.t = 1.5 + Math.random() * 2.5; E.f = E.vx < 0 ? 1 : 0; }
  }
  if (E.life <= 0) ctx.remove(E); // nothing to chase: back into the cracks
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
  if (E.st === 0) { if (!grip(w, E.x, E.y, r + 3)) ctx.fall(E, dt); else E.vx = E.vy = 0; return; }
  if (E.st === 2) { ctx.fall(E, dt); if (E.t <= 0 && grip(w, E.x, E.y, r + 3)) { E.st = E.alert > 0 ? 1 : 3; E.t = 2.5; E.vx = E.vy = 0; } return; }
  if (E.st === 3) { // listening: stock still. Nothing more to hear, and it settles back to sleep where it is
    if (!grip(w, E.x, E.y, r + 3)) ctx.fall(E, dt); else E.vx = E.vy = 0;
    if (E.t <= 0) E.st = E.alert > 0 ? 1 : 0;
    return;
  }
  // after the sound: over floors, walls and roofs, anywhere there's rock to hold
  if (!grip(w, E.x, E.y, r + 3)) { ctx.fall(E, dt); return; }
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
    if (!room(w, nx, ny, r - 2) || !grip(w, nx, ny, r + 3)) continue;
    E.x = nx; E.y = ny; E.ha = a; if (Math.abs(Math.cos(a)) > 0.3) E.f = Math.cos(a) < 0 ? 1 : 0; return;
  }
  // boxed in (rubble came down on it): shove up and out
  if (solidPx(w, E.x, E.y)) E.y -= CELL;
}
