// ---------- the world: a grid of 16 px tiles, made from the match seed, then dug, flooded and filled ----------
// Every machine builds the same world from the seed (integer hashes and plain arithmetic only, so every browser
// gets the same numbers). After that only the host changes it: digging, falling sand and flowing water.
// The host sends the tiles that changed; a late joiner gets every tile changed since the world was made.

export const TILE = 16, W = 200, H = 150, N = W * H;
export const M = { AIR: 0, DIRT: 1, ROCK: 2, BED: 3, SAND: 4, ORE: 5, CRYST: 6, ICE: 7, METAL: 8, HEART: 9 };
// hard: pickaxe hits to break (0: the pickaxe can't). snd: the sound a hit makes. drop: what breaking it leaves behind
export const MAT = [
  { n: 'air', solid: 0 },
  { n: 'regolith', solid: 1, hard: 2, snd: 'soft' },
  { n: 'rock', solid: 1, hard: 4, snd: 'rock' },
  { n: 'bedrock', solid: 1, hard: 0, snd: 'metal' },
  { n: 'sand', solid: 1, hard: 1, snd: 'soft', fall: 1 },
  { n: 'ore', solid: 1, hard: 4, snd: 'rock', drop: 'ore' },
  { n: 'crystal', solid: 1, hard: 5, snd: 'glass', drop: 'shard' },
  { n: 'ice', solid: 1, hard: 3, snd: 'glass' },
  { n: 'hull', solid: 1, hard: 0, snd: 'metal' },
  { n: 'heart', solid: 1, hard: 0, snd: 'flesh' },
];
export const NMAT = MAT.length;
export const SOLID = Uint8Array.from(MAT, m => m.solid);
export const FULL = 16; // water in a tile: 0..16

// ---------- deterministic noise ----------
export function rng(seed) { let a = seed >>> 0; return () => { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
export function hash(x, y, s = 0) { let h = (Math.imul(x, 374761393) + Math.imul(y, 668265263) + Math.imul(s, 982451653)) | 0; h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; }
export function vnoise(x, y, s) {
  const xi = Math.floor(x), yi = Math.floor(y), xf = x - xi, yf = y - yi;
  const a = hash(xi, yi, s), b = hash(xi + 1, yi, s), c = hash(xi, yi + 1, s), d = hash(xi + 1, yi + 1, s);
  const u = xf * xf * (3 - 2 * xf), v = yf * yf * (3 - 2 * yf);
  return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
}
const fbm = (x, y, s) => vnoise(x, y, s) * 0.65 + vnoise(x * 2.1, y * 2.1, s + 17) * 0.35;

// ---------- the world ----------
export function createWorld(seed) {
  const w = {
    seed: seed >>> 0, mat: new Uint8Array(N), back: new Uint8Array(N), water: new Uint8Array(N), dmg: new Uint8Array(N),
    changed: new Set(), // tiles changed since the host last sent them
    edited: new Set(),  // tiles changed since the world was made (what a late joiner needs)
    boulders: [], spawn: { x: 0, y: 0 }, heart: { x: 0, y: 0 }, beacon: { x: 0, y: 0 }, lamps: [], depth0: 0, tick: 0,
  };
  generate(w);
  // let the sand settle and the pools find their level before anyone arrives (same on every machine)
  for (let k = 0; k < 900; k++) step(w);
  w.edited.clear(); w.changed.clear();
  return w;
}
export const idx = (x, y) => y * W + x;
export const inside = (x, y) => x >= 0 && y >= 0 && x < W && y < H;
export const matAt = (w, x, y) => inside(x, y) ? w.mat[y * W + x] : M.BED;
export const solidAt = (w, x, y) => !inside(x, y) || SOLID[w.mat[y * W + x]] === 1;
// is the pixel (world px) inside a solid tile
export const solidPx = (w, px, py) => solidAt(w, Math.floor(px / TILE), Math.floor(py / TILE));
export const waterPx = (w, px, py) => { const x = Math.floor(px / TILE), y = Math.floor(py / TILE); return inside(x, y) ? w.water[y * W + x] : 0; };

function mark(w, i) { w.changed.add(i); w.edited.add(i); }
export function setTile(w, i, mat, water = w.water[i]) { w.mat[i] = mat; w.dmg[i] = 0; w.water[i] = SOLID[mat] ? 0 : water; mark(w, i); }

function generate(w) {
  const R = rng(w.seed), s = w.seed % 100003;
  const { mat, back, water } = w;
  const craterX = Math.floor(W / 2 + (R() - 0.5) * 50), ground = 16;
  const surf = new Int16Array(W);
  for (let x = 0; x < W; x++) {
    const bowl = Math.max(0, 9 - Math.abs(x - craterX) * 0.42);
    surf[x] = ground + Math.floor((vnoise(x * 0.07, 0.5, s) - 0.5) * 7 + bowl);
  }
  w.depth0 = ground;
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const i = y * W + x, d = y - surf[x];
    let m, b;
    if (d < 0) { m = M.AIR; b = 0; }
    else {
      const upper = d < 34;
      m = upper ? (vnoise(x * 0.08, y * 0.08, s + 1) > 0.7 ? M.ROCK : M.DIRT) : (vnoise(x * 0.07, y * 0.09, s + 2) > 0.74 ? M.DIRT : M.ROCK);
      b = m;
      if (m !== M.AIR && d < 62 && d > 2 && vnoise(x * 0.11, y * 0.13, s + 3) > 0.77) m = M.SAND;
      if (m === M.ROCK || m === M.DIRT) {
        const deep = Math.min(1, d / 120);
        if (vnoise(x * 0.19, y * 0.19, s + 4) > 0.8 - deep * 0.06) m = M.ORE;
        else if (d < 40 && vnoise(x * 0.12, y * 0.12, s + 5) > 0.82) m = M.ICE;
      }
      const cave = fbm(x * 0.05, y * 0.075, s + 6), thr = 0.63 - Math.min(d, 90) * 0.0011;
      if (d > 5 && cave > thr) m = M.AIR;
    }
    if (x < 2 || x >= W - 2 || y >= H - 2) { m = M.BED; b = M.BED; }
    mat[i] = m; back[i] = b;
  }
  // a winding shaft from the crater toward the bottom, in pieces: the gaps are for digging
  {
    let x = craterX + 14, y = surf[craterX] + 6;
    const goalY = H - 22;
    while (y < goalY) {
      const len = 6 + Math.floor(R() * 10), dx = R() < 0.5 ? -1 : 1, carve = R() < 0.62;
      for (let k = 0; k < len; k++) {
        if (R() < 0.55) y++; else x += dx;
        x = Math.max(6, Math.min(W - 7, x));
        if (carve) for (let j = -1; j <= 1; j++) for (let ii = -1; ii <= 1; ii++) { if (Math.abs(ii) + Math.abs(j) > 1 && R() < 0.5) continue; const xx = x + ii, yy = y + j; if (xx > 2 && xx < W - 3 && yy > 0 && yy < H - 3 && back[yy * W + xx]) mat[yy * W + xx] = M.AIR; }
      }
    }
  }
  // the heartbeat chamber, near the bottom
  {
    const hx = 30 + Math.floor(R() * (W - 60)), hy = H - 16;
    w.heart = { x: hx, y: hy };
    for (let y = hy - 10; y <= hy + 10; y++) for (let x = hx - 12; x <= hx + 12; x++) {
      if (!inside(x, y) || x < 2 || x >= W - 2 || y >= H - 2) continue;
      const dx = (x - hx) / 1.25, dy = y - hy, d = Math.sqrt(dx * dx + dy * dy), i = y * W + x;
      if (d < 7.2) { mat[i] = M.AIR; back[i] = M.ROCK; water[i] = 0; }
      else if (d < 9.2) { mat[i] = M.ROCK; back[i] = M.ROCK; }
      if (d < 2.3) mat[i] = M.HEART;
    }
    for (let x = hx - 8; x <= hx + 8; x++) { const i = (hy + 7) * W + x; if (inside(x, hy + 7)) mat[i] = M.ROCK; }
  }
  // crystals grow on deep cave walls
  for (let y = 1; y < H - 1; y++) for (let x = 1; x < W - 1; x++) {
    const i = y * W + x; if (mat[i] !== M.ROCK || y - surf[x] < 45) continue;
    const open = !mat[i - 1] || !mat[i + 1] || !mat[i - W] || !mat[i + W];
    if (open && vnoise(x * 0.33, y * 0.33, s + 7) > 0.68) mat[i] = M.CRYST;
  }
  // pools of water in cave floors
  for (let k = 0; k < 14; k++) {
    let x = 4 + Math.floor(R() * (W - 8)), y = surf[x] + 18 + Math.floor(R() * (H - surf[x] - 40));
    if (mat[y * W + x] !== M.AIR) continue;
    while (y < H - 3 && mat[(y + 1) * W + x] === M.AIR) y++;
    const level = y - Math.floor(R() * 3);
    const q = [y * W + x], seen = new Set(q); let n = 0;
    while (q.length && n < 120) {
      const i = q.shift(), yy = (i / W) | 0; if (mat[i] !== M.AIR || yy < level) continue;
      water[i] = FULL; n++;
      for (const j of [i - 1, i + 1, i + W, i - W]) if (!seen.has(j)) { seen.add(j); q.push(j); }
    }
  }
  // the wreck of the Lucky Strike, half buried at the bottom of the crater
  {
    const cx = craterX, sy = surf[cx], x0 = cx - 10, x1 = cx + 9, y0 = sy - 6, y1 = sy;
    for (let y = y0 - 8; y <= y1 + 2; y++) for (let x = x0 - 1; x <= x1 + 1; x++) {
      const i = y * W + x; if (!inside(x, y)) continue;
      if (y > y1) { if (!SOLID[mat[i]]) mat[i] = M.DIRT; if (!back[i]) back[i] = M.DIRT; continue; }
      if (y < y0) { mat[i] = M.AIR; water[i] = 0; continue; }
      const edge = y === y0 || y === y1 || x === x0 || x === x1;
      const torn = (y === y0 && x > cx + 2 && x < cx + 7) || (x === x1 && y > y0 + 1 && y < y1) || (y === y0 && x === x0);
      mat[i] = edge && !torn ? M.METAL : M.AIR; back[i] = M.METAL; water[i] = 0;
    }
    // a dented nose and a fin, for the silhouette
    for (let y = y0 + 1; y < y1; y++) { const i = y * W + x0 - 1; if (inside(x0 - 1, y) && y > y0 + 1) { mat[i] = M.METAL; back[i] = M.METAL; } }
    for (let k = 0; k < 4; k++) { const i = (y0 - 1 - k) * W + x0 + 2 + k; mat[i] = M.METAL; back[i] = 0; }
    w.spawn = { x: (cx - 3) * TILE, y: y1 * TILE };
    w.beacon = { x: (x0 + 2.5) * TILE, y: (y0 - 4) * TILE };
    w.lamps = [{ x: (cx - 6) * TILE, y: (y0 + 1.5) * TILE }, { x: (cx + 3) * TILE, y: (y0 + 1.5) * TILE }];
    // a ramp of rubble out of the torn side
    for (let k = 0; k < 6; k++) for (let j = 0; j <= k; j++) { const x = x1 + 1 + (5 - k), y = y1 - j; const i = y * W + x; if (inside(x, y) && j < 3 && mat[i] === M.AIR && back[i]) mat[i] = M.DIRT; }
  }
  // boulders sit on cave floors
  for (let y = 4; y < H - 3; y++) for (let x = 3; x < W - 3; x++) {
    const i = y * W + x;
    if (mat[i] !== M.AIR || water[i] || !back[i] || !SOLID[mat[i + W]] || mat[i - W] !== M.AIR || y - surf[x] < 8) continue;
    if (hash(x, y, s + 9) < 0.018) w.boulders.push({ x: (x + 0.5) * TILE, y: (y + 1) * TILE - 7 });
  }
  w.edited.clear(); w.changed.clear();
}

// ---------- the host's rules: falling sand and flowing water, 20 times a second ----------
// returns tiles a falling sand grain landed in (the host checks them for miners underneath)
export function step(w) {
  const { mat, water, dmg } = w; const t = ++w.tick, flip = t & 1, landed = [];
  for (let y = H - 3; y >= 1; y--) for (let k = 2; k < W - 2; k++) {
    const x = flip ? k : W - 1 - k, i = y * W + x, m = mat[i];
    if (m === M.SAND) {
      const b = i + W;
      if (!SOLID[mat[b]]) { const wb = water[b]; mat[b] = M.SAND; dmg[b] = 0; water[b] = 0; mat[i] = M.AIR; dmg[i] = 0; water[i] = Math.min(FULL, water[i] + wb); mark(w, i); mark(w, b); landed.push(b); continue; }
      const sd = ((x + y + t) & 1) ? 1 : -1;
      for (const d of [sd, -sd]) if (!SOLID[mat[i + d]] && !SOLID[mat[b + d]]) { const j = b + d, wj = water[j]; mat[j] = M.SAND; dmg[j] = 0; water[j] = 0; mat[i] = M.AIR; dmg[i] = 0; water[i] = Math.min(FULL, water[i] + wj); mark(w, i); mark(w, j); landed.push(j); break; }
      continue;
    }
    let v = water[i]; if (!v || SOLID[m]) continue;
    const v0 = v, b = i + W;
    if (!SOLID[mat[b]] && water[b] < FULL) { const f = Math.min(v, FULL - water[b]); water[b] += f; v -= f; mark(w, b); }
    if (v > 1) {
      const sd = ((x * 7 + t) & 1) ? 1 : -1;
      for (const d of [sd, -sd]) {
        const n = i + d; if (SOLID[mat[n]]) continue; const wn = water[n];
        if (v - wn >= 2) { const f = Math.max(1, ((v - wn) / 3) | 0); water[n] += f; v -= f; mark(w, n); }
      }
    }
    // thin films dry up, so a spilled pool settles instead of creeping forever
    if (v === 1 && SOLID[mat[b]] | (water[b] === FULL) && hash(x, y, t) < 0.06) v = 0;
    if (v !== v0) { water[i] = v; mark(w, i); }
  }
  return landed;
}

// a pickaxe hit (host only). Returns { res: 'hit' | 'break' | 'bounce', m }
export function hit(w, i, power = 1) {
  const m = w.mat[i], d = MAT[m];
  if (!d || !d.solid || !d.hard) return { res: 'bounce', m };
  w.dmg[i] = Math.min(255, w.dmg[i] + power);
  if (w.dmg[i] >= d.hard) { w.mat[i] = M.AIR; w.dmg[i] = 0; mark(w, i); return { res: 'break', m }; }
  mark(w, i); return { res: 'hit', m };
}
// the crack stage a tile shows: 0 none .. 3 nearly broken
export const crack = (w, i) => { const d = MAT[w.mat[i]]; return d && d.hard ? Math.min(3, Math.ceil((w.dmg[i] / d.hard) * 3)) : 0; };

// ---------- over the network ----------
// [i, mat, dmg, water, ...] for the given tiles
export function pack(w, set) { const out = []; for (const i of set) out.push(i, w.mat[i], w.dmg[i], w.water[i]); return out; }
export function unpack(w, a) { const got = []; for (let k = 0; k + 3 < a.length; k += 4) { const i = a[k]; if (i < 0 || i >= N) continue; const was = w.mat[i]; w.mat[i] = a[k + 1]; w.dmg[i] = a[k + 2]; w.water[i] = a[k + 3]; got.push([i, was]); } return got; }
// a short fingerprint of the tiles: the tests check every machine has the same world
export function checksum(w) { let h = 2166136261; for (let i = 0; i < N; i++) { h = Math.imul(h ^ w.mat[i], 16777619); h = Math.imul(h ^ w.water[i], 16777619); } return (h >>> 0).toString(16); }
