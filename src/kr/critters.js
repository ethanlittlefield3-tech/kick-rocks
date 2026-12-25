// ---------- the planet's first creatures (host rules) ----------
// Rock-eaters burrow through anything toward the Rig and chew holes in its hull. Frost mites sleep in the ice;
// break their ice and they swarm whoever has a lamp on. Glass crawlers sleep by the crystal, blind under a shell nothing
// but a jackhammer cracks; they go for what they hear. Spore walkers amble about the Bloom, waddle up to anyone who
// moves, swell and burst into a cloud nobody can see or breathe in; only fire kills one clean.
// The host runs them; everyone else draws them from snapshots.
import { CELL, WPX, HPX, M, FALLS, solidPx, matPx, fillDisc, caveIn } from './world.js';
import * as RIG from './rig.js';

export const CRITTER = { anti: { r: 5, hp: 2 }, eater: { r: 6, hp: 3 }, mite: { r: 3, hp: 1 }, crawler: { r: 6, hp: 2, shell: 5 }, walker: { r: 7, hp: 1 }, eel: { r: 5, hp: 2 }, hound: { r: 6, hp: 4 }, turret: { r: 7, hp: 6 }, strider: { r: 6, hp: 5 }, queen: { r: 13, hp: 36 } };
// the Queen's numbers. hp: by the size of the crew. feed: lumps of ore a kind planet's Queen wants before she moves, by the size of the crew
// jack: hits of a jackhammer on her plates that tip her over. most: the share of her health she can lose in one spell on her back
export const QUEEN = { hp: n => 20 + 16 * Math.max(1, n), feed: n => 3 + Math.max(1, n), bite: 0.3, lunge: 0.42, stun: 3.2, guard: 4, chew: 3.4, most: 0.34, jack: 10 };
export const CLOUD = { r: 54, life: 16 };
// the Ferryman (the Sump's guardian; its rules are in game.js: it does not walk, it lies round the hull). hp: what it takes (a burner
// lands about four a second). coils: how much of that its coils can take, outside; the rest has to come off its head. fire: what fire
// does to its wet hide. head, inside: what a blow to its head does, outside and when it is in through the hull. squeeze: hull a second
// while it holds the Rig, never below floor. strike: seconds between snaps at a miner outside near its head (wind: the warning, reach:
// how far, bite: what one takes). punch: seconds between bites through the hull (knock: the warning thumps), inT: how long the head
// stays in, nip: a bite in there, every: seconds between those, flinch: harm to its head in one visit that sends it back out. rage:
// with half its health gone, everything comes that much sooner. toll: ore from the hopper that a kind planet's Ferryman wants.
// rise: seconds to come up out of the water and round the hull
export const FERRY = { hp: n => 40 + 30 * Math.max(1, n), coils: 0.55, fire: 0.5, head: 1.5, inside: 3, squeeze: 0.003, floor: 0.3, strike: 3.4, wind: 0.6, reach: 130, bite: 0.25, punch: 13, knock: 1.4, inT: 6, nip: 0.2, every: 1.6, flinch: 0.12, rage: 0.65, toll: n => 8 + 2 * Math.max(1, n), rise: 3 };
 // what a spore walker leaves behind
// the Broodmother (the Bloom's guardian; her rules are in game.js, she does not move). hp: what one of her root bulbs takes from fire
// (a burner lands four a second). puff, puffRage: seconds between the clouds she spits, and with two roots gone. cloud: how long one
// hangs. clouds, most: how many clouds and walkers at once. walk: seconds between walkers. wrong: seconds between the spores a shut
// bulb answers fire with. wilt: with every root gone she dries out by herself after this long, if nobody puts her down first
export const BROOD = { hp: n => 10 + 6 * Math.max(1, n), puff: 7, puffRage: 4.5, cloud: 24, clouds: n => 4 + Math.max(1, n), most: n => 2 + Math.max(1, n), walk: 11, wrong: 5, wilt: 15 };
// antibodies: how far one notices a miner by the planet's mood m (-1 wrath to +1 mercy: a kind planet's leave everyone be unless one of
// them is hurt), how fast it comes, the nip a second it gives once latched on, how many can hang on one miner, how much each slows them
export const ANTI = { sense: m => m > 0.3 ? 0 : 110 + 150 * Math.max(0, -m), speed: m => 55 + 35 * Math.max(0, -m), nip: 0.03, every: 1, most: 3, slow: 0.15, drift: 18, mad: 10, group: m => 3 + Math.round(2 * Math.max(0, -m)) };
const keep = m => m === M.METAL || m === M.DOOR || m === M.HEART || m === M.WATER || m === M.LAVA; // what an eater can't get its teeth through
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
  else if (E.k === 'anti') { E.t = Math.random(); E.wa = Math.random() * 6.283; E.on = null; E.mad = 0; }
  else if (E.k === 'hound') { E.t = Math.random(); E.dir = Math.random() < 0.5 ? -1 : 1; E.tr = 0; }
  else if (E.k === 'turret' || E.k === 'strider') { E.dir = Math.random() < 0.5 ? -1 : 1; E.ft = 0; E.ally = 0; E.up = 0; E.a = 0; }
  else if (E.k === 'eel') { E.t = Math.random(); E.ha = Math.random() * 6.283; E.dry = 0; E.leapT = 0; }
  else if (E.k === 'queen') { E.max = E.hp; E.side = E.x < p.x + p.w / 2 ? -1 : 1; E.f = E.side < 0 ? 0 : 1; E.rage = 0; E.guard = 0; E.n = 0; E.lt = 3; E.fed = 0; E.took = 0; E.jack = 0; E.bury = 0; E.eatT = 0; E.rest = 0; E.calm = 0; E.hit = {}; }
  else { E.life = 70; E.t = 0.3 + Math.random() * 0.5; }
}

// a place to stand out in the caves: open, on a floor, between r0 and r1 px from (x, y). Host only, so it may roll dice
export function openSpot(w, x, y, r0, r1, room = 8) {
  for (let k = 0; k < 60; k++) {
    const a = Math.random() * 6.283, d = r0 + Math.random() * (r1 - r0); let px = x + Math.cos(a) * d, py = y + Math.sin(a) * d * 0.7;
    if (px < 60 || px > WPX - 60 || py < 60 || py > HPX - 60 || solidPx(w, px, py)) continue;
    let n = 0; while (n < 40 && !solidPx(w, px, py + room)) { py += CELL; n++; } if (n >= 40 || py > HPX - 50) continue;
    if (solidPx(w, px, py - room) || solidPx(w, px - room, py) || solidPx(w, px + room, py) || matPx(w, px, py) === M.WATER || matPx(w, px, py) === M.LAVA || matPx(w, px, py + room + 2) === M.LAVA) continue;
    return { x: px, y: py };
  }
  return null;
}
// deep water (a body's worth all round) between r0 and r1 of x, y, or null
export function wetSpot(w, x, y, r0, r1) {
  const deep = (px, py) => [[0, 0], [-12, 0], [12, 0], [0, 8], [-8, 6], [8, 6]].every(([dx, dy]) => matPx(w, px + dx, py + dy) === M.WATER);
  for (let k = 0; k < 160; k++) {
    const a = Math.random() * 6.283, d = r0 + Math.random() * (r1 - r0), px = x + Math.cos(a) * d, py = y + Math.sin(a) * d;
    if (px > 40 && px < WPX - 40 && py > 40 && py < HPX - 40 && deep(px, py)) return { x: px, y: py };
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
  const mix = ctx.crit || { eater: 1 }, fams = ['eater', 'walker', 'crawler', 'anti', 'eel', 'hound', 'strider'].filter(k => mix[k]); let roll = Math.random() * fams.reduce((a, k) => a + mix[k], 0), fam = fams[0];
  for (const k of fams) { roll -= mix[k]; if (roll <= 0) { fam = k; break; } }
  const alive = k => { let n = 0; for (const E of ents.values()) if (E.k === k) n++; return n; };
  const p = RIG.rigPx(R);
  if (fam === 'walker') { // a few of them come out of the growth, off to one side
    if (alive('walker') >= 8 + crew) return;
    for (let n = 0, want = 2 + (crew >= 4 ? 1 : 0); n < want; n++) { const q = openSpot(w, p.x + p.w / 2, p.y + p.h * 0.6, 190, 420); if (q) ctx.spawn('walker', q.x, q.y - 2); }
    ctx.say('walker'); return;
  }
  if (fam === 'anti') { // a handful come out of the flesh, more the angrier the planet is
    if (alive('anti') >= 6 + crew) return;
    const q = openSpot(w, p.x + p.w / 2, p.y + p.h * 0.6, 200, 440); if (!q) return;
    for (let n = 0, want = ANTI.group(ctx.mood || 0); n < want; n++) ctx.spawn('anti', q.x + (Math.random() - 0.5) * 16, q.y - 10 - Math.random() * 12);
    ctx.say('anti'); return;
  }
  if (fam === 'strider') { // the drill has woken a few of the old machines somewhere off to one side, and they come to see
    if (alive('strider') >= 4 + Math.floor(crew / 2)) return;
    const q = openSpot(w, p.x + p.w / 2, p.y + p.h * 0.6, 200, 440); if (!q) return;
    for (let n = 0, want = 1 + (crew >= 3 ? 1 : 0); n < want; n++) { const S = ctx.spawn('strider', q.x + (n - 0.5) * 14, q.y - 4); S.st = 1; }
    ctx.say('strider'); return;
  }
  if (fam === 'hound') { // a pack comes up out of the deep tubes, off to one side, and goes for whoever is out
    if (alive('hound') >= 4 + Math.floor(crew / 2)) return;
    const q = openSpot(w, p.x + p.w / 2, p.y + p.h * 0.6, 220, 460); if (!q) return;
    for (let n = 0, want = 2 + (crew >= 4 ? 1 : 0); n < want; n++) ctx.spawn('hound', q.x + (n - 1) * 10, q.y - 4);
    ctx.say('hound1'); return;
  }
  if (fam === 'eel') { // something in the water near the Rig has felt the drill through it
    if (alive('eel') >= 4 + Math.floor(crew / 2)) return;
    const q = wetSpot(w, p.x + p.w / 2, p.y + p.h * 0.6, 170, 460); if (!q) return;
    for (let n = 0, want = crew >= 4 ? 2 : 1; n < want; n++) ctx.spawn('eel', q.x + (n ? 14 : 0), q.y);
    ctx.say('eel1'); return;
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
  // lava cooks anything that falls in but a hound; water puts a hound out
  const m = matPx(ctx.w, E.x, E.y);
  if (m === M.LAVA && E.k !== 'hound' && E.k !== 'queen') { ctx.die(E, 'lava'); return; }
  if (m === M.WATER && E.k === 'hound') { ctx.die(E, 'quench'); return; }
  if (E.k === 'turret') stepTurret(E, dt, ctx); else if (E.k === 'strider') stepStrider(E, dt, ctx); else if (E.k === 'hound') stepHound(E, dt, ctx); else if (E.k === 'eater') stepEater(E, dt, ctx); else if (E.k === 'crawler') stepCrawler(E, dt, ctx); else if (E.k === 'walker') stepWalker(E, dt, ctx); else if (E.k === 'queen') stepQueen(E, dt, ctx); else if (E.k === 'anti') stepAnti(E, dt, ctx); else if (E.k === 'eel') stepEel(E, dt, ctx); else stepMite(E, dt, ctx);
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

// ---------- antibodies (the Heart's layer) ----------
// st: 0 drifting, 1 after a miner, 2 latched on (E.on: whose; it rides with them, nips once a second and slows them), 3 thrown off and tumbling.
// They fly through open flesh only, in steps of 3 px at most; a roll or a kick throws them off (ctx.shake), anything that hurts one knocks it off
function stepAnti(E, dt, ctx) {
  const { w } = ctx, r = CRITTER.anti.r, m = ctx.mood || 0; E.mad = Math.max(0, (E.mad || 0) - dt);
  if (E.st === 2 && E.on == null) E.st = 3; // (a hook, a launcher's chunk and a blast say st 2 for "stunned" to every creature: on an antibody that is "latched", and with nobody to ride it took a crew lamp for its miner)
  if (E.st === 2) {
    const b = ctx.bodies.find(b => b[0] === E.on); if (!b) { E.st = 0; E.on = null; ctx.latch(); return; }
    E.x = b[1] + E.ox; E.y = b[2] - 13 + E.oy; E.vx = E.vy = 0;
    if (E.bt <= 0) { E.bt = ANTI.every; ctx.hurt(E.on, ANTI.nip, 'anti'); }
    return;
  }
  if (E.st === 3) { ctx.fall(E, dt); if (E.t <= 0) E.st = 0; return; }
  // whom it goes for: the nearest miner it notices who hasn't got a full load already (from further off, and on a kind planet too, once one of them is hurt)
  const sense = Math.max(ANTI.sense(m), E.mad > 0 ? 260 : 0); let best = null, bs = 1e9;
  for (const b of ctx.bodies) { if (b[0] == null) continue; const d = Math.hypot(b[1] - E.x, b[2] - 13 - E.y), sc = d / (b[4] || 1); if (d < sense && sc < bs && ctx.latched(b[0]) < ANTI.most) { bs = sc; best = b; } }
  let tx, ty, sp;
  if (best) {
    E.st = 1; tx = best[1]; ty = best[2] - 13; sp = ANTI.speed(m) * (E.mad > 0 ? 1.2 : 1);
    if (Math.hypot(tx - E.x, ty - E.y) < 10) { E.st = 2; E.on = best[0]; E.ox = (E.x < tx ? -1 : 1) * (6 + Math.random() * 2); E.oy = Math.max(-8, Math.min(6, E.y - ty)); E.bt = 0.5; ctx.latch(); return; }
  } else {
    E.st = 0; if (E.t <= 0) { E.t = 1.5 + Math.random() * 2.5; E.wa = Math.random() * 6.283; }
    tx = E.x + Math.cos(E.wa) * 40; ty = E.y + Math.sin(E.wa) * 40; sp = ANTI.drift;
  }
  const dx = tx - E.x, dy = ty - E.y, d = Math.hypot(dx, dy) || 1, ux = dx / d, uy = dy / d; let left = Math.min(d, sp * dt), moved = false;
  while (left > 0.01) {
    const s = Math.min(3, left); left -= s; let ok = false;
    // straight at it if the way is open, else slide along the flesh
    for (const [ax, ay] of [[ux, uy], [Math.sign(ux), 0], [0, Math.sign(uy)], [ux * 0.7 - uy * 0.7, uy * 0.7 + ux * 0.7], [ux * 0.7 + uy * 0.7, uy * 0.7 - ux * 0.7]]) {
      if (!ax && !ay) continue; const nx = E.x + ax * s, ny = E.y + ay * s;
      if (room(w, nx, ny, r)) { E.x = nx; E.y = ny; ok = moved = true; break; }
    }
    if (!ok) break;
  }
  if (!moved && !best) E.t = 0; // drifted into a wall: another way
  E.f = dx < 0 ? 1 : 0; E.vx = E.vy = 0;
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

// ---------- the first people's machines (the Works' own) ----------
// A turret is bolted to a hall's roof or floor (E.up) and never moves. Asleep (st 0) it is dark; a miner it can see within TURRET.wake
// wakes it (st 1): it turns on the nearest miner it can see and fires a bolt every TURRET.every (the first after TURRET.aim). A
// strider stands asleep in its hall until a miner comes near or something loud goes off; awake, it walks the floors to whoever is
// nearest and kicks. st 2 is stunned, as for other creatures. A miner holding use beside one rewires it (game.js: hostRewire): asleep
// or stunned for anyone, awake too for the engineer. Rewired (E.ally), it fights for the crew: it goes for the nearest creature it
// can see instead, a strider follows the crew about, and the crew's tools pass it by
export const TURRET = { wake: 170, sense: 260, every: 1.9, aim: 0.7, bolt: 330, dmg: 0.08, life: 1.4, hurt: 1.2 };
// The Warden: the Works' guardian, the first people's last machine. Its rules are the host's (hostWard in game.js); its numbers:
// hp: by the crew; armor: what gets through it standing; open: what its open core takes on its knees; jack: jackhammer hits (a blast
// is heavy hits) that put it on its knees for kneel seconds; rise: seconds getting up; walk: px/s; gap: seconds between attacks
// (rage: x that once under half health); a volley of bolts vGap apart; the beam's warn then beam seconds, beamY px off the floor
// (a rolling or ducked miner is under it, a jumping one over it), beamDmg a touch; a stomp's harm and reach after stompWind; a strider out of a bay every bay
// seconds, bays alive at most; wire: seconds the engineer holds use at its core; plates: seconds every lit plate must be stood on
export const WARD = { hp: n => 50 + 30 * n, armor: 0.3, open: 1.6, jack: 12, heavy: 4, kneel: 7, rise: 2.5, walk: 22, gap: 2.6, rage: 0.7, volley: 3, vGap: 0.28, warn: 1.1, beam: 0.35, beamY: 20, beamDmg: 0.18, stomp: 0.14, stompR: 170, stompWind: 0.8, bay: 16, bays: 2, wire: 3, plates: 2, mid: 28 };
export const STRIDER = { wake: 110, sense: 240, walk: 64, kick: 0.15, every: 1.1, follow: 70, far: 420, punch: 1.5 };
export const sees = (w, ax, ay, bx, by) => { const d = Math.hypot(bx - ax, by - ay), n = Math.ceil(d / 4); for (let k = 2; k < n - 1; k++) if (solidPx(w, ax + (bx - ax) * k / n, ay + (by - ay) * k / n)) return false; return true; };
// the nearest miner it could go for (x, y their middle), or for a rewired one the nearest creature that is not the crew's
function foeOf(E, ctx, r, look) {
  let best = null, bd = r;
  if (!E.ally) { for (const b of ctx.bodies) { if (b[0] == null || ctx.inRig(b[1], b[2] - 13)) continue; const x = b[1], y = b[2] - 13, d = Math.hypot(x - E.x, y - E.y); if (d < bd && (!look || sees(ctx.w, E.x, E.y, x, y))) { bd = d; best = { id: b[0], x, y, d }; } } return best; }
  for (const o of ctx.ents.values()) { if (o === E || !CRITTER[o.k] || o.ally || o.k === 'queen') continue; const d = Math.hypot(o.x - E.x, o.y - E.y); if (d < bd && (!look || sees(ctx.w, E.x, E.y, o.x, o.y))) { bd = d; best = { E: o, x: o.x, y: o.y, d }; } }
  return best;
}
function stepTurret(E, dt, ctx) {
  E.vx = 0; E.vy = 0; // (bolted down)
  if (E.st === 2) { if (E.t <= 0) E.st = 1; return; }
  const T = foeOf(E, ctx, E.st ? TURRET.sense : TURRET.wake, true);
  if (E.st === 0) { if (T) { E.st = 1; E.ft = TURRET.aim; ctx.fx({ k: 'mwake', x: Math.round(E.x), y: Math.round(E.y) }); ctx.say('turret'); } return; }
  if (!T) { E.ft = Math.max(E.ft, TURRET.aim * 0.5); return; }
  E.a = Math.atan2(T.y - E.y, T.x - E.x); E.f = T.x < E.x ? 1 : 0;
  if ((E.ft -= dt) <= 0) { E.ft = E.every || TURRET.every; ctx.bolt(E, E.a); } /* (every: a kit turret of a mastered hand fires faster) */
}
function stepStrider(E, dt, ctx) {
  const { w } = ctx, r = CRITTER.strider.r; ctx.fall(E, dt);
  if (E.st === 0) { E.vx = 0; if (foeOf(E, ctx, STRIDER.wake, false)) { E.st = 1; ctx.fx({ k: 'mwake', x: Math.round(E.x), y: Math.round(E.y) }); ctx.say('strider'); } return; }
  if (E.st === 2) { if (E.t <= 0) E.st = 1; else return; }
  const T = foeOf(E, ctx, STRIDER.sense, E.ally);
  if (T && T.d < 16 && E.bt <= 0) { E.bt = STRIDER.every; ctx.fx({ k: 'kickm', x: Math.round(E.x), y: Math.round(E.y) }); if (E.ally) ctx.strike(T.E, STRIDER.punch); else ctx.hurt(T.id, STRIDER.kick, 'strider', (T.x < E.x ? -1 : 1) * 200); }
  let goal = T; if (!goal && E.ally) { let bd = STRIDER.far; for (const b of ctx.bodies) { if (b[0] == null) continue; const d = Math.hypot(b[1] - E.x, b[2] - 13 - E.y); if (d < bd) { bd = d; goal = { x: b[1], y: b[2] - 13, d }; } } if (goal && goal.d < STRIDER.follow) goal = null; }
  if (!onFloor(w, E, r) || E.vy < 0) return;
  if (!goal || Math.abs(goal.x - E.x) < 6) { E.vx = 0; return; }
  const d = Math.sign(goal.x - E.x) || 1, wall = solidPx(w, E.x + d * (r + 3), E.y - 1), high = solidPx(w, E.x + d * (r + 3), E.y - 16); E.dir = d; E.f = d < 0 ? 1 : 0;
  E.vx = d * STRIDER.walk; if (wall) E.vy = high ? -300 : -190;
}

// ---------- magma hounds (the Kiln's own) ----------
// Low, fast and hot: one prowls the tube floors until it sees a miner, then runs them down faster than a miner runs, hops what is
// in its way, leaps at one above it, bites (a blow: a roll goes through it) and backs off to come again. While it runs it leaves
// embers that scorch the boots of anyone who steps in them for a few seconds. Fire hardly touches one (it is mostly fire); foam
// freezes it solid, and a frozen hound shatters under a boot or a jackhammer. Water puts one out.
// st: 0 prowling, 1 running someone down, 3 backing off after a bite
export const HOUND = { sense: 240, run: 150, prowl: 38, bite: 0.08, every: 0.9, back: 0.45, trail: 0.32, ember: 3, fire: 0.3 };
function stepHound(E, dt, ctx) {
  const { w } = ctx, r = CRITTER.hound.r; ctx.fall(E, dt);
  let best = null, bd = HOUND.sense; for (const b of ctx.bodies) { if (b[0] == null) continue; const d = Math.hypot(b[1] - E.x, b[2] - 12 - E.y); if (d < bd) { bd = d; best = b; } }
  if (best && bd < 14 && E.bt <= 0) { E.bt = HOUND.every; ctx.hurt(best[0], HOUND.bite, 'hound'); E.st = 3; E.t = HOUND.back; }
  if (!onFloor(w, E, r) || E.vy < 0) return;
  if (E.st === 3 && E.t > 0) { E.vx = (best ? -Math.sign(best[1] - E.x) || 1 : -E.dir) * 70; return; }
  E.st = best ? 1 : 0;
  if (best) E.dir = Math.sign(best[1] - E.x) || E.dir; else if (E.t <= 0) { if (Math.random() < 0.3) E.dir = -E.dir; E.t = 1 + Math.random() * 2; }
  const d = E.dir, wall = solidPx(w, E.x + d * (r + 3), E.y - 1), high = solidPx(w, E.x + d * (r + 3), E.y - 16), drop = !solidPx(w, E.x + d * (r + 5), E.y + r + 4) && !solidPx(w, E.x + d * (r + 5), E.y + r + 20);
  const hot = matPx(w, E.x + d * (r + 5), E.y + r + 3) === M.LAVA;
  if (!best && (drop || (wall && high))) { E.dir = -d; E.vx = 0; return; } // (prowling, it keeps to the floor it is on)
  E.vx = d * (best ? HOUND.run : HOUND.prowl); E.f = d < 0 ? 1 : 0;
  if (wall) E.vy = high ? -310 : -200; // a hop up a step, a leap up a ledge
  else if (best && best[2] < E.y - 26 && Math.abs(best[1] - E.x) < 70) E.vy = -300; // a miner above it: it leaps for them
  else if (hot && best) E.vy = -150; // (it skips over lava)
  if (best) { E.tr -= dt; if (E.tr <= 0) { E.tr = HOUND.trail; ctx.ember(E.x, E.y + r - 2); } }
}

// ---------- cave eels (a Drowned planet's pools) ----------
// st: 0 nosing about, 1 after a miner, 2 out of the water (a leap at someone on the bank, or the pool drained from under it),
// 3 backing off after a bite. They swim through water only, in steps of 3 px at most; a miner on the bank right above the
// water gets leapt at. Out of the water one flops about and, left there EEL.dry seconds, dies: drain the pool and they are done
export const EEL = { sense: 150, swim: 32, dart: 115, bite: 0.06, every: 1.4, leap: 285, reach: 52, dry: 7 };
function stepEel(E, dt, ctx) {
  const { w } = ctx, r = CRITTER.eel.r, wet = (x, y) => matPx(w, x, y) === M.WATER;
  let best = null, bd = EEL.sense; for (const b of ctx.bodies) { if (b[0] == null) continue; const d = Math.hypot(b[1] - E.x, b[2] - 10 - E.y); if (d < bd) { bd = d; best = b; } }
  if (best && bd < 12 && E.bt <= 0 && (E.leapT > 0 || wet(E.x, E.y))) { /* (flopping on the bank it only flops) */ E.bt = EEL.every; ctx.hurt(best[0], EEL.bite, 'eel'); if (E.st !== 2) { E.st = 3; E.t = 0.8; } }
  if (E.leapT > 0 || !wet(E.x, E.y)) { // in the air, or left high and dry
    E.leapT -= dt; if (E.st !== 2) { E.st = 2; E.dry = 0; } ctx.fall(E, dt);
    if (!wet(E.x, E.y)) {
      E.dry += dt; if (E.dry > EEL.dry) { ctx.die(E); return; }
      if (E.vy === 0 && E.t <= 0 && onFloor(w, E, r)) { let to = 0; for (let d = 6; d <= 60 && !to; d += 6) to = wet(E.x - d, E.y + r + 2) ? -1 : wet(E.x + d, E.y + r + 2) ? 1 : 0; /* flops toward water it can see */ E.vx = to ? to * (50 + Math.random() * 40) : (Math.random() - 0.5) * 80; E.vy = -60 - Math.random() * 70; E.t = 0.4 + Math.random() * 0.6; E.f = E.vx < 0 ? 1 : 0; } // flop
    }
    return;
  }
  if (E.st === 2) { E.st = 0; E.vx = 0; E.vy = 0; } E.dry = 0;
  let a = E.ha, sp = EEL.swim;
  if (E.st === 3 && E.t > 0) { if (best) a = Math.atan2(E.y - best[2] + 10, E.x - best[1]); sp = EEL.dart * 0.7; }
  else if (best) {
    if (E.st !== 1) ctx.say('eel1'); E.st = 1; const tx = best[1], ty = best[2] - 10; a = Math.atan2(ty - E.y, tx - E.x); sp = EEL.dart;
    // they're on the bank above: up to the surface, then out at them
    if (!wet(tx, ty) && ty < E.y && Math.abs(tx - E.x) < EEL.reach && !wet(E.x, E.y - 6) && E.bt <= 0) { const up = Math.min(EEL.leap, Math.sqrt(1400 * Math.max(8, E.y - ty + 4))), tA = up / 700; E.vx = Math.max(-200, Math.min(200, (tx - E.x) / tA)); E.vy = -up; E.leapT = tA + 0.15; E.st = 2; E.f = E.vx < 0 ? 1 : 0; ctx.fx({ k: 'splash', x: Math.round(E.x), y: Math.round(E.y) }); return; }
  } else { E.st = 0; if (E.t <= 0) { E.ha = Math.random() * 6.283; E.t = 1 + Math.random() * 2; } }
  // swim: only through water, a sideways slip if the way ahead is not, else turn about
  const vx = Math.cos(a) * sp, vy = Math.sin(a) * sp * 0.75, n = Math.max(1, Math.ceil(Math.max(Math.abs(vx), Math.abs(vy)) * dt / 3));
  for (let k = 0; k < n; k++) {
    const nx = E.x + vx * dt / n, ny = E.y + vy * dt / n;
    if (wet(nx, ny)) { E.x = nx; E.y = ny; } else if (wet(nx, E.y)) E.x = nx; else if (wet(E.x, ny)) E.y = ny; else { E.ha = a + Math.PI * (0.6 + Math.random() * 0.8); E.t = 0.6; break; }
  }
  if (Math.abs(vx) > 2) E.f = vx < 0 ? 1 : 0; E.vx = 0; E.vy = 0;
}

// ---------- glass crawlers ----------
// st: 0 asleep, 1 after a sound, 2 in the air (a lunge, or knocked flying), 3 stopped to listen
// A sound at (x, y) that carries r px: every crawler in earshot turns toward it. Answers how many woke up
export function hear(ents, x, y, r) {
  let woke = 0;
  for (const E of ents.values()) {
    if (E.k === 'strider' && E.st === 0 && !E.ally && Math.hypot(E.x - x, E.y - y) < r * 0.6) { E.st = 1; woke++; continue; } // (the old machines wake to a loud enough noise near them)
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

// ---------- the Queen: the first layer's guardian ----------
// A rock-eater the size of a room, asleep on her hoard at one end of the nest the Rig comes to rest in (world.js: nest). Her plates
// turn every tool; only a blast or the roof coming down gets through them. On her back she is soft all over, and she goes on her
// back for a jackhammer on her plates, a blast, a kicked boulder or a fall of rock. The Rig cannot drop while she has hold of it.
// st: 0 asleep. 1 walking at the hull, eating what is in her way. 2 at the hull, chewing. 3 on her back. 4 rearing: about to lunge.
// 5 lunging. 6 begging: a kind planet's Queen sits by the door and wants feeding (E.calm). 7 fed, and going back into the rock.
// E.rage: 0, 1 under two thirds of her health, 2 under a third (the host sets it, with a brood to go with it).
// ctx adds: wakeQueen(E, id), crush(E), slam(E, dir), fx(m), and hurt takes a knock (px a second, sideways) as its fourth.
// She is 80 px long and 48 tall, and the box that walks (r) is the middle of her: HEAD is how far in front of it her jaws are
const HEAD = 39;
function eatAhead(E, dir, ctx) {
  const { w } = ctx, fx = E.x + dir * (HEAD + 1), hs = [E.y - 30, E.y - 18, E.y - 6, E.y + 6];
  if (!hs.some(y => solidPx(w, fx, y))) return false;
  if (hs.some(y => matPx(w, fx, y) === M.METAL)) return true; // the hull is chewed, not eaten
  if (E.eatT <= 0) { E.eatT = 0.14; for (const [o, r] of [[-1, 14], [-13, 14], [-22, 13]]) fillDisc(w, E.x + dir * 30, E.y + o, r, M.AIR, keep); ctx.fx({ k: 'qeat', x: Math.round(fx), y: Math.round(E.y - 6) }); }
  return true;
}
function stepQueen(E, dt, ctx) {
  const { w, R } = ctx, r = CRITTER.queen.r, p = RIG.rigPx(R), Q = QUEEN;
  E.guard -= dt; E.lt -= dt; E.bury -= dt; E.eatT -= dt; E.side = E.x < p.x + p.w / 2 ? -1 : 1;
  const hullX = E.side < 0 ? p.x - HEAD - 1 : p.x + p.w + HEAD + 1;
  if (E.st === 0) { // asleep, until the hull settles on her floor or somebody walks into her
    E.vx = 0; ctx.fall(E, dt);
    if (R.done) return ctx.wakeQueen(E, null);
    for (const [id, bx, by] of ctx.bodies) if (id != null && Math.abs(bx - E.x) < 54 && Math.abs(by - 13 - E.y) < 34) return ctx.wakeQueen(E, id);
    return;
  }
  if (E.st === 7) { // fed: off into the rock at her own end of the nest, and gone
    eatAhead(E, E.side, ctx); E.f = E.side < 0 ? 1 : 0; E.vx = E.side * 46; ctx.fall(E, dt);
    if (E.t <= 0 || E.x < 60 || E.x > WPX - 60) { ctx.fx({ k: 'qgone', x: Math.round(E.x), y: Math.round(E.y) }); ctx.remove(E); }
    return;
  }
  // rubble that has come down on her: she eats her way out of it, and it hurts (the roof is the crew's best weapon). Only what
  // fell counts: the side of a crater she is stood in is not the roof coming down, and nor is foam
  const under = [-27, 0, 27].find(o => FALLS[matPx(w, E.x + o, E.y - 6)]);
  if (under != null) { fillDisc(w, E.x + under, E.y - 8, r + 3, M.AIR, keep); if (E.bury <= 0) { E.bury = 2.5; ctx.crush(E); if (E.st === 3 || !ctx.ents.has(E.id)) return; } }
  if (E.st === 3) { // on her back, legs going
    E.vx *= Math.max(0, 1 - 5 * dt); ctx.fall(E, dt);
    if (E.t <= 0) { E.st = E.calm ? 6 : 1; E.guard = Q.guard; E.took = 0; E.jack = 0; E.n = 0; E.rest = 0.5; ctx.fx({ k: 'qup', x: Math.round(E.x), y: Math.round(E.y) }); }
    return;
  }
  // her mouth: anyone right in front of it
  if (!E.calm && E.bt <= 0 && E.st !== 5) for (const [id, bx, by] of ctx.bodies) { if (id == null) continue; const dx = (bx - E.x) * (E.f ? -1 : 1), dy = by - 13 - E.y; if (!(E.rest > 0) && dx > 12 && dx < HEAD + 13 && Math.abs(dy) < 26 && !RIG.insideRig(R, bx, by - 13)) { E.bt = 1.2; ctx.hurt(id, Q.bite, 'queen'); break; } }
  if (E.st === 4) { E.vx = 0; ctx.fall(E, dt); if (E.t <= 0) { E.st = 5; E.t = 0.62; E.hit = {}; } return; } // reared up: the warning
  if (E.st === 5) { // the lunge: flat out along the floor until something stops her
    const dir = E.f ? -1 : 1, x0 = E.x, wall = [E.y - 26, E.y - 12, E.y + 1].some(y => solidPx(w, E.x + dir * (HEAD + 2), y)); E.vx = wall ? 0 : dir * 240; ctx.fall(E, dt); // (the lowest look is over the floor's litter: she runs over that)
    for (const [id, bx, by] of ctx.bodies) if (id != null && !E.hit[id] && Math.abs(bx - E.x) < HEAD + 4 && Math.abs(by - 13 - E.y) < 26 && !RIG.insideRig(R, bx, by - 13)) { E.hit[id] = 1; E.bt = 1.5; ctx.hurt(id, Q.lunge, 'queen', dir * 260); } // (the lunge is the bite: her jaws want a moment after it)
    const stopped = wall || Math.abs(E.x - x0) < 240 * dt * 0.3;
    if (stopped || E.t <= 0) { E.st = 1; E.lt = 4.6 - E.rage; E.vx = 0; E.rest = 0.9; if (stopped) ctx.slam(E, dir); }
    return;
  }
  if (E.rest > 0) { E.rest -= dt; E.vx = 0; ctx.fall(E, dt); return; }
  // somebody out in the open, level with her and in sight: she rears, then lunges. Walking, when the mood takes her; chewing, after three bites
  if (!E.calm && E.lt <= 0) {
    let best = 0, bd = 190;
    for (const [id, bx, by] of ctx.bodies) { if (id == null) continue; const dx = bx - E.x, dy = by - 13 - E.y; if (Math.abs(dy) < 30 && Math.abs(dx) > HEAD + 12 && Math.abs(dx) < bd && !RIG.insideRig(R, bx, by - 13) && sight(w, E.x, E.y - 4, bx, by - 13)) { bd = Math.abs(dx); best = dx; } }
    if (best && (E.st === 1 ? Math.random() < dt * 1.4 : E.n >= 3)) { E.st = 4; E.t = 0.75; E.vx = 0; E.f = best < 0 ? 1 : 0; E.n = 0; ctx.fx({ k: 'qrear', x: Math.round(E.x), y: Math.round(E.y) }); return; }
  }
  if (E.st === 2) { // at the hull: a bite of it every few seconds (calm, she only sits there)
    E.vx = 0; ctx.fall(E, dt); E.f = E.side < 0 ? 0 : 1;
    if (Math.abs(hullX - E.x) > 9) { E.st = E.calm ? 6 : 1; return; } // knocked off it
    if (E.t <= 0) { E.t = Q.chew - 0.45 * E.rage; E.n++; ctx.chew(E); }
    return;
  }
  // st 1 and 6: to the hull on her side of it, through whatever is in the way. Woken while the Rig is still up its shaft there is no
  // hull to chew: she goes for whoever is in her nest, and with nobody there, back to bed
  const level = p.y < E.y - r && p.y + p.h > E.y + r; let tx = hullX, hunt = false;
  if (!level && !E.calm) {
    const N = w.nest; let bd = 300; tx = N ? N.qx : E.x;
    for (const [id, bx, by] of ctx.bodies) { if (id == null) continue; const dx = Math.abs(bx - E.x); if (Math.abs(by - 13 - E.y) < 70 && dx < bd) { bd = dx; tx = bx; hunt = true; } }
    if (!hunt && Math.abs(tx - E.x) < 6) { E.st = 0; E.vx = 0; E.f = E.side < 0 ? 0 : 1; ctx.fx({ k: 'qsleep', x: Math.round(E.x), y: Math.round(E.y) }); return; }
  }
  const dir = Math.sign(tx - E.x) || 1; E.f = dir < 0 ? 1 : 0;
  if (Math.abs(tx - E.x) < 5) { E.vx = 0; ctx.fall(E, dt); if (!hunt) { E.f = E.side < 0 ? 0 : 1; if (!E.calm) { E.st = 2; E.t = Q.chew * 0.5; } } return; }
  eatAhead(E, dir, ctx); E.vx = dir * (E.calm ? 30 : 40 + 14 * E.rage); ctx.fall(E, dt);
}
