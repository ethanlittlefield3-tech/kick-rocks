// ---------- the tool belt: seven mining tools besides the burner, and what the host makes of each ----------
// A miner carries the burner (the hand laser: its id is still 'pick') and two tools from the locker in the airlock. Every one of them digs, fights and
// builds a little differently, and the world does most of the hurting: a tool never hurts a crewmate, a blast,
// a cave-in or a flood hurts whoever is standing there.
// The miner's own machine decides when a tool fires (heat, battery, what's left on the belt) and sends
// { t: 'tool', k, x, y, a }; the host changes the grains and the loose things.
import { CELL, CW, CH, M, setCell, bite, blast, cutDisc, caveIn, solidPx, bodyPx } from './world.js';
import * as RIG from './rig.js';

// in the order of the art's TOOL_IDS; a miner's state carries the index of the tool in their hands
export const TOOLS = {
  pick: { name: 'Burner', blurb: 'Always on you. A hand laser: hold it and the rock in front of you burns away.' },
  jack: { name: 'Jackhammer', blurb: 'Chews a narrow hole fast and stuns what it hits. Runs hot.' },
  charge: { name: 'Charges', blurb: 'Three sticks. Throw one and get clear: it takes bedrock, and you.', ammo: 3, unit: '' },
  lance: { name: 'Drill lance', blurb: 'Bores a long thin hole, through whatever is standing in it.' },
  cutter: { name: 'Plasma cutter', blurb: 'A short beam. Cuts crystal like dirt, melts ice, welds hull. Battery.' },
  grapple: { name: 'Grapple', blurb: 'Hook rock and reel in. Hook a loose thing, or a friend, and yank.' },
  foam: { name: 'Foam gun', blurb: 'Sprays foam that sets hard: plugs, steps, bridges, stuck creatures.', ammo: 40, unit: '' },
  launcher: { name: 'Ore launcher', blurb: 'Fires chunks out of your pack. Feed the drill from across the cave.' },
  // the gadgets (unlocks.js): won from the guardians, kept between descents, on the rack once unlocked
  flare: { name: 'Flare gun', blurb: 'Fires a flare that sticks where it lands and burns bright for a long while. Everything hungry comes to look.', ammo: 5, unit: '', gadget: 1 },
  pod: { name: 'Spore lobber', blurb: 'Lobs a pod that bursts into a spore cloud. Creatures in it reel blind; so would you.', ammo: 3, unit: '', gadget: 1 },
  fork: { name: 'Tuning fork', blurb: 'Rings a note that shatters crystal in front of you and leaves anything alive there ringing too.', gadget: 1 },
  prod: { name: 'Arc prod', blurb: 'A shock up close. Touch it to water and the whole pool lights up with whatever swims in it. Battery.', gadget: 1 },
  cryo: { name: 'Cryo gun', blurb: 'Sprays cold: water freezes, lava sets to rock, creatures stiffen and stop.', ammo: 30, unit: '', gadget: 1 },
  kit: { name: 'Turret kit', blurb: 'Sets down a little turret of the Works\' own make that shoots creatures for a minute. Two kits.', ammo: 2, unit: '', gadget: 1 },
};
export const DEFAULT_BELT = ['jack', 'charge'];
export const fullAmmo = () => ({ charge: TOOLS.charge.ammo, foam: TOOLS.foam.ammo, flare: TOOLS.flare.ammo, pod: TOOLS.pod.ammo, cryo: TOOLS.cryo.ammo, kit: TOOLS.kit.ammo });
export const REACH = 30;          // how far a jackhammer reaches from the chest
export const CUT_REACH = 48, LANCE_START = 34, LANCE_LEN = 64, HOOK_RANGE = 190, BLAST_R = 40;
const r1 = v => Math.round(v * 10) / 10;

// c (the game's side of it): { w, R, ents, isCrit(E), spawn(k, x, y, vx, vy), remove(E), fx(m), after(from, r, x, y, ax, ay),
//   hit(by, ax, ay, bx, by, reach, dmg, vx, vy, stun), kill(E, by), bodies(): [[id, x, y]], pos(id), hurt(id, a, why),
//   shove(id, vx, vy), packOf(id), setPack(id, p), wreck(x, y, r), poop(k, id, must), sendRig(), mod(id): that miner's skills,
//   queenHit(E, by, dmg, kind), queenFoam(E): the Queen's own rules for being hit and foamed }
export function createTools(c) {
  const T = {};
  // how far a point is from a creature. The Queen is long: 54 px of her count as her middle
  const far = (o, x, y) => Math.hypot(o.k === 'queen' ? Math.max(0, Math.abs(o.x - x) - 27) : o.x - x, o.y - y);
  const tell = (r, x, y, by, j) => c.fx({ k: 'bite', x: r1(x), y: r1(y), m: r.m, n: r.n, b: r.bounce ? 1 : 0, f: r.fell, by, j });

  // a tool was used. Where the miner says they are has to be near where the host thinks they are.
  // Answers true if it did something (bit rock, hit something alive, threw, fired, caught): those are the uses mastery counts
  const shots = {}, foams = []; // (foams: where foam was laid lately and by whom, for a charge packed with a crewmate's foam)
  T.use = (from, m) => {
    const s = c.pos(from); if (!s || !isFinite(m.x) || !isFinite(m.y) || !isFinite(m.a)) return;
    const cx = s.x, cy = s.y - 13, w = c.w, ax = Math.cos(m.a), ay = Math.sin(m.a), sk = c.mod(from);
    if (Math.hypot(m.x - cx, m.y - cy) > 80) return;
    // where something thrown or fired leaves the hands: out along the aim, but never inside the rock
    const muzzle = far => { let d = 0; while (d + 3 <= far && !solidPx(w, cx + ax * (d + 3), cy + ay * (d + 3))) d += 3; return [cx + ax * d, cy + ay * d]; };
    switch (m.k) {
      case 'jack': { // quick narrow bites, and anything alive in front of it is rattled silly
        const back = Math.min(REACH, Math.hypot(m.x - cx, m.y - cy));
        const r = bite(w, m.x, m.y, ax, ay, 8, 7, 1.5 * sk.jack, back); tell(r, m.x, m.y, from, 1); c.after(from, r, m.x, m.y, ax, ay);
        const n = c.hit(from, cx, cy, cx + ax * (REACH + 6), cy + ay * (REACH + 6), 6, 0.4, ax * 220, -120, 1.5, 'jack');
        return r.hit > 0 || n > 0; // (hit: grains it worked on, broken or not. A hammer on the hull or the air teaches nothing)
      }
      case 'lance': { // from the first rock along the aim, a bore as long as the lance; it goes through creatures on the way
        let d0 = -1; for (let d = 2; d <= LANCE_START; d += 2) if (bodyPx(w, cx + ax * d, cy + ay * d)) { d0 = d; break; }
        const len = LANCE_LEN * sk.lance, reach = d0 < 0 ? LANCE_START + 12 : d0 + len;
        if (d0 >= 0) { const tx = cx + ax * reach, ty = cy + ay * reach, r = bite(w, tx, ty, ax, ay, 5, 5, 2.2, len); tell(r, cx + ax * (d0 + 8), cy + ay * (d0 + 8), from, 1); c.after(from, r, tx, ty, ax, ay); }
        const n = c.hit(from, cx, cy, cx + ax * reach, cy + ay * reach, 5, 2, ax * 160, -60, 1, 'lance');
        c.fx({ k: 'lance', x: r1(cx), y: r1(cy), a: m.a, l: Math.round(reach), by: from });
        return d0 >= 0 || n > 0;
      }
      case 'cut': { // the beam stops at the first solid thing: it cuts there, and burns anything alive along the way
        let d0 = -1, cut = 0; for (let d = 4; d <= CUT_REACH; d += 2) if (solidPx(w, cx + ax * d, cy + ay * d)) { d0 = d; break; }
        if (d0 >= 0) { const hx = cx + ax * (d0 + 2), hy = cy + ay * (d0 + 2), r = cutDisc(w, hx, hy, 6 * sk.cutR, 0.34); cut = r.hit; if (r.n) { tell(r, hx, hy, from, 2); c.after(from, r, hx, hy, ax, ay); if (r.melted) c.fx({ k: 'melt', x: r1(hx), y: r1(hy) }); } }
        const end = d0 < 0 ? CUT_REACH : d0, n = c.hit(from, cx, cy, cx + ax * end, cy + ay * end, 4, 0.5, ax * 40, -20, 0.3, 'cut');
        return cut > 0 || n > 0;
      }
      case 'charge': { // thrown; it sticks to the first thing it touches
        let n = 0; for (const E of c.ents.values()) if (E.k === 'charge') n++; if (n >= 12) return;
        const E = c.spawn('charge', ...muzzle(10), ax * 270 * sk.toss, ay * 270 * sk.toss - 70); E.fuse = 2.6; E.by = from;
        return true;
      }
      case 'foam': {
        let n = 0; for (const E of c.ents.values()) if (E.k === 'foam') n++; if (n >= 40) return;
        const E = c.spawn('foam', ...muzzle(12), ax * 330, ay * 330 - 20); E.life = 0.55; E.by = from;
        return true;
      }
      case 'shot': { // a chunk out of the pack: ore first, then ice, then shards
        const p = c.packOf(from), slot = p[0] ? 0 : p[1] ? 1 : p[2] ? 2 : -1;
        if (slot < 0) { c.fx({ k: 'use', s: 'launcher', ok: 0, by: from, x: r1(cx), y: r1(cy) }); return; }
        // (a mastered launcher gives every fourth chunk back: the shot is fired, and the pack keeps what it was)
        const nth = shots[from] = (shots[from] || 0) + 1, free = sk.shotFree > 0 && nth % sk.shotFree === 0;
        if (!free) { p[slot]--; c.setPack(from, p); }
        const E = c.spawn(['ore', 'ice', 'shard'][slot], ...muzzle(12), ax * 560 * sk.shot, ay * 560 * sk.shot - 40); E.shot = from; E.kicked = from; E.plus = sk.shotDmg; E.lx = E.x; E.ly = E.y; if (free) E.free = 1;
        c.fx({ k: 'shot', x: r1(E.x), y: r1(E.y), by: from });
        return true;
      }
      case 'hook': { // the hook caught a loose thing or a crewmate: it comes to the miner. (Caught in rock, the miner goes to it by themselves: that is only told so that it counts)
        if (m.rock) return true;
        if (m.p != null) { const o = c.pos(m.p); if (!o || m.p === from) return; const dx = cx - o.x, dy = cy - (o.y - 13), d = Math.hypot(dx, dy); if (d > HOOK_RANGE * sk.hook + 40 || d < 4) return; c.shove(m.p, dx / d * 320 * sk.yank, Math.min(-120, dy / d * 320 * sk.yank - 110)); c.fx({ k: 'hook', x: r1(o.x), y: r1(o.y - 13), by: from }); return true; }
        const E = c.ents.get(m.e); if (!E || E.k === 'queen' || E.k === 'spore' || E.k === 'ember' || c.still(E)) return; const dx = cx - E.x, dy = cy - E.y, d = Math.hypot(dx, dy); if (d > HOOK_RANGE * sk.hook + 40 || d < 4) return;
        // (combo: a boulder a crewmate kicked no more than three seconds ago comes round faster and hits twice as hard)
        const swing = E.k === 'boulder' && E.kickBy != null && E.kickBy !== from && c.now() - E.kickT < 3 && c.combo('swing', E.kickBy, from, E.x, E.y); if (swing) { E.swing = 1; E.kickBy = null; }
        const sp = (E.k === 'boulder' ? 250 : 340) * sk.yank * (swing ? 1.5 : 1); E.vx = dx / d * sp; E.vy = dy / d * sp - 100; E.stuck = 0; E.kicked = from; if (c.isCrit(E)) { E.st = 2; E.t = 1.2 * sk.yank; }
        c.fx({ k: 'hook', x: r1(E.x), y: r1(E.y), by: from });
        return true;
      }
      default: return c.gadget ? c.gadget(from, m, cx, cy, ax, ay, sk, muzzle) : undefined; // (the gadgets: hostGadget in game.js)
    }
  };

  // ---- a charge in the world: it flies, sticks, blinks, and goes off ----
  T.stepCharge = (E, dt) => {
    const w = c.w; E.fuse -= dt;
    if (!E.stuck) {
      // (in steps of 3 px at most, like the foam: a frame's flight is longer than a thin wall is thick, and a charge went through one in five)
      E.vy = Math.min(E.vy + 600 * dt, 600); const dx = E.vx * dt, dy = E.vy * dt, n = Math.max(1, Math.ceil(Math.hypot(dx, dy) / 3));
      for (let k = 0; k < n; k++) { const nx = E.x + dx / n, ny = E.y + dy / n; if (solidPx(w, nx, ny)) { E.stuck = 1; E.vx = E.vy = 0; break; } E.x = nx; E.y = ny; }
    } else if (![[0, 5], [0, -5], [5, 0], [-5, 0], [4, 4], [-4, 4], [4, -4], [-4, -4]].some(([dx, dy]) => solidPx(w, E.x + dx, E.y + dy))) E.stuck = 0; // what it was stuck to is gone
    if (E.fuse <= 0) { // (big: the blaster's satchel. wide: a crewmate's shot set it off. And a crewmate's foam beside it packs the blast)
      let wide = E.wide || 1; const f = foams.find(f => f.by !== E.by && c.now() - f.t < 90 && Math.hypot(f.x - E.x, f.y - E.y) < 22);
      if (f && foamBy(E.x, E.y) && c.combo('packed', f.by, E.by, E.x, E.y)) wide *= 1.4;
      c.remove(E); T.boom(E.x, E.y, BLAST_R * c.mod(E.by).boom * (E.big ? 1.8 : 1) * wide, E.by);
    }
  };
  // is there foam, still, within three grains of here?
  const foamBy = (x, y) => { const w = c.w, gx = Math.floor(x / CELL), gy = Math.floor(y / CELL); for (let j = -3; j <= 3; j++) for (let i = -3; i <= 3; i++) if (w.mat[(gy + j) * CW + gx + i] === M.FOAM) return true; return false; };
  // a blast: a hole in the world, and everything near it is thrown, hurt or dead
  T.boom = (x, y, r, by) => {
    const w = c.w, R = c.R, res = blast(w, x, y, r), sk = c.mod(by);
    c.fx({ k: 'boom', x: r1(x), y: r1(y), r: Math.round(r), n: res.n, f: res.fell, by }); c.noise(x, y, 460);
    c.after(by, res, x, y, 0, -1, true); c.wreck(x, y, r);
    const reach = r * 2.2;
    for (const E of [...c.ents.values()]) {
      const dx = E.x - x, dy = E.y - y, d = far(E, x, y); if (d > reach) continue; const k = 1 - d / reach, q = Math.hypot(dx, dy) || 1;
      if (E.k === 'charge') { E.fuse = Math.min(E.fuse, 0.1 + Math.random() * 0.12); E.stuck = 0; } // one sets off the next
      if (E.k === 'spore') { c.burn(E); continue; } // fire is the one thing that clears spores
      if (E.k === 'queen') { c.queenHit(E, by, (d < r * 1.3 ? 6 : 2) * sk.boomDmg, 'boom'); continue; } // (too heavy to throw; her plates take half of it)
      if (c.still(E)) { c.broodHit(E, by, (d < r * 1.3 ? 6 : 2) * sk.boomDmg, 'boom'); continue; } // (the Broodmother and her bulbs: rooted)
      if (c.isCrit(E)) { if (E.shell > 0 && d >= r * 1.3) c.crack(E, by); else { E.hp -= (d < r * 1.3 ? 6 : 2) * sk.boomDmg * c.duck(E, by); if (E.hp <= 0) { c.kill(E, by, 'boom'); continue; } } E.st = 2; E.t = 1.5 * sk.boomStun; } // (the edge of a blast only takes a glass crawler's shell off)
      E.vx = (E.vx || 0) + dx / q * 420 * k; E.vy = (E.vy || 0) + dy / q * 420 * k - 140 * k;
    }
    for (const [id, bx, byy] of c.bodies()) {
      const dx = bx - x, dy = byy - 13 - y, d = Math.hypot(dx, dy), reach = r * 1.9; if (d > reach) continue; const k = 1 - d / reach, q = d || 1;
      c.hurt(id, d < r ? 1.2 : 0.75 * k, 'blast'); c.shove(id, dx / q * 380 * k, -170 * k + dy / q * 200 * k);
    }
    // the Rig doesn't like it either
    const p = RIG.rigPx(R), qx = Math.max(p.x, Math.min(p.x + p.w, x)), qy = Math.max(p.y, Math.min(p.y + p.h, y));
    if (Math.hypot(x - qx, y - qy) < r * 0.9 && !R.dead) { R.hull = Math.max(0, R.hull - 0.05); c.poop('blasthull', by, true); c.sendRig(); }
    else if (res.fell <= 60) c.poop('boom', by);
  };

  // ---- a gob of foam: where it lands it sets, in air and water only, and never around a miner ----
  T.stepFoam = (E, dt) => {
    const w = c.w; E.life -= dt; E.vy += 260 * dt;
    // in steps of 3 px at most: on a slow machine a frame's flight is longer than a thin wall is thick
    const dx = E.vx * dt, dy = E.vy * dt, n = Math.max(1, Math.ceil(Math.hypot(dx, dy) / 3)); let land = E.life <= 0;
    for (let k = 0; k < n && !land; k++) {
      const nx = E.x + dx / n, ny = E.y + dy / n; land = solidPx(w, nx, ny);
      if (!land) for (const o of c.ents.values()) if (c.isCrit(o) && far(o, nx, ny) < o.r + 4) { land = true; break; }
      if (!land) { E.x = nx; E.y = ny; }
    }
    if (!land) return;
    c.remove(E); T.splat(E.x, E.y, 7, E.by);
  };
  T.splat = (px, py, r, by) => {
    // (a mastered foam gun's gob sets as a flat step where a plain one sets as a blob: six grains by two, the grain the gob is in and the one over it,
    // so a gob on the floor is a step of 8 px, which boots take, and a gob on a wall is a ledge)
    const w = c.w, bodies = c.bodies(), sk = c.mod(by), step = sk.foamStep > 0, gx0 = Math.floor(px / CELL), gy0 = Math.floor(py / CELL); let n = 0;
    const x0 = Math.max(1, step ? gx0 - 3 : Math.floor((px - r) / CELL)), x1 = Math.min(CW - 2, step ? gx0 + 2 : Math.floor((px + r) / CELL)), y0 = Math.max(1, step ? gy0 - 1 : Math.floor((py - r) / CELL)), y1 = Math.min(CH - 2, step ? gy0 : Math.floor((py + r) / CELL));
    for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
      const gx = (x + 0.5) * CELL, gy = (y + 0.5) * CELL; if (!step && (gx - px) * (gx - px) + (gy - py) * (gy - py) > r * r) continue;
      const i = y * CW + x, m = w.mat[i]; if (m === M.LAVA) { setCell(w, i, M.ROCK); n++; continue; } if (m !== M.AIR && m !== M.WATER) continue; // (foam on lava sets it to rock: a bridge)
      if (bodies.some(([, bx, byy]) => Math.abs(gx - bx) < 8 && gy > byy - 29 && gy < byy + 2)) continue;
      setCell(w, i, M.FOAM); n++;
    }
    if (n && by != null) { foams.push({ x: px, y: py, by, t: c.now() }); if (foams.length > 60) foams.shift(); }
    // foam with nothing to hold on to falls apart
    if (n) caveIn(w, x0 - 2, y0 - 2, x1 + 2, y1 + 2, null);
    // anything alive in it is stuck for a while
    for (const E of c.ents.values()) if (c.isCrit(E) && far(E, px, py) < r + E.r + 4) { if (E.k === 'queen') { c.queenFoam(E); continue; } if (E.k === 'anti' && E.on != null) { E.on = null; E.st = 1; c.latch(); } /* (one riding a miner lets go: it hung where it was while its miner stayed slowed, and jumped back on afterwards) */ E.foam = 7 * sk.foamHold; E.foamBy = by; E.duck = 0; E.vx = E.vy = 0; } // (foamBy, duck: a crewmate who hurts it now has a sitting duck)
    c.fx({ k: 'foam', x: r1(px), y: r1(py), n });
  };
  // ---- a chunk fired from the launcher: while it's still fast it hurts what it hits ----
  // (a mastered launcher's free chunk is spent once it has hit or slowed: it crumbles, or the pack would fill itself)
  const spent = E => { E.shot = null; if (E.free) { c.remove(E); c.fx({ k: 'crumb', x: r1(E.x), y: r1(E.y) }); } };
  // (along the whole of the frame's flight, from where the chunk was last looked at: at 560 px a second a slow frame is 30 px long,
  // and a chunk that only looked at where the frame ended went through a rock-eater without touching it)
  const along = (o, E, r) => { const x0 = E.lx ?? E.x, y0 = E.ly ?? E.y, dx = E.x - x0, dy = E.y - y0, l2 = dx * dx + dy * dy, ox = o.k === 'queen' ? Math.max(o.x - 27, Math.min(o.x + 27, E.x)) : o.x; const u = l2 ? Math.max(0, Math.min(1, ((ox - x0) * dx + (o.y - y0) * dy) / l2)) : 0; return Math.hypot(ox - x0 - dx * u, o.y - y0 - dy * u) <= r; };
  // (a chunk is looked at while it is fast at the start of a frame: on a slow frame it can reach a charge or a creature and hit the wall
  // behind it, and the wall has slowed it before this looks along where it went. So the flight is looked along first, and only then is
  // a chunk the wall has slowed spent)
  T.stepShot = E => {
    const hit = (o, r) => along(o, E, r), seen = () => { E.lx = E.x; E.ly = E.y; };
    // (combo: a chunk that hits a charge sets it off there and then; a crewmate's charge, a third wider)
    for (const o of c.ents.values()) if (o.k === 'charge' && hit(o, E.r + 7)) { if (c.combo('skeet', o.by, E.shot, o.x, o.y)) o.wide = 1.33; o.fuse = 0; E.vx *= -0.25; E.vy = -90; spent(E); return; }
    for (const o of c.ents.values()) if (c.still(o) && hit(o, o.r + E.r + 3)) { E.vx *= -0.25; E.vy = -90; const by = E.shot; spent(E); c.broodHit(o, by, 1, 'shot'); return; }
    for (const o of c.ents.values()) {
      if (!c.isCrit(o) || !hit(o, o.r + E.r + 3)) continue;
      const by = E.shot, dmg = (E.k === 'shard' ? 3 : E.k === 'ore' ? 2 : 1) + (E.plus || 0); E.vx *= -0.25; E.vy = -90; spent(E);
      if (o.k === 'queen') { c.queenHit(o, by, dmg, 'shot'); return; }
      if (o.shell > 0) { c.clink(o, by); return; } // off a glass crawler's shell
      o.hp -= dmg * c.duck(o, by);
      if (o.hp <= 0) c.kill(o, by); else { o.vx = E.vx * -1.4; o.vy = -110; o.st = 2; o.t = 1; c.fx({ k: 'hitc', x: r1(o.x), y: r1(o.y), c: o.k }); }
      return;
    }
    if (Math.hypot(E.vx, E.vy) < 220) { spent(E); return; }
    seen();
  };
  return T;
}
