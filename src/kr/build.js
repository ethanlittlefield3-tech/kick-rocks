// ---------- building: what the crew puts up in the caves ----------
// Ladders, braces, lamps and air pods, paid for out of the pack on the spot. A brace is real grains (a steel beam
// that holds a roof and takes weight); the rest are "things": small records the host keeps and sends to everyone.
// The miner's machine works out where a piece would go to draw its ghost; the host works it out again before
// it builds, so the two never disagree about what was allowed.
import { CELL, CW, CH, M, setCell, solidPx } from './world.js';

// cost: [ore, ice, crystal] out of the builder's pack. max: how many a cave can take
export const BUILDS = [
  { id: 'ladder', name: 'Ladder', cost: [1, 0, 0], max: 40, blurb: 'stands on the ground or on another ladder' },
  { id: 'brace', name: 'Brace', cost: [1, 0, 0], max: 30, blurb: 'a steel beam: props a roof, bridges a gap' },
  { id: 'lamp', name: 'Lamp', cost: [0, 0, 1], max: 30, blurb: 'sticks to rock; mites go for it before they go for you' },
  { id: 'pod', name: 'Air pod', cost: [2, 1, 0], max: 6, blurb: 'about a minute of air, away from the Rig' },
];
export const B = { ladder: 0, brace: 1, lamp: 2, pod: 3 };
export const costText = c => [c[0] && `${c[0]} ore`, c[1] && `${c[1]} ice`, c[2] && `${c[2]} crystal`].filter(Boolean).join(' + ');
export const canPay = (pack, c) => pack[0] >= c[0] && pack[1] >= c[1] && pack[2] >= c[2];
// what a piece costs this builder: the engineer's skills make ladders and braces free (1), then lamps too and a pod cheaper (2)
export const costOf = (def, lvl = 0) => lvl >= 1 && (def.id === 'ladder' || def.id === 'brace') ? [0, 0, 0] : lvl >= 2 && def.id === 'lamp' ? [0, 0, 0] : lvl >= 2 && def.id === 'pod' ? [1, 1, 0] : def.cost;
export const costWord = c => costText(c) || 'free';
export const REACH = 44, LADDER_H = 40, POST_MAX = 72, POD_R = 48, POD_AIR = 100;

const free = m => m === M.AIR || m === M.WATER;
// the top of the first solid thing at or below (x, y), within max px (-1: none)
const floorAt = (w, x, y, max) => { for (let q = 0; q <= max; q += 2) if (solidPx(w, x, y + q)) return Math.floor((y + q) / CELL) * CELL; return -1; };
// the underside of the first solid thing at or above (x, y)
const roofAt = (w, x, y, max) => { for (let q = 0; q <= max; q += 2) if (solidPx(w, x, y - q)) return (Math.floor((y - q) / CELL) + 1) * CELL; return -1; };
// is there rock close enough for a lamp to stick to (a ring of probes closer together than a grain is wide)
const stuck = (w, x, y) => { for (let dy = -6; dy <= 6; dy += 3) for (let dx = -6; dx <= 6; dx += 3) if (solidPx(w, x + dx, y + dy)) return true; return false; };
const onRig = (w, x0, y0, x1, y1) => { const r = w.rig; return !!r && x1 > r.x - 4 && x0 < r.x + r.w + 4 && y1 > r.y - 4 && y0 < r.y + r.h + 30; };

// Where piece k would go for a miner whose chest is at (cx, cy), aiming along (ax, ay).
// Answers { k, ok, why, x, y, a, b }: a thing's numbers, whether it can be built, and if not, why not.
// bodies: [[id, x, y]] of miners a brace must not be built through. reach: how far out (a mouse puts it under the pointer).
export function plan(w, things, k, cx, cy, ax, ay, bodies = [], reach = REACH) {
  // out along the aim to arm's length (or the pointer), stopping short of the rock
  reach = Math.max(8, Math.min(REACH, +reach || 0));
  let d = 0; while (d + 3 <= reach && !solidPx(w, cx + ax * (d + 3), cy + ay * (d + 3))) d += 3;
  const px = cx + ax * d, py = cy + ay * d, P = { k, ok: false, why: '', x: Math.round(px), y: Math.round(py), a: 0, b: 0 };
  let n = 0; for (const T of things.values()) if (T.k === k) n++;
  const no = why => { P.why = why; return P; };
  if (k === B.ladder) {
    let x = Math.round((px - 8) / CELL) * CELL, bottom = -1;
    for (const T of things.values()) if (T.k === k && Math.abs(T.x - x) <= 10 && py <= T.y + 10 && py > T.y - 34) { x = T.x; bottom = T.y; break; } // on top of one that's there
    if (bottom < 0) { // slide it off the wall, so its whole width stands in the open
      for (let q = 0; q < 4 && solidPx(w, x + 14, py); q++) x -= CELL; for (let q = 0; q < 4 && solidPx(w, x + 1, py); q++) x += CELL;
      bottom = floorAt(w, x + 8, py, 56);
    }
    P.x = x; P.a = LADDER_H; P.y = (bottom < 0 ? Math.round(py) + 12 : bottom) - LADDER_H;
    if (n >= BUILDS[k].max) return no('This cave has all the ladders it can take');
    if (bottom < 0) return no('A ladder stands on the ground or on another ladder');
    const top = roofAt(w, x + 8, bottom - 4, LADDER_H - 4), h = top < 0 ? LADDER_H : bottom - top;
    P.y = bottom - h; P.a = h;
    if (h < 16) return no('No room for a ladder here');
    if (onRig(w, x, P.y, x + 16, bottom)) return no('Not on the Rig');
    P.ok = true; return P;
  }
  if (k === B.brace) {
    // a beam up to 8 grains wide, as much of it as fits between the walls
    const gy = Math.max(2, Math.min(CH - 12, Math.floor(py / CELL))), gc = Math.max(6, Math.min(CW - 7, Math.floor(px / CELL))), row = gy * CW;
    let L = gc, R = gc; if (!free(w.mat[row + gc])) { P.x = (gc - 3) * CELL; P.y = gy * CELL; P.a = 8; return no('No room for a beam here'); }
    while (gc - L < 4 && free(w.mat[row + L - 1])) L--; while (R - gc < 3 && free(w.mat[row + R + 1])) R++;
    const cells = R - L + 1, y = gy * CELL; P.x = L * CELL; P.y = y; P.a = cells;
    // a post under each end, if the floor is near enough
    const fl = floorAt(w, (L + 0.5) * CELL, y + CELL, POST_MAX), fr = floorAt(w, (R + 0.5) * CELL, y + CELL, POST_MAX), pl = fl < 0 ? 0 : fl - y - CELL, pr = fr < 0 ? 0 : fr - y - CELL;
    P.b = pl + pr * 256;
    if (n >= BUILDS[k].max) return no('This cave has all the braces it can take');
    if (cells < 3) return no('No room for a beam here');
    let held = pl > 0 || pr > 0 || solidPx(w, (L - 0.5) * CELL, y + 2) || solidPx(w, (R + 1.5) * CELL, y + 2);
    for (let x = L; x <= R && !held; x++) if (solidPx(w, (x + 0.5) * CELL, y - 2)) held = true;
    if (!held) return no('A brace needs rock at one end, a roof over it, or a floor for its posts');
    if (onRig(w, L * CELL, y, (R + 1) * CELL, y + CELL)) return no('Not on the Rig');
    for (const [, bx, by] of bodies) if (bx + 6 > L * CELL && bx - 6 < (R + 1) * CELL && y + CELL > by - 27 && y < by) return no('Someone is standing there');
    P.ok = true; return P;
  }
  if (k === B.lamp) {
    if (n >= BUILDS[k].max) return no('This cave has all the lamps it can take');
    if (!stuck(w, P.x, P.y)) return no('A lamp needs rock to stick to');
    if (onRig(w, px - 4, py - 4, px + 4, py + 4)) return no('Not on the Rig');
    P.ok = true; return P;
  }
  if (k === B.pod) {
    const fy = floorAt(w, px, py, 40); P.a = POD_AIR; if (fy >= 0) P.y = fy;
    if (n >= BUILDS[k].max) return no('This cave has all the air pods it can take');
    if (fy < 0) return no('An air pod stands on the ground');
    if (onRig(w, px - 8, fy - 22, px + 8, fy)) return no('Not on the Rig');
    P.ok = true; return P;
  }
  return no('');
}

// host: put the planned piece in the world. Answers the new thing
export function apply(w, things, P, id) {
  const T = { id, k: P.k, x: P.x, y: P.y, a: P.a, b: P.b };
  if (P.k === B.brace) { const gy = Math.round(P.y / CELL), gx = Math.round(P.x / CELL); for (let i = 0; i < P.a; i++) if (free(w.mat[gy * CW + gx + i])) setCell(w, gy * CW + gx + i, M.BRACE); }
  things.set(id, T); return T;
}
// host, now and then: a piece whose rock is gone goes with it. Answers true if anything went
export function tidy(w, things) {
  let gone = false;
  for (const T of [...things.values()]) {
    let keep = true;
    if (T.k === B.brace) { const gy = Math.round(T.y / CELL), gx = Math.round(T.x / CELL); keep = false; for (let i = 0; i < T.a; i++) if (w.mat[gy * CW + gx + i] === M.BRACE) { keep = true; break; } }
    else if (T.k === B.lamp) keep = stuck(w, T.x, T.y);
    else if (T.k === B.pod) keep = solidPx(w, T.x, T.y + 2);
    if (!keep) { things.delete(T.id); gone = true; }
  }
  return gone;
}
// host: a blast takes ladders, lamps and pods near it (the blast itself deals with a brace's grains)
export function wreck(things, x, y, r) {
  let gone = false;
  for (const T of [...things.values()]) { if (T.k === B.brace) continue; const tx = T.k === B.ladder ? T.x + 8 : T.x, ty = T.k === B.ladder ? T.y + T.a / 2 : T.k === B.pod ? T.y - 10 : T.y; if (Math.hypot(tx - x, ty - y) < r + (T.k === B.ladder ? 14 : 4)) { things.delete(T.id); gone = true; } }
  return gone;
}
// host: the Rig came down on top of it
export function crush(w, things) {
  const r = w.rig; if (!r) return false; let gone = false;
  for (const T of [...things.values()]) { const x0 = T.k === B.ladder || T.k === B.brace ? T.x : T.x - 6, x1 = T.k === B.ladder ? T.x + 16 : T.k === B.brace ? T.x + T.a * CELL : T.x + 6, y0 = T.k === B.pod ? T.y - 20 : T.y, y1 = T.k === B.ladder ? T.y + T.a : T.y + 6; if (x1 > r.x && x0 < r.x + r.w && y1 > r.y && y0 < r.y + r.h + 26) { things.delete(T.id); gone = true; } }
  return gone;
}
export const ladderBoxes = things => { const L = []; for (const T of things.values()) if (T.k === B.ladder) L.push({ x0: T.x + 2, x1: T.x + 14, y0: T.y, y1: T.y + T.a, top: true }); return L; };
export const packThings = things => [...things.values()].map(T => [T.id, T.k, T.x, T.y, T.a, T.b]);
export function unpackThings(a) { const m = new Map(); if (Array.isArray(a)) for (const [id, k, x, y, p, q] of a) if (BUILDS[k]) m.set(id, { id, k, x, y, a: p, b: q }); return m; }
