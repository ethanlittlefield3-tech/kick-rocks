// ---------- the Rig: the drill ship the crew built from the wreck of the Lucky Strike ----------
// A tall cutaway hull with five rooms stacked over the drill. It is stamped into the world's grains, and moves down
// one grain at a time as the drill grinds through the rock under it. The host runs its rules (fuel, power, heat,
// coolant, air, hull, the drill); everyone else gets its numbers and moves their own copy of the hull.
import { CELL, CW, CH, M, MAT, SOLID, setCell } from './world.js';

// The plan: each square is 2 x 2 grains (8 px). # hull, . inside, D door (miners pass, nothing else does).
export const SQ = 2;
export const PLAN = [
  '#####DD###################',
  '#####DD###################',
  '##......................##', // bridge
  '##......................##',
  '##......................##',
  '##......................##',
  '##......................##',
  '##......................##',
  '##......................##',
  '##......................##',
  '###################..#####',
  '##......................##', // airlock
  '##......................##',
  '##......................##',
  '##......................##',
  'DD......................DD',
  'DD......................DD',
  'DD......................DD',
  'DD......................DD',
  '#####..###################',
  '##..........##..........##', // reactor | coolant
  '##..........##..........##',
  '##..........##..........##',
  '##..........##..........##',
  '##......................##',
  '##......................##',
  '##......................##',
  '##......................##',
  '###################..#####',
  '##......................##', // drill deck
  '##......................##',
  '##......................##',
  '##......................##',
  '##......................##',
  '##......................##',
  '##......................##',
  '##......................##',
  '##########################',
  '##########################',
];
export const RW = PLAN[0].length * SQ, RH = PLAN.length * SQ; // the hull, in grains
export const BIT = 6;                                         // the drill head hangs this many grains under the hull
const sq = n => n * SQ * CELL;                                // plan squares to px
// ladders: [left square, top square, bottom square, the top is a floor to stand on]
const LADDERS = [[5, 0, 10, 1], [19, 10, 19, 1], [5, 19, 28, 1], [19, 28, 37, 1]];
// rooms: [name, top square, bottom square (its floor), left square, right square]
export const ROOMS = [
  { id: 'bridge', name: 'Bridge', r: [2, 10, 2, 24] },
  { id: 'airlock', name: 'Airlock', r: [11, 19, 2, 24] },
  { id: 'reactor', name: 'Reactor', r: [20, 28, 2, 12] },
  { id: 'coolant', name: 'Coolant', r: [20, 28, 14, 24] },
  { id: 'drill', name: 'Drill deck', r: [29, 37, 2, 24] },
];
// things to use: x is the middle (px from the hull's left), y the floor it stands on (px from the hull's top)
export const STATIONS = {
  throttle: { room: 'bridge', x: sq(9.5), y: sq(10), w: 26, label: 'Drill throttle' },
  screen: { room: 'bridge', x: sq(13.5), y: sq(10), w: 30, label: 'Hub screen' },
  chute: { room: 'airlock', x: sq(14.5), y: sq(19), w: 40, label: 'Ore chute' },
  locker: { room: 'airlock', x: sq(22.4), y: sq(19), w: 22, label: 'Tool locker' },
  breaker: { room: 'reactor', x: sq(3.5), y: sq(28), w: 22, label: 'Breaker' },
  reactor: { room: 'reactor', x: sq(9), y: sq(28), w: 34, label: 'Reactor' },
  valve: { room: 'coolant', x: sq(23), y: sq(28), w: 22, label: 'Coolant valve' },
  motor: { room: 'drill', x: sq(13), y: sq(37), w: 44, label: 'Drill motor' },
};
export const LAMPS = [[sq(8), sq(2.6)], [sq(18), sq(2.6)], [sq(8), sq(11.6)], [sq(18), sq(11.6)], [sq(7), sq(20.6)], [sq(19), sq(20.6)], [sq(8), sq(29.6)], [sq(18), sq(29.6)]];
export const DOORS = [{ id: 'top', x: sq(6), y: 0 }, { id: 'left', x: sq(1), y: sq(17) }, { id: 'right', x: sq(25), y: sq(17) }]; // where air lines clip on

// ---------- the numbers ----------
export const TUNE = {
  work: [0, 46, 84],          // grinding a second at each throttle (a grain of regolith takes 2, rock 4)
  lower: 14,                  // px a second through open air
  burn: [1 / 1100, 1 / 330, 1 / 185], // fuel a second: idling, slow, full
  orePerFuel: 0.05,           // one ore chunk stoked
  grindPer: { ore: 4, ice: 2, shard: 2 }, // the drill wastes most of what it grinds: a burner gets this many times more out of a vein
  heatDrill: [0, 0.011, 0.027], heatIdle: 0.0022, coolPassive: 0.006, coolLoop: 0.015, coolUse: 0.0032,
  flushHeat: 0.34, flushCool: 0.12, icePerCool: 0.07,
  airMake: 0.03, airPerMiner: 0.003, airPerBreach: 0.006,
  jam: [0, 0.011, 0.03], jamKicks: 3, trip: 0.0045,
  bite: 0.045, scram: 0.07, patch: 0.03,
  plug: 5600,                 // the crystal plug under the Glass's last hall: the drill's work to get through it (about two minutes slow, one at full)
  plugJam: 1.6,               // crystal jams the drill more often than rock does
};
const HARD = Uint8Array.from(MAT, m => m.solid ? (m.hard || (m.door ? 0 : 14)) : 0); // what the drill makes of each material

// the Glass's last hall coming apart while the drill is on the plug (the host's, in game.js): how often glass falls (seconds, by how far
// through the plug the drill is, the size of the crew and the planet's mood), the glint before it does, what it does where it lands
export const SHAT = {
  every: (prog, crew, mood) => (5.5 - 3 * prog) * (1 + 0.4 * mood) / (0.8 + 0.1 * Math.max(1, crew)),
  glint: 1.3, hull: 0.04, breach: 0.3, hurt: 0.35, shard: 0.3, down: 0.55, shaft: 0.35,
};
// the Furnace Gate (the Kiln's end; the host's, in game.js): the magma's rise in grains a second while the drill works on the gate and
// after it is through (the floor gone, it comes faster), how far up the chamber it can climb, the heat a second it puts into a hull
// that is sunk in it (all the way: less as less of it is), and how often a vent spits
export const FLOOD = { rise: 0.3, riseOut: 1.1, top: 40, hull: 0.03, spit: 0.7, wait: 4 };
export const DROP_T = 15; // seconds from the drop lever to the drop
export function createRig(cx, cy, stopCy, last = true) {
  return {
    cx, cy, cy0: cy, stopCy,            // where the hull's top-left grain is; where it started; where it stops
    last: last ? 1 : 0, drop: 0,       // is the heart under this layer; the drop to the next one: seconds left, 0 not started, -1 gone
    thr: 0,                            // throttle: 0 off, 1 slow, 2 full
    fuel: 0.7, ore: 4, heat: 0.15, cool: 0.7, air: 1, hull: 1,
    jam: 0, brk: 0, scram: 0,           // drill jammed (kicks left); breaker tripped; shut down from overheating
    work: 0, prog: 0, shards: 0, hauled: 0, done: 0, dead: 0,
    plug: 0,                           // work left in a crystal plug under the layer's floor (the Glass's last hall): the drill must get through it before the Rig is done
    held: 0,                           // the layer's guardian has hold of the hull: no drop until it is dealt with (the Queen: 1 a fight, 2 she wants feeding; the Warden: 7 a fight, 8 it wants its test passed; the Broodmother: 3 a fight, 4 she wants the rot cut out; the Ferryman: 5 a fight, 6 it wants its fare)
    breaches: [],                      // [id, side (-1 left, 1 right), y px from the hull's top]
    gr: {},                            // grains of ore, ice and crystal the drill has ground toward its next chunk
    nid: 1,
  };
}
export const rigPx = R => ({ x: R.cx * CELL, y: R.cy * CELL, w: RW * CELL, h: RH * CELL });
export const powered = R => R.fuel > 0;
export const lit = R => R.fuel > 0 && !R.brk;
export const drilling = R => R.fuel > 0 && R.thr > 0 && !R.jam && !R.scram && !R.done && !R.dead;
export const depthFrac = R => Math.min(1, (R.cy - R.cy0) / Math.max(1, R.stopCy - R.cy0));

// ---------- the hull in the world ----------
// Put the hull's grains in at R.cy (and take them out from where it was). Every machine does this the same way,
// so none of it goes over the network. Returns the box of grains touched, for the picture.
export function stampRig(w, R, fromCy = R.cy) {
  const x0 = R.cx, y0 = Math.min(fromCy, R.cy), y1 = Math.max(fromCy, R.cy) + RH + BIT;
  const put = (i, m, b) => { if (w.mat[i] !== m) setCell(w, i, m, true); else { w.dmg[i] = 0; w.stg[i] = 0; } w.back[i] = b; if (w.sent) w.sent[i] = m; };
  // where it was: an empty shaft. Under it: the space the drill head turns in
  for (let y = y0; y < y1 && y < CH - 8; y++) for (let x = 0; x < RW; x++) { const i = y * CW + x0 + x; put(i, M.AIR, w.back0[i]); }
  for (let j = 0; j < PLAN.length; j++) for (let k = 0; k < PLAN[j].length; k++) {
    const ch = PLAN[j][k], m = ch === '#' ? M.METAL : ch === 'D' ? M.DOOR : M.AIR;
    for (let a = 0; a < SQ; a++) for (let b = 0; b < SQ; b++) { const y = R.cy + j * SQ + a; if (y >= CH - 8) continue; put(y * CW + x0 + k * SQ + b, m, M.METAL); }
  }
  // ladders, as boxes in world px
  const px = R.cx * CELL, py = R.cy * CELL;
  w.rigLadders = LADDERS.map(([c, r0, r1, top]) => ({ x0: px + sq(c) + 2, x1: px + sq(c + 2) - 2, y0: py + sq(r0), y1: py + sq(r1), top: !!top }));
  w.ladders = w.rigLadders.concat(w.built || []); // the Rig's own, and the ones the crew built
  w.rig = { x: px, y: py, w: RW * CELL, h: RH * CELL };
  // wake the grains around it, so sand and water resting on the hull follow it down
  for (let y = Math.max(0, y0 - 16); y < Math.min(CH, y1 + 16); y += 12) for (let x = Math.max(0, x0 - 16); x < Math.min(CW, x0 + RW + 16); x += 12) w.awake[((y / 16) | 0) * Math.ceil(CW / 16) + ((x / 16) | 0)] = 6;
  return [x0, y0, x0 + RW - 1, Math.min(CH - 1, y1)];
}
export const stationPx = (R, id) => { const s = STATIONS[id]; return { x: R.cx * CELL + s.x, y: R.cy * CELL + s.y, w: s.w, id, label: s.label }; };
export const insideRig = (R, x, y) => { const p = rigPx(R); return x > p.x + 8 && x < p.x + p.w - 8 && y > p.y + 4 && y <= p.y + p.h - 12; };
export const roomAt = (R, x, y) => { if (!insideRig(R, x, y)) return null; const lx = (x - R.cx * CELL) / (SQ * CELL), ly = (y - 1 - R.cy * CELL) / (SQ * CELL); for (const room of ROOMS) { const [a, b, c, d] = room.r; if (ly >= a - 1 && ly < b && lx >= c && lx < d) return room; } return null; };
// is this spot in the space the drill head turns in
export const inBit = (R, x, y) => { const p = rigPx(R); return x > p.x && x < p.x + p.w && y > p.y + p.h && y <= p.y + p.h + BIT * CELL + 2; };

// ---------- the host's rules, every frame ----------
// env: { outside: miners breathing off the Rig's lines, crew, rnd }. Returns the things that happened, for POOP and the sounds.
export function stepRig(w, R, dt, env) {
  const ev = [], rnd = env.rnd || Math.random, T = TUNE, S = env.sk || {}, oc = env.oc ? 1 : 0; // S: what the crew's skills do to the Rig (skills.js); oc: the engineer's overclock is running
  if (R.dead) return ev;
  if (R.drop > 0) { const was = Math.ceil(R.drop); R.drop = Math.max(0, R.drop - dt); if (R.drop <= 0) { R.drop = -1; ev.push(['drop']); return ev; } if (Math.ceil(R.drop) !== was) ev.push(['count', Math.ceil(R.drop)]); }
  if (R.drop < 0) return ev;
  const on = R.fuel > 0;
  // fuel
  const burning = drilling(R) ? R.thr : 0;
  if (on) { R.fuel = Math.max(0, R.fuel - T.burn[burning] * dt * (0.7 + 0.15 * (env.crew || 1)) * (S.rigBurn || 1)); if (R.fuel <= 0) ev.push(['dark']); }
  // heat
  let heat = on ? T.heatIdle : 0;
  // the drill: grind the row under the head; when it's gone, the whole Rig drops a grain
  if (drilling(R)) {
    const row = R.cy + RH + BIT;
    if ((row >= R.stopCy + RH + BIT || row >= CH - 9) && R.plug > 0) { // on the floor, over the plug: grind it like the hardest rock, and the hall comes apart while it does
      if (R.plug >= TUNE.plug) ev.push(['plug']);
      const was = R.plug; R.plug = Math.max(0, R.plug - T.work[R.thr] * dt * (S.rigWork || 1) * (oc ? 1.5 : 1)); heat += T.heatDrill[R.thr] * (S.rigHeat || 1) * (oc ? 0.5 : 1);
      if (rnd() < T.jam[R.thr] * T.plugJam * dt * (S.rigJam || 1)) { R.jam = T.jamKicks; ev.push(['jam']); }
      if (R.thr === 2 && rnd() < T.trip * dt * (S.rigTrip || 1) && !R.brk) { R.brk = 1; ev.push(['trip']); }
      if (Math.floor(was / TUNE.plug * 4) !== Math.floor(R.plug / TUNE.plug * 4)) ev.push(['plugAt', R.plug / TUNE.plug]);
      if (R.plug <= 0) { R.done = 1; R.thr = 0; ev.push(['out']); ev.push(['done']); }
    }
    else if (row >= R.stopCy + RH + BIT || row >= CH - 9) { R.done = 1; R.thr = 0; ev.push(['done']); }
    else {
      let need = 0, hard = 0, n = 0; for (let x = 0; x < RW; x++) { const h = HARD[w.mat[row * CW + R.cx + x]]; need += h; if (h) { n++; if (h > hard) hard = h; } }
      if (!need) { R.prog += T.lower * dt; }
      else {
        R.work += T.work[R.thr] * dt * (S.rigWork || 1) * (oc ? 1.5 : 1); heat += T.heatDrill[R.thr] * (0.55 + 0.45 * Math.min(1, need / (RW * 3))) * (S.rigHeat || 1) * (oc ? 0.5 : 1);
        if (hard >= 5 && rnd() < T.jam[R.thr] * dt * (S.rigJam || 1)) { R.jam = T.jamKicks; ev.push(['jam']); }
        if (R.work >= need) { R.work = 0; R.prog += CELL; ev.push(['grind', row]); }
      }
      if (R.prog >= CELL && !R.jam) { R.prog -= CELL; ev.push(['down', row]); }
      if (R.thr === 2 && rnd() < T.trip * dt * (S.rigTrip || 1) && !R.brk) { R.brk = 1; ev.push(['trip']); }
    }
  }
  heat -= T.coolPassive;
  if (R.heat > 0.25 && R.cool > 0) { heat -= T.coolLoop; R.cool = Math.max(0, R.cool - T.coolUse * dt * (S.rigCool || 1)); if (R.cool <= 0) ev.push(['dry']); }
  R.heat = Math.max(0, Math.min(1, R.heat + heat * dt));
  if (R.heat >= 1 && !R.scram) { R.scram = 1; R.hull = Math.max(0, R.hull - T.scram); ev.push(['scram']); }
  if (R.scram && R.heat < 0.5) { R.scram = 0; ev.push(['cooled']); }
  // air
  const make = on && (!R.brk || S.airBrk) ? T.airMake : 0;
  if (S.hullFix && R.hull > 0 && R.hull < 1) R.hull = Math.min(1, R.hull + S.hullFix * dt);
  R.air = Math.max(0, Math.min(1, R.air + (make - T.airPerMiner * (env.outside || 0) - T.airPerBreach * R.breaches.length) * dt));
  if (R.hull <= 0) { R.dead = 1; R.thr = 0; ev.push(['dead']); }
  return ev;
}
// the drill ground a row away (host): clear it, and what was in it goes in the hopper
export function grindRow(w, R, row) {
  const got = { ore: 0, ice: 0, shard: 0 };
  for (let x = 0; x < RW; x++) { const i = row * CW + R.cx + x, m = w.mat[i]; if (!SOLID[m]) { if (m) setCell(w, i, M.AIR); continue; } const d = MAT[m].drop; if (d) { const need = MAT[m].per * TUNE.grindPer[d]; R.gr[d] = (R.gr[d] || 0) + 1; if (R.gr[d] >= need) { R.gr[d] -= need; got[d]++; } } setCell(w, i, M.AIR); }
  return got;
}

// ---------- what the crew does to it (host) ----------
export function deposit(R, got) { R.ore += got.ore || 0; R.hauled += got.ore || 0; R.shards += got.shard || 0; if (got.ice) R.cool = Math.min(1, R.cool + got.ice * TUNE.icePerCool); }
export function stoke(R) { if (R.ore <= 0 || R.fuel > 0.98) return false; R.ore--; R.fuel = Math.min(1, R.fuel + TUNE.orePerFuel); return true; }
export function flush(R) { if (R.cool < TUNE.flushCool * 0.5 || R.heat < 0.05) return false; R.cool = Math.max(0, R.cool - TUNE.flushCool); R.heat = Math.max(0, R.heat - TUNE.flushHeat); return true; }
export function resetBreaker(R) { if (!R.brk) return false; R.brk = 0; return true; }
export function setThrottle(R, n) { if (R.done || R.dead) return false; R.thr = Math.max(0, Math.min(2, n | 0)); return true; }
// the drop lever (the throttle, once the drill is on the layer's floor): pull it to start the count, pull it again to call it off
export function dropLever(R) { if (!R.done || R.last || R.dead || R.drop < 0 || R.held) return 0; if (R.drop > 0) { R.drop = 0; return 2; } R.drop = DROP_T; return 1; }
export function kickMotor(R) { if (!R.jam) return 0; R.jam--; return R.jam ? 1 : 2; } // 1: a kick landed, 2: that freed it
export function breach(R, side, y) { if (R.breaches.length >= 6) { R.hull = Math.max(0, R.hull - TUNE.bite); return null; } const b = [R.nid++, side, Math.max(24, Math.min(RH * CELL - 40, Math.round(y)))]; R.breaches.push(b); R.hull = Math.max(0, R.hull - TUNE.bite); return b; }
export function gnaw(R) { R.hull = Math.max(0, R.hull - TUNE.bite * 0.6); } // something is still chewing at a hole
export function patch(R, id) { const k = R.breaches.findIndex(b => b[0] === id); if (k < 0) return false; R.breaches.splice(k, 1); R.hull = Math.min(1, R.hull + TUNE.patch); return true; }
export const breachPx = (R, b) => ({ x: R.cx * CELL + (b[1] < 0 ? 16 : RW * CELL - 16), y: R.cy * CELL + b[2], id: b[0] });

// ---------- POOP's to-do list: what the Rig needs right now, worst first ----------
// Everyone works it out from the same numbers, so it never has to be sent. where: a station or a room to ping
export function todo(R) {
  const L = [], add = (id, sev, text, where) => L.push({ id, sev, text, where });
  if (R.dead) return L;
  if (R.done && !R.last) { if (R.drop) add('drop', 3, R.drop > 0 ? `Dropping in ${Math.ceil(R.drop)}. Get inside` : 'Dropping', 'bridge'); else if (R.held) add('held', 3, R.held === 7 ? 'The Warden has the hull clamped. Jackhammer or blast it to its knees, then hit its core, or get the engineer to rewire it' : R.held === 8 ? 'The Warden wants its test passed: a miner on every lit plate in its floor at once' : R.held === 5 ? 'The Ferryman is wrapped round the hull. Hit it outside, and hit its head when it comes in' : R.held === 6 ? 'The Ferryman has hold of the hull and wants its fare: ore in the hopper, paid at the drop lever' : R.held === 2 ? 'The Queen is sat on the hull and will not move. She is hungry: feed her ore, or fight her' : R.held === 3 ? 'The Broodmother has her roots round the hull. Burn the root she feeds from, then the next' : R.held === 4 ? 'The Broodmother has hold of the hull and is not angry. Burn the rot out of her: the black root, and no other' : 'The Queen has hold of the hull. No drop until she is dead', 'airlock'); else add('drop', 1, 'This layer is done. Get everyone aboard, then pull the drop lever', 'throttle'); for (const b of R.breaches) add('breach' + b[0], 3, 'Hull breach. Patch it', 'breach' + b[0]); return L; }
  if (!R.done && R.plug > 0 && R.cy >= R.stopCy) add('plug', 3, R.plug >= TUNE.plug ? 'We are on the plug. Run the drill and get us through before this place comes down' : `It is coming down around us. Keep the drill running: ${Math.floor((1 - R.plug / TUNE.plug) * 100)}% through the plug`, 'throttle');
  if (R.done) { add('heart', 1, 'We are through. Go down and kick the heart', 'drill'); return L; }
  if (R.scram) add('scram', 3, 'Overheated: the drill is shut down. Flush the coolant', 'valve');
  if (R.fuel <= 0) add('dark', 3, R.ore > 0 ? 'Reactor is out. Stoke it' : 'Reactor is out and the hopper is empty. Bring ore', R.ore > 0 ? 'reactor' : 'chute');
  for (const b of R.breaches) add('breach' + b[0], 3, 'Hull breach. Patch it', 'breach' + b[0]);
  if (R.jam) add('jam', 2, `Drill is jammed. Kick the motor${R.jam < TUNE.jamKicks ? ' again' : ''}`, 'motor');
  if (R.brk) add('brk', 2, 'Breaker tripped: no lights, no air. Reset it', 'breaker');
  if (R.heat > 0.72 && !R.scram) add('hot', R.heat > 0.88 ? 3 : 2, R.cool > 0.06 ? 'Running hot. Flush the coolant' : 'Running hot and the coolant is gone. Bring ice or slow down', R.cool > 0.06 ? 'valve' : 'throttle');
  if (R.fuel > 0 && R.fuel < 0.25) add('fuel', R.fuel < 0.1 ? 3 : 2, R.ore > 0 ? 'Fuel is low. Stoke the reactor' : 'Fuel is low and the hopper is empty. Bring ore', R.ore > 0 ? 'reactor' : 'chute');
  if (R.cool < 0.2 && R.heat <= 0.72) add('cool', 1, 'Coolant is low. Bring ice', 'chute');
  if (R.air < 0.3) add('air', R.air < 0.12 ? 3 : 2, 'Air tank is low. Get people inside', 'chute');
  if (R.hull < 0.35) add('hull', 2, 'The hull is in bad shape. Keep things off it', 'bridge');
  if (!R.thr && !R.scram && R.fuel > 0 && !R.jam) add('thr', 1, 'The drill is off. Start it at the throttle', 'throttle');
  L.sort((a, b) => b.sev - a.sev);
  return L;
}
// the worst state of each room, for the blueprint: 0 fine, 1 watch it, 2 trouble
export function roomState(R, id) {
  const br = R.breaches.length;
  switch (id) {
    case 'bridge': return R.dead ? 2 : !R.thr && !R.done ? 1 : 0;
    case 'airlock': return R.air < 0.12 ? 2 : R.air < 0.3 || br ? 1 : 0;
    case 'reactor': return R.fuel <= 0 || R.brk ? 2 : R.fuel < 0.25 ? 1 : 0;
    case 'coolant': return R.scram || R.heat > 0.88 ? 2 : R.heat > 0.72 || R.cool < 0.2 ? 1 : 0;
    case 'drill': return R.jam ? 2 : R.scram ? 1 : 0;
  }
  return 0;
}

// ---------- from one layer to the next ----------
// what the Rig takes with it: its stores and its hull. The drill has cooled over the camp night and the holes are patched
export const carryRig = R => ({ fuel: +R.fuel.toFixed(3), ore: R.ore, cool: +R.cool.toFixed(3), air: +Math.max(0.6, R.air).toFixed(3), hull: +Math.min(1, R.hull + 0.03 * R.breaches.length).toFixed(3), shards: R.shards, hauled: R.hauled });
export function applyCarry(R, c) { if (!c) return; for (const k of ['fuel', 'cool', 'air', 'hull']) if (typeof c[k] === 'number' && isFinite(c[k])) R[k] = Math.max(k === 'hull' ? 0.05 : 0, Math.min(1, c[k])); for (const k of ['ore', 'shards', 'hauled']) if (typeof c[k] === 'number' && isFinite(c[k])) R[k] = Math.max(0, Math.round(c[k])); R.heat = 0.15; }

// ---------- over the network: the numbers, small ----------
export const packRig = R => [R.cy, R.thr, Math.round(R.fuel * 1000), R.ore, Math.round(R.heat * 1000), Math.round(R.cool * 1000), Math.round(R.air * 1000), Math.round(R.hull * 1000), R.jam, R.brk, R.scram, R.shards, R.hauled, R.done, R.dead, R.breaches, Math.ceil(R.drop), R.held, Math.ceil(R.plug)];
export function unpackRig(R, a) { [, R.thr, R.fuel, R.ore, R.heat, R.cool, R.air, R.hull, R.jam, R.brk, R.scram, R.shards, R.hauled, R.done, R.dead, R.breaches, R.drop, R.held, R.plug] = a; R.drop = R.drop || 0; R.held = R.held || 0; R.plug = R.plug || 0; R.fuel /= 1000; R.heat /= 1000; R.cool /= 1000; R.air /= 1000; R.hull /= 1000; return a[0]; }
