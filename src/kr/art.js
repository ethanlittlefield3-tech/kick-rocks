// ---------- art drawn in code: the rock textures and every sprite, with a height per pixel for the lighting ----------
// Each pixel stores a colour and, in alpha, how it is lit:
//   alpha 0: empty · up to 0.7: height (0 deep, 0.7 high), the light pass turns it into a normal · 0.75..1: glows by itself
import { hash, NMAT } from './world.js';
import { RELICS, RELIC_IDS } from './relics.js';

export const ENC = (h, e = 0) => e > 0 ? Math.round((0.75 + 0.25 * Math.min(1, e)) * 255) : Math.max(1, Math.round(Math.min(1, Math.max(0, h)) * 0.7 * 255));
const hx = c => { const n = parseInt(c.slice(1), 16); return [(n >> 16 & 255) / 255, (n >> 8 & 255) / 255, (n & 255) / 255]; };
const clamp = (v, a = 0, b = 1) => v < a ? a : v > b ? b : v;
const wrap = (v, p) => ((v % p) + p) % p;
const hp = (x, y, s, p) => hash(wrap(x, p), wrap(y, p), s);
// value noise that repeats every p lattice steps, so a 128 px texture tiles with no seams
function vnp(x, y, s, p) {
  const xi = Math.floor(x), yi = Math.floor(y), xf = x - xi, yf = y - yi;
  const a = hp(xi, yi, s, p), b = hp(xi + 1, yi, s, p), c = hp(xi, yi + 1, s, p), d = hp(xi + 1, yi + 1, s, p);
  const u = xf * xf * (3 - 2 * xf), v = yf * yf * (3 - 2 * yf);
  return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
}
// cells (voronoi) that repeat every 128 px: returns the gap to the nearest edge and a random number per cell
function cells(x, y, cs, s, squash = 1) {
  const P = 128 / cs, gx = Math.floor(x / cs), gy = Math.floor(y / cs); let d1 = 1e9, d2 = 1e9, id = 0;
  for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) {
    const cx = gx + i, cy = gy + j, fx = (cx + 0.15 + hp(cx, cy, s, P) * 0.7) * cs, fy = (cy + 0.15 + hp(cx, cy, s + 9, P) * 0.7) * cs;
    const d = Math.hypot(x - fx, (y - fy) * squash);
    if (d < d1) { d2 = d1; d1 = d; id = hp(cx, cy, s + 3, P); } else if (d < d2) d2 = d;
  }
  return { edge: d2 - d1, r: id };
}

// ---------- the tile atlas: one 128 x 128 texture per material, then 3 crack masks ----------
export const ATLAS_W = 128, ATLAS_H = NMAT * 128;
const ROCKY = (pal, cs, seed, o = {}) => (x, y) => {
  const { edge, r } = cells(x, y, cs, seed, o.squash || 1), n = vnp(x * 0.25, y * 0.25, seed, 32);
  let c = hx(pal[Math.floor(r * pal.length)]); const k = 0.82 + n * 0.3; c = c.map(v => v * k);
  let h = clamp(edge / 5) * 0.75 + n * 0.25, e = 0;
  if (o.strata) { const b = vnp(x * 0.0625, y * 0.25, seed + 4, 8); c = c.map(v => v * (0.9 + b * 0.18)); }
  if (o.pebbles && hp(x, y, seed + 7, 128) < 0.025) { c = c.map(v => v * 1.35); h = 0.85; }
  if (edge < 1.1) { c = c.map(v => v * 0.38); h = 0; }
  return [c, h * (o.flat || 1), e];
};
// P: the layer's palettes (biome.js); a layer that names none gets the Crust's
const gens = (P = {}) => {
  const ORE_BASE = ROCKY(P.ore || ['#4f4650', '#5a4f57', '#463e47'], 16, 16, { strata: 1 }), CRYST_BASE = ROCKY(P.cryst || ['#2c2a36', '#34303f'], 8, 22);
  return [
  null,
  // regolith: rusty, crumbly, small cells
  ROCKY(P.dirt || ['#6e3f2b', '#804b32', '#5c3424', '#8d5838', '#744430'], 8, 11, { pebbles: 1 }),
  // rock: cold grey-violet slabs with strata
  ROCKY(P.rock || ['#4b4654', '#58525f', '#403b48', '#625b6b'], 16, 12, { strata: 1, squash: 1.4 }),
  // bedrock: near black, flat
  ROCKY(P.bed || ['#211f28', '#28252f', '#1b1a21'], 16, 13, { flat: 0.6 }),
  // sand: loose grains and ripples
  (x, y) => { const g = hp(x, y, 14, 128), rip = vnp(x * 0.125, y * 0.5, 15, 16); let c = hx((P.sand || ['#b48c55', '#c49e62', '#a07a47', '#d2ae72'])[Math.floor(g * 4)]); c = c.map(v => v * (0.88 + rip * 0.2)); return [c, 0.3 + g * 0.25 + rip * 0.2, 0]; },
  // ore: rock with copper-gold nuggets that catch the light
  (x, y) => {
    const base = ORE_BASE(x, y), { edge, r } = cells(x, y, 8, 17);
    if (r < 0.34 && edge > 1.2) { const n = vnp(x * 0.5, y * 0.5, 18, 64); let c = hx(n > 0.5 ? '#e0a040' : '#b8702c'); let e = 0; if (hp(x, y, 19, 128) < 0.1 && edge > 2.2) { c = hx('#fff0b0'); e = 0.9; } return [c, 0.55 + clamp(edge / 4) * 0.4, e]; }
    return base;
  },
  // crystal: dark rock full of cyan glass
  (x, y) => {
    const { edge, r } = cells(x, y, 8, 20, 0.7);
    if (r < 0.55) { const t = clamp(edge / 4); let c = [0.18 + t * 0.35, 0.55 + t * 0.4, 0.75 + t * 0.25]; let e = edge > 2.6 ? 0.35 : 0; if (hp(x, y, 21, 128) < 0.05 && edge > 2) { c = [0.85, 1, 1]; e = 1; } return [c, 0.45 + t * 0.5, e]; }
    return CRYST_BASE(x, y);
  },
  // ice: pale blue blocks with white cracks
  (x, y) => { const { edge, r } = cells(x, y, 16, 23, 1.2); let c = hx(r < 0.5 ? '#9fd3e6' : '#b9e3f0').map(v => v * (0.85 + vnp(x * 0.25, y * 0.25, 24, 32) * 0.2)); let h = 0.45 + clamp(edge / 6) * 0.3, e = 0.1; if (edge < 1) { c = [0.92, 0.97, 1]; h = 0.2; e = 0; } return [c, h, e]; },
  // hull: the wreck's plates, rivets and hazard paint
  (x, y) => {
    const u = x % 32, v = y % 16; let c = hx('#4c5059'), h = 0.55; const n = vnp(x * 0.5, y * 0.5, 25, 64) * 0.1 - 0.05; c = c.map(q => q + n);
    if (u === 0 || v === 0) { c = hx('#2a2d33'); h = 0.15; } else if (u === 1 || v === 1) { c = hx('#7b818b'); h = 0.7; }
    if ((u === 3 || u === 29) && (v === 3 || v === 13)) { c = hx('#9aa0aa'); h = 0.95; }
    if (y >= 96 && y < 104 && v > 1) { c = hx((((x + y) >> 2) & 1) ? '#f0a020' : '#1d1b19'); h = 0.6; }
    if (vnp(x * 0.125, y * 0.125, 26, 16) > 0.66) c = [c[0] * 0.7, c[1] * 0.62, c[2] * 0.52];
    return [c, h, 0];
  },
  // the heart: wet red tissue with glowing veins (the shader makes them throb)
  (x, y) => { const { edge, r } = cells(x, y, 16, 27); const n = vnp(x * 0.25, y * 0.25, 28, 32); if (edge < 1.6) return [[1, 0.25 + n * 0.2, 0.3], 0.2, 0.7]; const t = clamp(edge / 7); return [[0.35 + t * 0.25 + r * 0.1, 0.07 + t * 0.05, 0.1 + t * 0.05], 0.35 + t * 0.5, 0]; },
  // soil: loose regolith, every grain its own clod
  (x, y) => { const g = hp(x >> 2, y >> 2, 30, 32), f = hp(x, y, 31, 128); let c = hx((P.soil || ['#7a4a33', '#8b563a', '#66392a', '#96603f'])[Math.floor(g * 4)]); c = c.map(v => v * (0.85 + f * 0.25)); const lx = (x & 3) - 1.5, ly = (y & 3) - 1.5; return [c, 0.75 - (lx * lx + ly * ly) * 0.11, 0]; },
  // gravel: loose grey stones
  (x, y) => { const g = hp(x >> 2, y >> 2, 32, 32), f = hp(x, y, 33, 128); let c = hx((P.gravel || ['#5f5968', '#6c6675', '#524c5b', '#77717f'])[Math.floor(g * 4)]); c = c.map(v => v * (0.85 + f * 0.22)); const lx = (x & 3) - 1.5, ly = (y & 3) - 1.5; return [c, 0.85 - (lx * lx + ly * ly) * 0.13, 0]; },
  // water: the shader draws it; this is only its colour
  () => [[0.12, 0.32, 0.5], 0.3, 0],
  // door: hazard-striped plate (miners walk through; the game draws the open and shut halves)
  (x, y) => { const st = (((x + y) >> 2) & 1); return [hx(st ? '#e0a020' : '#23211f'), (y & 7) === 0 ? 0.2 : 0.6, 0]; },
  // foam: pale bubbles, set hard
  (x, y) => { const { edge, r } = cells(x, y, 8, 50), n = vnp(x * 0.5, y * 0.5, 51, 64); if (edge < 0.9) return [hx('#8c9c64'), 0.15, 0]; const c = hx(['#d6e6a4', '#c6da8e', '#e4eebc'][Math.floor(r * 3)]).map(v => v * (0.9 + n * 0.15)); return [c, 0.4 + clamp(edge / 4) * 0.5, 0]; },
  // brace: a steel beam, one grain tall: a bright top flange, a web with rivets, a dark bottom flange
  (x, y) => { const v = y & 3, u = x & 15; let c = hx('#7d848e'), h = 0.7; if (v === 0) { c = hx('#b9bfc8'); h = 0.92; } else if (v === 3) { c = hx('#3a3e46'); h = 0.3; } else if (u === 4 || u === 12) { c = hx('#d5dae0'); h = 0.98; } if (u === 0) { c = hx('#2a2d33'); h = 0.2; } return [c, h, 0]; },
  // scrap: the wreck's skin. Scorched, dented plates with torn seams and a stripe of the old paint
  (x, y) => {
    const u = x % 24, v = y % 12; let c = hx('#5a5148'), h = 0.5; const n = vnp(x * 0.25, y * 0.25, 60, 32), burn = vnp(x * 0.0625, y * 0.0625, 61, 8);
    c = c.map(q => q * (0.8 + n * 0.35));
    if (u === 0 || v === 0) { c = hx('#1f1c1a'); h = 0.1; } else if (u === 1 || v === 1) { c = hx('#8a8076'); h = 0.72; }
    if ((u === 4 || u === 20) && (v === 3 || v === 9)) { c = hx('#a59a8c'); h = 0.9; }
    if (y >= 60 && y < 66 && v > 1) { c = hx('#b5402c').map(q => q * (0.8 + n * 0.3)); h = 0.55; }
    if (burn > 0.6) { const k = 1 - Math.min(1, (burn - 0.6) * 4) * 0.7; c = c.map(q => q * k); }
    if (hp(x, y, 62, 128) < 0.012) { c = hx('#c9722e'); h = 0.6; }
    return [c, h, 0];
  },
  // fungus: teal meat, fibres running up it (a stem's grain, a cap's gills), pores, and freckles that give their own light
  (x, y) => {
    const n = vnp(x * 0.25, y * 0.25, 71, 32), band = vnp(x * 0.5, y * 0.0625, 70, 8), big = vnp(x * 0.0625, y * 0.0625, 69, 8), fib = (x + Math.floor(band * 3)) % 5;
    let c = [0.1 + big * 0.08, 0.4 + band * 0.2 + big * 0.12, 0.36 + band * 0.12 + n * 0.08], h = 0.45 + band * 0.3 + n * 0.15, e = 0;
    if (fib === 0) { c = c.map(v => v * 0.62); h = 0.15; } else if (fib === 1) { c = c.map(v => v * 1.18); h = 0.8; }
    const { edge, r } = cells(x, y, 8, 72, 1);
    if (edge > 2 && r < 0.2) { const k = clamp((edge - 2) / 1.5); c = [0.35 + k * 0.3, 0.92, 0.66 + k * 0.16]; e = 0.4 + k * 0.5; h = 0.9; } // a glowing freckle
    else if (hp(x, y, 73, 128) < 0.02) { c = c.map(v => v * 0.45); h = 0.05; } // a pore
    return [c, h, e];
  },
  // flesh: wet red muscle in bundles, the grain of it running sideways, pale sinew, and veins the shader makes throb with the heart
  (x, y) => {
    const f = vnp(x * 0.0625, y * 0.5, 73, 8), n = vnp(x * 0.25, y * 0.25, 74, 32), big = vnp(x * 0.0625, y * 0.0625, 81, 8), { edge } = cells(x, y, 32, 75, 1.6);
    let c = [0.66 + f * 0.26 + big * 0.08, 0.16 + f * 0.12 + big * 0.05, 0.2 + n * 0.12], h = 0.3 + f * 0.5, e = 0;
    if (f < 0.3) { c = c.map(v => v * 0.7); h = 0.15; }                     // the furrow between two bundles
    else if (f > 0.74 && n > 0.42) { c = [0.98, 0.7, 0.64]; h = 0.9; }      // sinew
    if (edge < 1.3) { c = [1, 0.4, 0.34]; e = 0.75; h = 0.3; }              // a vein
    else if (edge < 2.5) c = c.map(v => v * 0.55);
    else if (hp(x, y, 80, 128) < 0.012) { c = [1, 0.75, 0.7]; h = 1; }     // a wet glint
    return [c, h, e];
  },
  // bone: old ivory, grained along its length, with hairline cracks and pores
  (x, y) => {
    const n = vnp(x * 0.25, y * 0.25, 76, 32), g = vnp(x * 0.5, y * 0.0625, 77, 8), { edge } = cells(x, y, 16, 78, 1.8);
    let c = hx('#d9cfb8').map(v => v * (0.8 + n * 0.14 + g * 0.12)), h = 0.6 + n * 0.25;
    if (edge < 0.8) { c = hx('#8f8672'); h = 0.2; }
    else if (hp(x, y, 79, 128) < 0.03) { c = hx('#a89d86'); h = 0.3; }
    return [c, h, 0];
  },
  // root: the Broodmother's own. Dark wet wood, its grain running along it, and a thread of her light in the cracks
  (x, y) => {
    const n = vnp(x * 0.25, y * 0.25, 83, 32), f = vnp(x * 0.0625, y * 0.5, 84, 8), fib = (y + Math.floor(f * 3)) % 4, { edge } = cells(x, y, 16, 85, 1.5);
    let c = [0.3 + n * 0.1 + f * 0.06, 0.15 + f * 0.08, 0.26 + n * 0.1], h = 0.4 + f * 0.35, e = 0;
    if (fib === 0) { c = c.map(v => v * 0.5); h = 0.12; } else if (fib === 1) { c = c.map(v => v * 1.3); h = 0.82; }
    if (edge < 1) { c = [0.5, 1, 0.72]; e = 0.85; h = 0.5; }
    else if (hp(x, y, 86, 128) < 0.02) { c = c.map(v => v * 0.4); h = 0.05; }
    return [c, h, e];
  },
  // lava: the shader draws it; this is only its colour
  () => [[1, 0.42, 0.08], 0.3, 0.9],
  // alloy: the first people's plating. Big plates in a grid, green with age and streaked with rust, seams and rivets, and here and
  // there a thread of their light still running in a seam
  (x, y) => {
    const n = vnp(x * 0.25, y * 0.25, 87, 32), big = vnp(x * 0.0625, y * 0.0625, 88, 8), rust = vnp(x * 0.125, y * 0.03125, 89, 16), px = x % 32, py = y % 24;
    let c = [0.24 + big * 0.06 + n * 0.04, 0.33 + big * 0.06 + n * 0.05, 0.31 + n * 0.04], h = 0.55 + n * 0.15, e = 0;
    if (rust > 0.66) { const k = (rust - 0.66) * 2.5; c = [c[0] + k * 0.3, c[1] + k * 0.05, c[2] - k * 0.1]; }
    if (px === 0 || py === 0) { c = c.map(v => v * 0.45); h = 0.1; if (py === 0 && hp(Math.floor(x / 32), Math.floor(y / 24), 90, 64) < 0.18) { c = [0.45, 1, 0.8]; e = 0.8; h = 0.3; } }
    else if (px === 1 || py === 1) { c = c.map(v => v * 1.25); h = 0.85; }
    else if ((px === 4 || px === 28) && (py === 4 || py === 20)) { c = [0.5, 0.56, 0.52]; h = 1; }
    return [c, h, e];
  },
  ];
};
// the materials whose paint changes from layer to layer; the rest are painted once
const BY_LAYER = [1, 2, 3, 4, 5, 6, 10, 11];
let BASE = null;
export function makeTileAtlas(P) {
  const put = (d, x, y, c, a) => { const o = (y * ATLAS_W + x) * 4; d[o] = clamp(c[0]) * 255; d[o + 1] = clamp(c[1]) * 255; d[o + 2] = clamp(c[2]) * 255; d[o + 3] = a; };
  const paint = (d, G, list) => { for (const m of list) for (let y = 0; y < 128; y++) for (let x = 0; x < 128; x++) { const [c, h, e] = G[m](x, y); put(d, x, m * 128 + y, c, ENC(h, e)); } };
  if (!BASE) { BASE = new Uint8Array(ATLAS_W * ATLAS_H * 4); const all = []; for (let m = 1; m < NMAT; m++) all.push(m); paint(BASE, gens(), all); }
  const d = BASE.slice(); if (P && Object.keys(P).length) paint(d, gens(P), BY_LAYER);
  return d;
}
export const rimFor = R => RIM.map((c, m) => (R && R[m]) || c);
// the colour the top edge of each material gets (dust, frost, rust)
export const RIM = [[0, 0, 0], [0.72, 0.5, 0.36], [0.55, 0.53, 0.6], [0.2, 0.19, 0.24], [0.86, 0.72, 0.5], [0.62, 0.55, 0.52], [0.45, 0.8, 0.9], [0.9, 0.97, 1], [0.6, 0.63, 0.7], [0.75, 0.2, 0.25], [0.7, 0.48, 0.34], [0.6, 0.58, 0.66], [0.55, 0.85, 1], [0.9, 0.7, 0.3], [0.95, 1, 0.8], [0.8, 0.83, 0.9], [0.62, 0.55, 0.5], [0.55, 1, 0.8], [0.95, 0.45, 0.45], [1, 0.97, 0.88], [0.5, 0.95, 0.72], [1, 0.55, 0.2], [0.45, 0.62, 0.58]];

// ---------- sprites ----------
export const SPR_W = 512, SPR_H = 1000;
const BODY = [
  '......kkkkkk......',
  '....kkGGGGGGkk....',
  '...kGGGGGGGGGGk...',
  '..kGGgggggGGGGkyy.',
  '..kGgkvvvvvvVkkyyy',
  '..kGgkvvvvvVVVkyy.',
  '..kGgkvvvvvvVVk...',
  '..kGgkvvvvvvvvk...',
  '..kGGgkkkkkkkkk...',
  '...kGGGGGGGGGk....',
  '..kkkddddddkkk....',
  '.kggkoOOOOOookk...',
  'kgGgkoOOOOOooodk..',
  'kgGgkoOOOOOooOOdk.',
  'kgGgkosssssooOOdk.',
  'kgGgkoOOOOoooodk..',
  'kgGgkoOOOooooodkk.',
  'kgGgkooooooodkGGGk',
  'kggkkodddddddkkkk.',
  '.kkkkbbbbbbbbk....',
  '....kdddddddk.....'];
const LEGS = {
  idle: ['....koOdkkoOOdk...', '....koOdk.koOdk...', '....koOdk.koOdk...', '....kossk.kossk...', '....koOdk.koOdk...', '....kodk..kodk....', '...kbbbk..kbbbbk..', '..kbbbbbk.kbbbbbk.', '..kkkkkkk.kkkkkkk.'],
  walkA: ['....koOdkkoOOdk...', '...koOdk..koOdk...', '...koOdk...koOdk..', '..kossk....kossk..', '..koOdk.....koOdk.', '..kodk......kodk..', '.kbbbk.....kbbbbk.', 'kbbbbbk...kbbbbbk.', 'kkkkkkk...kkkkkkk.'],
  walkB: ['....koOdkkoOOdk...', '.....koOdkoOdk....', '.....koOdkoOdk....', '.....kosskossk....', '.....koOdkoOdk....', '.....kodk.kodk....', '....kbbbkkbbbbk...', '...kbbbbbkbbbbbk..', '...kkkkkkkkkkkkk..'],
  jump: ['....koOdkkoOOdk...', '...koOOdkkoOOOdk..', '..koOdkk..kkoOdk..', '..kossk....kossk..', '..kbbbk....kbbbk..', '..kbbbbk...kbbbbk.', '..kkkkk....kkkkk..', '..................', '..................'],
  kick: ['....koOdkkkkkkk...', '....koOdkoOOOOOOk.', '....koOdkoooooodbk', '....kossk.kkkkkbbk', '....koOdk.....kkk.', '....kodk..........', '...kbbbk..........', '..kbbbbbk.........', '..kkkkkkk.........'],
};
export const FRAMES = ['idle', 'walkA', 'walkB', 'jump', 'kick', 'idle']; // 5: hanging on a wall
export const MINER = { w: 18, h: 30, cw: 24, ch: 32 };
const shade = (c, k) => c.map(v => clamp(v * k));
function suitPal(col) {
  const c = [(col >> 16 & 255) / 255, (col >> 8 & 255) / 255, (col & 255) / 255];
  return { k: hx('#16110e'), G: hx('#b9bfc6'), g: hx('#6d727a'), v: hx('#173247'), V: hx('#8fdcff'), y: hx('#fff2b0'), o: shade(c, 0.78), O: c, d: shade(c, 0.45), s: hx('#e9e1c9'), b: hx('#3a2e27') };
}
export const SP = { boulder: [144, 0, 16, 16], ore: [160, 0, 8, 8], shard: [168, 0, 8, 8], white: [176, 0, 2, 2], aim: [180, 0, 16, 16], chunk: [196, 0, 6, 6], ice: [204, 0, 8, 8], charge: [[216, 0, 8, 10], [228, 0, 8, 10]], foam: [240, 0, 7, 7], hook: [250, 0, 7, 7], blamp: [260, 0, 8, 8], box: [[272, 0, 12, 9], [288, 0, 12, 9]], spike: [496, 454, 8, 22], relic: RELIC_IDS.map((_, i) => [400 + i * 12, 490, 10, 10]) };
export const pickFrame = i => [144 + (i % 8) * 20, 32 + Math.floor(i / 8) * 20, 20, 20];
// the Rig's machines and fittings
export const RG = {
  reactor: [0, 256, 44, 56], tanks: [48, 256, 36, 56], console: [88, 256, 34, 22], lever: [124, 256, 18, 22], screen: [144, 256, 30, 22],
  chute: [176, 256, 40, 26], air: [220, 256, 30, 40], breaker: [252, 256, 14, 20], motor: [0, 316, 64, 40], ladder: [120, 316, 16, 8],
  lamp: [140, 316, 12, 6], breach: [156, 316, 12, 16], ping: [172, 316, 9, 12], valve: [184, 316, 14, 16], beacon: [200, 316, 6, 10], locker: [272, 256, 22, 34], pod: [300, 256, 16, 22],
};
export const drillFrame = f => [68 + (f % 3) * 16, 316, 16, 24];
// creatures: two frames each, drawn facing right
export const CR = { eater: [[0, 380, 20, 14], [24, 380, 20, 14]], mite: [[48, 380, 8, 7], [60, 380, 8, 7]], crawler: [[72, 380, 22, 16], [96, 380, 22, 16]], crawlerBare: [[120, 380, 22, 16], [144, 380, 22, 16]], walker: [[172, 380, 16, 20], [192, 380, 16, 20], [212, 380, 16, 20]], anti: [[232, 380, 14, 14], [250, 380, 14, 14], [268, 380, 14, 14]], knot: [[290, 380, 18, 18], [312, 380, 18, 18]], eel: [[334, 380, 24, 9], [362, 380, 24, 9]], hound: [[390, 380, 22, 14], [414, 380, 22, 14]],
  // the Queen: two steps, jaws wide (chewing, lunging), reared up, and on her back
  queen: [[0, 404, 80, 48], [84, 404, 80, 48], [168, 404, 80, 48], [252, 404, 80, 48], [336, 404, 80, 48]],
  // the Broodmother: at rest, a breath in, spitting, wilted. Her bulbs: shut, open, burnt out, rotten
  brood: [[0, 454, 96, 64], [100, 454, 96, 64], [200, 454, 96, 64], [300, 454, 96, 64]], bulb: [[400, 454, 20, 20], [424, 454, 20, 20], [448, 454, 20, 20], [472, 454, 20, 20]],
  // the Ferryman: its head (jaws shut, jaws wide, flinching), facing right; a coil of its body seen end on (plain, its lights lit)
  ferry: [[448, 520, 60, 30], [448, 552, 60, 30], [448, 584, 60, 30]], coil: [[448, 618, 22, 22], [472, 618, 22, 22]],
  // the first people's machines: a turret on a floor (asleep, awake) and on a roof (asleep, awake); a strider standing asleep, and two strides
  turret: [[0, 746, 18, 14], [20, 746, 18, 14], [40, 746, 18, 14], [60, 746, 18, 14]], strider: [[84, 746, 16, 20], [104, 746, 16, 20], [124, 746, 16, 20]],
  // the Warden, facing right: standing, mid-stride, down on its knees with its back open, and a wreck
  ward: [[0, 770, 72, 60], [76, 770, 72, 60], [152, 770, 72, 60], [228, 770, 72, 60]] };

// tools held in the hands: 28 x 28 cells, 16 angles each, the grip in the middle of the cell. Each tool is a shape
// in its own space (u along the aim, v across it, in px) that answers a colour, a height and a glow, or nothing.
export const TOOL_IDS = ['pick', 'jack', 'charge', 'lance', 'cutter', 'grapple', 'foam', 'launcher', 'flare', 'pod', 'fork', 'prod', 'cryo', 'kit'];
// (the eight on the rack in their rows from 520; the gadgets, unlocked from the guardians, in theirs from 832)
export const toolFrame = (k, f) => [(f & 15) * 28, k < 8 ? 520 + (k - 1) * 28 : 832 + (k - 8) * 28, 28, 28];
const TOOL_SHAPE = {
  // the burner (its id is still 'pick': it took the pickaxe's place): a stubby hand laser with a fuel cell on its back and a hot throat
  pick(u, v) {
    const a = Math.abs(v);
    if (u >= -4.6 && u <= -2 && v > 2.4 && v <= 6) return ['#2a2d33', 0.4];                                           // the grip
    if (u >= -3.4 && u <= 0.6 && v < -2.4 && v >= -4.6) return [v < -3.6 ? '#ffe9a0' : '#f2a33a', 0.6, 0.7];           // the cell, lit
    if (u >= -5.6 && u <= 2.6 && a <= 2.4) return [u > 0.4 && u < 1.6 ? '#e8a422' : a > 1.5 ? '#3e424a' : '#5a606b', 0.7]; // the body, with a hazard band
    if (u > 2.6 && u <= 6.4 && a <= 1.6) return [(Math.floor(u * 1.3) & 1) ? '#8a9099' : '#4a4f58', 0.8];              // cooling fins
    if (u > 6.4 && u <= 8.4 && a <= 2.1 - (u - 6.4) * 0.45) return [a < 0.8 ? '#fff4c0' : '#ff8a2a', 0.5, 1];          // the throat
    return null;
  },
  jack(u, v) {
    const a = Math.abs(v);
    if (u >= -8 && u <= -5.6 && a <= 5) return ['#3a2e27', 0.5];
    if (u > -5.6 && u <= 5 && a <= 3.2) return [(Math.floor((u + 6) / 2.6) & 1) ? '#e8a422' : '#1d1b19', 0.75];
    if (u > 5 && u <= 7 && a <= 2.2) return ['#6d727a', 0.6];
    if (u > 7 && u <= 13 && a <= 1.7 - (u - 7) * 0.17) return [u > 11 ? '#ffffff' : '#c9ced4', 0.95];
    return null;
  },
  charge(u, v) {
    const a = Math.abs(v);
    if (u >= 0 && u <= 8 && a <= 3.2) return [Math.abs(u - 2.4) < 0.7 || Math.abs(u - 5.8) < 0.7 ? '#2a1a16' : a < 1 ? '#e05a48' : '#c0392b', 0.5 + (3.2 - a) * 0.12];
    if (u > 8 && u <= 10.5 && a <= 0.9) return ['#e9e1c9', 0.5];
    if (u > 10.5 && u <= 12 && a <= 1.1) return ['#ffcf6a', 0.5, 1];
    return null;
  },
  lance(u, v) {
    const a = Math.abs(v);
    if (u >= -8 && u <= 0 && a <= 3.6) return u > -3 && u < -1 && a < 1.2 ? ['#ffb347', 0.5, 0.8] : [a > 2.4 ? '#3e424a' : '#5a606b', 0.65];
    if (u > 0 && u <= 10.5 && a <= 1.7) return [((Math.floor(u + v * 0.9) & 3) < 2) ? '#c9ced4' : '#737a85', 0.85];
    if (u > 10.5 && u <= 13.6 && a <= (13.6 - u) * 0.6) return ['#ffffff', 0.95, 0.3];
    return null;
  },
  cutter(u, v) {
    const a = Math.abs(v);
    if (u >= -5 && u <= -2 && v > 2 && v <= 6.4) return ['#2a2d33', 0.4];
    if (u >= -5.5 && u <= 4 && a <= 2.6) return [v < -1 ? '#5f8fb0' : '#3f6a8a', 0.7];
    if (u > 4 && u <= 8 && a <= 1.5) return ['#8a9099', 0.75];
    if (u > 8 && u <= 9.8 && a <= 1.2) return ['#b9f0ff', 0.5, 1];
    return null;
  },
  grapple(u, v) {
    const a = Math.abs(v);
    if (u >= -6 && u <= -2.5 && v > 2.4 && v <= 6) return ['#e9e1c9', 0.5];
    if (u >= -6.5 && u <= 5 && a <= 2.6) return [a > 1.7 ? '#4a4f58' : '#6d727a', 0.7];
    if (u > 5 && u <= 7 && a <= 3.4) return ['#8a9099', 0.75];
    if (u > 7 && u <= 11.5 && (a <= 0.9 || (a >= 2.2 + (u - 7) * 0.3 && a <= 3.8 + (u - 7) * 0.3))) return ['#e3e7ec', 0.95];
    return null;
  },
  foam(u, v) {
    const a = Math.abs(v);
    if (u >= -5 && u <= 2 && v > 1.6 && v <= 7) return [v > 5.8 || u < -4 || u > 1 ? '#6f9a5c' : '#a9dc92', 0.6];
    if (u >= -6 && u <= 5 && a <= 2.2) return ['#6d727a', 0.7];
    if (u > 5 && u <= 9.5 && a <= 1 + (u - 5) * 0.5) return ['#e9e1c9', 0.8];
    return null;
  },
  launcher(u, v) {
    const a = Math.abs(v);
    if (u >= -3.5 && u <= 3 && v < -3 && v >= -7.4) return [v < -6.2 ? '#fff0b0' : '#e8a422', 0.7];
    if (u >= -5 && u <= -2 && v > 3 && v <= 6.6) return ['#2a2d33', 0.4];
    if (u > 8.6 && u <= 11 && a <= 4.2) return [a < 2 ? '#16110e' : '#8a9099', a < 2 ? 0.1 : 0.85];
    if (u >= -7 && u <= 8.6 && a <= 3.2) return [a > 2.1 ? '#3e424a' : '#5a606b', 0.7];
    return null;
  },
  // the gadgets (unlocks.js). The flare gun: a fat orange pistol with a red flare showing in its mouth
  flare(u, v) {
    const a = Math.abs(v);
    if (u >= -4.5 && u <= -1.5 && v > 2.2 && v <= 6.4) return ['#2a2d33', 0.4];
    if (u >= -6 && u <= 5.5 && a <= 2.8) return [a > 1.9 ? '#b8501c' : '#ef7a2a', 0.7];
    if (u > 5.5 && u <= 7.5 && a <= 2.2) return [a < 1.2 ? '#ff4030' : '#5a606b', a < 1.2 ? 0.5 : 0.75, a < 1.2 ? 1 : 0];
    return null;
  },
  // the spore lobber: a sling with a fat green pod in its cup
  pod(u, v) {
    const a = Math.abs(v);
    if (u >= -6 && u <= 2 && a <= 1.2) return ['#6b4a2e', 0.55];
    if (u > 2 && u <= 5 && a <= 3.4 && a >= 2.2) return ['#6b4a2e', 0.6];
    if (Math.hypot(u - 7, v) <= 3.2) return [Math.hypot(u - 6.4, v + 1) < 1.3 ? '#e3ff9a' : '#7ea83a', 0.6, Math.hypot(u - 6.4, v + 1) < 1.3 ? 0.8 : 0];
    return null;
  },
  // the tuning fork: a grip and two long bright tines
  fork(u, v) {
    const a = Math.abs(v);
    if (u >= -7 && u <= -1 && a <= 1.4) return ['#3a2e27', 0.5];
    if (u > -1 && u <= 1.5 && a <= 2.8) return ['#8a9099', 0.75];
    if (u > 1.5 && u <= 12 && a >= 1.6 && a <= 2.8) return [u > 9 ? '#e8fbff' : '#a9d8e8', 0.9, u > 9 ? 0.6 : 0];
    return null;
  },
  // the arc prod: an insulated stick with two prongs and a spark between them
  prod(u, v) {
    const a = Math.abs(v);
    if (u >= -7 && u <= 0 && a <= 1.8) return [(Math.floor(u) & 1) ? '#d8c23a' : '#1d1b19', 0.6];
    if (u > 0 && u <= 5 && a <= 1.4) return ['#5a606b', 0.7];
    if (u > 5 && u <= 10 && a >= 1 && a <= 2) return ['#c9ced4', 0.9];
    if (u > 8 && u <= 10 && a < 1) return ['#bfe8ff', 0.5, 1];
    return null;
  },
  // the cryo gun: a frosted tank under a stubby nozzle
  cryo(u, v) {
    const a = Math.abs(v);
    if (u >= -5 && u <= 2.5 && v > 1.8 && v <= 6.6) return [v > 5.4 ? '#4f8fb8' : '#cfefff', 0.65];
    if (u >= -6 && u <= 5 && a <= 2.2) return [a > 1.4 ? '#3e424a' : '#7a8794', 0.7];
    if (u > 5 && u <= 9 && a <= 1.4) return [u > 8 ? '#e8fbff' : '#8fd4f0', 0.85, u > 8 ? 0.7 : 0];
    return null;
  },
  // the turret kit: a folded little turret on a carry handle
  kit(u, v) {
    const a = Math.abs(v);
    if (u >= -6 && u <= 4 && v >= -1 && v <= 4.5) return [v > 3.4 ? '#2a2d33' : (Math.floor(u + 6) & 3) === 0 ? '#e8a422' : '#5f6a54', 0.7];
    if (u > 4 && u <= 10 && v >= 0 && v <= 1.6) return ['#8a9099', 0.85];
    if (u >= -3 && u <= 1 && v < -1 && v >= -3.4 && a >= 2.4) return ['#6d727a', 0.6];
    if (u >= -1.2 && u <= 0.4 && v < -1 && v >= -2.2) return ['#ff5030', 0.5, 1];
    return null;
  },
};
// one tool into a square cell (28 px; the burner's is 20) at an angle. Pointing left it is mirrored, so its top stays up
function drawTool(id, ang, dot, size = 28) {
  const sh = TOOL_SHAPE[id], c = Math.cos(ang), s = Math.sin(ang), mir = c < -0.01 ? -1 : 1, mid = (size - 1) / 2;
  const at = (x, y) => { const dx = x - mid, dy = y - mid; return sh(dx * c + dy * s, (-dx * s + dy * c) * mir); };
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    const q = at(x, y);
    if (q) dot(x, y, hx(q[0]), ENC(q[1], q[2] || 0));
    else if (at(x - 1, y) || at(x + 1, y) || at(x, y - 1) || at(x, y + 1)) dot(x, y, hx('#16110e'), ENC(0.08));
  }
}
// the relics (relics.js): little things in text, d dark, m middle, l light, g glowing
const RELIC_ART = {
  heel: ['..........', '....gg....', '...gllg...', '...dlld...', '...dmmd...', '..ddmmd...', '.dmmmmdd..', 'dmmmmmmmd.', 'dddddddddd', '.g.g..g.g.'],
  eye: ['...dddd...', '..dmmmmd..', '.dmllllmd.', 'dmllgglld.', 'dmlgddglmd', 'dmlgddglmd', 'dmllgglld.', '.dmllllmd.', '..dmmmmd..', '...dddd...'],
  lung: ['....g.....', '...g..g...', '..dddd....', '.dmmmmd...', 'dmmllmmd..', 'dmllllmmd.', 'dmllglmmd.', 'dmmllmmmd.', '.dmmmmmd..', '..ddddd...'],
  feather: ['........gl', '.......lmd', '......lmd.', '.....lmd..', '....lmd...', '...lmd....', '..lmd.....', '.lmd......', 'dd........', 'd.........'],
  hush: ['..........', '..........', '...dddd...', '.ddmmmmdd.', 'dmmmllmmmd', 'dmmlggllmd', 'dmmmllmmmd', '.ddmmmmdd.', '...dddd...', '..........'],
  wind: ['...ddd....', '..dmmmd...', '.dm..gmd..', '.dm.g.md..', '..d.gmd...', '...gmd....', '..gmd.....', '.gld......', 'gl........', '..........'],
  ember: ['....g.....', '...glg....', '..glllg...', '.dllglld..', 'dmllgglmd.', 'dmlgggglmd', '.dmlgglmd.', '..dmllmd..', '...dmmd...', '....dd....'],
  pouch: ['...dd.....', '..dmmd....', '...dd.....', '.dmmmmd...', 'dmmllmmd..', 'dmllglmmd.', 'dmmllmmmd.', 'dmmmmmmmd.', 'dmmmmmmmd.', '.ddddddd..'],
};
function drawRelicPix(id, put) {
  const R = RELICS[id], A = RELIC_ART[id]; if (!R || !A) return; const L = hx(R.col[0]), D = hx(R.col[1]), Mi = L.map((v, k) => (v + D[k]) / 2);
  A.forEach((row, y) => { for (let x = 0; x < row.length; x++) { const ch = row[x]; if (ch === '.') continue; put(x, y, ch === 'd' ? D : ch === 'm' ? Mi : ch === 'l' ? L : [1, 1, 0.95].map((v, k) => (v + L[k]) / 2), ch === 'g' ? ENC(0, 1) : ENC(ch === 'd' ? 0.3 : ch === 'm' ? 0.55 : 0.7)); } });
}
export function drawRelics(put) { RELIC_IDS.forEach((id, i) => { const [ox, oy] = SP.relic[i]; drawRelicPix(id, (x, y, c, a) => put(ox + x, oy + y, c, a)); }); }
// a relic as a little picture for the belt (a canvas, drawn large with hard pixels)
export function relicIcon(id) {
  const cv = document.createElement('canvas'); cv.width = cv.height = 12; const g = cv.getContext('2d'), im = g.createImageData(12, 12);
  drawRelicPix(id, (x, y, c) => { const o = ((y + 1) * 12 + x + 1) * 4; im.data[o] = c[0] * 255; im.data[o + 1] = c[1] * 255; im.data[o + 2] = c[2] * 255; im.data[o + 3] = 255; });
  g.putImageData(im, 0, 0); return cv;
}
// a tool as a little picture for the belt and the locker (a canvas, drawn large with hard pixels)
export function toolIcon(id) {
  const cv = document.createElement('canvas'); cv.width = cv.height = 28; const g = cv.getContext('2d'), im = g.createImageData(28, 28);
  drawTool(id, -0.5, (x, y, c) => { const o = (y * 28 + x) * 4; im.data[o] = c[0] * 255; im.data[o + 1] = c[1] * 255; im.data[o + 2] = c[2] * 255; im.data[o + 3] = 255; });
  g.putImageData(im, 0, 0); return cv;
}

export function makeSprites(colors) {
  const d = new Uint8Array(SPR_W * SPR_H * 4);
  const put = (x, y, c, a) => { if (x < 0 || y < 0 || x >= SPR_W || y >= SPR_H) return; const o = (y * SPR_W + x) * 4; d[o] = clamp(c[0]) * 255; d[o + 1] = clamp(c[1]) * 255; d[o + 2] = clamp(c[2]) * 255; d[o + 3] = a; };
  // a sprite from text: outline pixels sit low, the middle of each part bulges like a pillow
  function rows(R, pal, ox, oy) {
    const at = (i, j) => (R[j] && R[j][i]) || '.', out = (i, j) => { const c = at(i, j); return c === '.' || c === 'k'; };
    R.forEach((r, j) => { for (let i = 0; i < r.length; i++) { const ch = r[i]; if (ch === '.') continue; let dd = 3; for (let k = 1; k <= 3; k++) if (out(i - k, j) || out(i + k, j) || out(i, j - k) || out(i, j + k)) { dd = k - 1; break; } const h = ch === 'k' ? 0.1 : 0.3 + dd * 0.2 + ('VOG'.includes(ch) ? 0.1 : 0); put(ox + i, oy + j, pal[ch], ENC(h, ch === 'y' ? 1 : ch === 'V' ? 0.25 : 0)); } });
  }
  colors.forEach((col, row) => { const pal = suitPal(col); FRAMES.forEach((f, k) => rows(BODY.concat(LEGS[f]), pal, k * MINER.cw + 3, row * MINER.ch + 2)); });
  // a boulder: a lumpy round rock
  for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) {
    const dx = x - 7.5, dy = y - 7.8, r = Math.hypot(dx, dy) + (hash(x, y, 5) - 0.5) * 0.9; if (r > 7.6) continue;
    const t = 1 - r / 7.6, c = hx(hash(x >> 2, y >> 2, 6) < 0.5 ? '#6a6370' : '#5a5462').map(v => v * (0.85 + t * 0.3) * (r > 6.8 ? 0.5 : 1));
    put(SP.boulder[0] + x, SP.boulder[1] + y, c, ENC(0.15 + t * 0.85 - (dx > 2 && dy < -2 ? 0 : 0)));
  }
  // ore chunk and crystal shard
  for (let y = 0; y < 8; y++) for (let x = 0; x < 8; x++) {
    const r = Math.hypot(x - 3.5, y - 3.8); if (r < 3.6) put(SP.ore[0] + x, SP.ore[1] + y, hx(r < 1.5 ? '#ffe39a' : r < 2.6 ? '#e0a040' : '#8a5a24'), r < 1.2 ? ENC(0, 0.8) : ENC(0.9 - r * 0.2));
    const s = Math.abs(x - 3.5) * 1.6 + Math.abs(y - 3.5) * 0.8; if (s < 3.4) put(SP.shard[0] + x, SP.shard[1] + y, s < 1.4 ? [0.9, 1, 1] : [0.35, 0.85, 1], ENC(0, s < 1.4 ? 1 : 0.6));
  }
  // a lump of ice
  for (let y = 0; y < 8; y++) for (let x = 0; x < 8; x++) { const q = Math.max(Math.abs(x - 3.5), Math.abs(y - 3.8)) + (hash(x, y, 8) - 0.5); if (q < 3.5) put(SP.ice[0] + x, SP.ice[1] + y, q < 1.4 ? [0.95, 1, 1] : q < 2.6 ? [0.7, 0.9, 1] : [0.45, 0.7, 0.88], q < 1.2 ? ENC(0, 0.45) : ENC(0.9 - q * 0.2)); }
  for (let y = 0; y < 2; y++) for (let x = 0; x < 2; x++) put(SP.white[0] + x, SP.white[1] + y, [1, 1, 1], 255);
  // aim marker: four corner ticks
  for (let k = 0; k < 4; k++) for (const [x, y] of [[k, 0], [0, k], [15 - k, 0], [15, k], [k, 15], [0, 15 - k], [15 - k, 15], [15, 15 - k]]) put(SP.aim[0] + x, SP.aim[1] + y, [1, 0.95, 0.8], ENC(0, 0.55));
  // a rock chip
  for (let y = 0; y < 6; y++) for (let x = 0; x < 6; x++) if (Math.hypot(x - 2.5, y - 2.5) < 2.7) put(SP.chunk[0] + x, SP.chunk[1] + y, [0.6, 0.55, 0.6], ENC(0.8 - Math.hypot(x - 2.5, y - 2.5) * 0.2));
  // the burner at 16 angles, the grip in the middle of its 20 x 20 cell
  for (let f = 0; f < 16; f++) { const [ox, oy] = pickFrame(f); drawTool('pick', (f / 16) * Math.PI * 2, (x, y, c, al) => put(ox + x, oy + y, c, al), 20); }
  // the tools at 16 angles
  TOOL_IDS.forEach((id, k) => { if (k) for (let f = 0; f < 16; f++) { const [ox, oy] = toolFrame(k, f); drawTool(id, (f / 16) * Math.PI * 2, (x, y, c, al) => put(ox + x, oy + y, c, al)); } });
  // a charge: three sticks, a strap, and a lamp that blinks faster as the fuse runs down
  SP.charge.forEach(([ox, oy], f) => {
    for (let y = 2; y < 10; y++) for (let x = 0; x < 8; x++) { const edge = !x || x === 7 || y === 2 || y === 9, strap = y === 5 || y === 6; put(ox + x, oy + y, edge ? hx('#2a1a16') : strap ? hx('#3a2e27') : hx((x % 3) === 1 ? '#e05a48' : '#c0392b'), ENC(edge ? 0.1 : 0.6)); }
    put(ox + 3, oy + 1, f ? [1, 0.9, 0.5] : hx('#5a1a14'), ENC(0.5, f ? 1 : 0)); put(ox + 4, oy + 1, f ? [1, 0.9, 0.5] : hx('#5a1a14'), ENC(0.5, f ? 1 : 0)); if (f) { put(ox + 3, oy, [1, 0.5, 0.2], ENC(0, 1)); put(ox + 4, oy, [1, 0.5, 0.2], ENC(0, 1)); }
  });
  // a gob of foam in flight, and the grapple's hook
  for (let y = 0; y < 7; y++) for (let x = 0; x < 7; x++) { const q = Math.hypot(x - 3, y - 3); if (q < 3.4) put(SP.foam[0] + x, SP.foam[1] + y, q > 2.5 ? hx('#8c9c64') : q < 1.3 ? hx('#f2f8d8') : hx('#d6e6a4'), ENC(0.9 - q * 0.2)); }
  for (let y = 0; y < 7; y++) for (let x = 0; x < 7; x++) { const q = Math.hypot(x - 3, y - 3); if ((q > 1.9 && q < 3.3 && x >= 2) || (y === 3 && x < 4)) put(SP.hook[0] + x, SP.hook[1] + y, hx('#e3e7ec'), ENC(0.9)); }
  // a work lamp the crew sticks to the rock: a bright bulb in a cage
  // the flight recorder: an orange box with a handle, a scorched corner and a light (two frames: off, on)
  for (let f = 0; f < 2; f++) for (let y = 0; y < 9; y++) for (let x = 0; x < 12; x++) {
    const X = SP.box[f][0] + x, Y = SP.box[f][1] + y;
    if (y < 2) { if ((y === 0 && x >= 4 && x <= 7) || (y === 1 && (x === 4 || x === 7))) put(X, Y, hx('#3a3530'), ENC(0.8)); continue; }
    const edge = x === 0 || x === 11 || y === 2 || y === 8; let c = hx(edge ? '#8a3d12' : '#e8791e'), h = edge ? 0.35 : 0.7;
    if (!edge && (y === 4 || y === 6) && x >= 2 && x <= 6) { c = hx('#2a2420'); h = 0.5; }
    if (x >= 9 && y >= 6 && !edge) { c = hx('#3b2a20'); h = 0.4; }
    if (x === 9 && y === 4) { put(X, Y, f ? [1, 0.25, 0.2] : hx('#5a1a14'), f ? ENC(0, 1) : ENC(0.6)); continue; }
    put(X, Y, c, ENC(h));
  }
  for (let y = 0; y < 8; y++) for (let x = 0; x < 8; x++) { const q = Math.hypot(x - 3.5, y - 3.5); if (q > 4.2) continue; const cage = q > 3.1 || x === 0 || y === 0; put(SP.blamp[0] + x, SP.blamp[1] + y, cage ? hx('#3a2e27') : q < 1.6 ? [1, 1, 0.9] : [1, 0.85, 0.5], cage ? ENC(0.3) : ENC(0, 1)); }
  drawRig(put);
  drawCritters(put); drawQueen(put); drawBrood(put); drawSpike(put); drawRelics(put);
  return d;
}

// ---------- the Rig's machines: plain shapes with a height for every pixel, so the room lamps light them ----------
function drawRig(put) {
  const P = (x, y, c, h = 0.5, e = 0) => put(x, y, typeof c === 'string' ? hx(c) : c, ENC(h, e));
  // a plate: dark outline, a lit top-left edge and a shaded bottom-right one
  const plate = (x, y, w, h, col, ht = 0.6) => { const c = hx(col); for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) { const edge = !i || !j || i === w - 1 || j === h - 1; if (edge) P(x + i, y + j, shade(c, 0.32), 0.08); else if (i === 1 || j === 1) P(x + i, y + j, shade(c, 1.3), ht + 0.2); else if (i === w - 2 || j === h - 2) P(x + i, y + j, shade(c, 0.68), ht - 0.15); else P(x + i, y + j, shade(c, 0.94 + hash(x + i, y + j, 40) * 0.12), ht); } };
  // an upright cylinder, shaded round
  const tank = (x, y, w, h, col) => { const c = hx(col); for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) { const t = (i + 0.5) / w, r = Math.sqrt(Math.max(0, 1 - (t * 2 - 1) * (t * 2 - 1))), edge = !i || i === w - 1 || !j || j === h - 1; P(x + i, y + j, edge ? shade(c, 0.3) : shade(c, 0.55 + r * 0.55 + (t < 0.35 && t > 0.2 ? 0.25 : 0)), edge ? 0.08 : 0.25 + r * 0.7); } };
  const box = (x, y, w, h, col, ht = 0.4, e = 0) => { for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) P(x + i, y + j, col, ht, e); };
  const disc = (cx, cy, r, col, ht, e = 0) => { for (let j = -r; j <= r; j++) for (let i = -r; i <= r; i++) { const q = Math.hypot(i, j); if (q <= r + 0.3) P(cx + i, cy + j, q > r - 0.8 ? shade(hx(col), 0.4) : col, q > r - 0.8 ? 0.1 : ht, q > r - 0.8 ? 0 : e); } };
  const stripes = (x, y, w, h) => { for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) P(x + i, y + j, ((i + j) >> 2) & 1 ? '#e8a422' : '#1d1b19', 0.55); };
  const bolt = (x, y) => { P(x, y, '#aeb4bd', 0.95); P(x + 1, y + 1, '#2a2d33', 0.2); };
  const [rx, ry] = RG.reactor;
  { // reactor: a fat pressure vessel on a striped base, a dark window the game lights up, pipes off the top
    box(rx + 8, ry, 6, 8, '#6d727a', 0.5); box(rx + 30, ry, 6, 10, '#6d727a', 0.5); box(rx + 8, ry, 28, 3, '#7b818b', 0.6);
    tank(rx + 4, ry + 8, 36, 40, '#5a606b'); plate(rx + 2, ry + 6, 40, 5, '#737a85', 0.75); plate(rx + 2, ry + 43, 40, 5, '#737a85', 0.75);
    disc(rx + 22, ry + 26, 10, '#3a3f47', 0.7); disc(rx + 22, ry + 26, 7, '#1a1410', 0.15);
    for (const [bx, by] of [[13, 17], [30, 17], [13, 35], [30, 35]]) bolt(rx + bx, ry + by);
    plate(rx, ry + 48, 44, 8, '#3e424a', 0.5); stripes(rx + 2, ry + 50, 40, 4);
  }
  const [tx, ty] = RG.tanks;
  { // coolant: two glass tubes in a frame; the game draws the liquid
    plate(tx, ty, 36, 6, '#5a606b', 0.7); plate(tx, ty + 50, 36, 6, '#5a606b', 0.7);
    for (const o of [3, 20]) { for (let j = 6; j < 50; j++) { P(tx + o, ty + j, '#20252b', 0.1); P(tx + o + 12, ty + j, '#20252b', 0.1); for (let i = 1; i < 12; i++) P(tx + o + i, ty + j, i === 2 ? '#31424d' : '#141c22', i === 2 ? 0.5 : 0.25); } }
    box(tx + 16, ty + 6, 4, 44, '#4a4f58', 0.6); for (let j = 10; j < 50; j += 8) bolt(tx + 17, ty + j);
  }
  const [cx, cy] = RG.console;
  { // bridge console: a desk with a slanted panel
    plate(cx + 2, cy + 8, 30, 14, '#4a4f58', 0.6); plate(cx, cy + 6, 34, 4, '#6d727a', 0.8);
    for (let j = 0; j < 7; j++) for (let i = 0; i < 26 - j; i++) P(cx + 4 + i + j, cy + j, !j || !i || i === 25 - j ? '#20252b' : '#0e1512', !j || !i ? 0.1 : 0.3);
    for (const k of [0, 1, 2, 3]) { P(cx + 6 + k * 6, cy + 13, ['#ff5a4a', '#ffcf6a', '#9dff5a', '#8fdcff'][k], 0.9, 0.6); P(cx + 7 + k * 6, cy + 13, '#20252b', 0.3); }
    box(cx + 6, cy + 17, 22, 2, '#2a2d33', 0.2);
  }
  const [lx, ly] = RG.lever;
  { plate(lx + 1, ly + 12, 16, 10, '#4a4f58', 0.6); stripes(lx + 3, ly + 17, 12, 3); box(lx + 4, ly + 13, 10, 2, '#16110e', 0.1); }
  const [sx, sy] = RG.screen;
  { plate(sx, sy, 30, 20, '#3e424a', 0.7); box(sx + 3, sy + 3, 24, 14, '#07120c', 0.2); box(sx + 13, sy + 20, 4, 2, '#3e424a', 0.5); }
  const [hx0, hy0] = RG.chute;
  { // ore chute: a funnel with a striped lip
    for (let j = 0; j < 18; j++) { const ins = Math.floor(j * 0.6); for (let i = ins; i < 40 - ins; i++) { const edge = i === ins || i === 39 - ins || j === 17; P(hx0 + i, hy0 + 4 + j, edge ? '#20252b' : shade(hx('#5a606b'), 0.7 + (i / 40) * 0.5), edge ? 0.1 : 0.35 + j * 0.02); } }
    stripes(hx0, hy0, 40, 4); box(hx0 + 14, hy0 + 20, 12, 6, '#3e424a', 0.5); box(hx0 + 16, hy0 + 8, 8, 8, '#0c0a09', 0.05);
  }
  const [ax, ay] = RG.air;
  { tank(ax + 1, ay + 4, 12, 34, '#c9ced4'); tank(ax + 16, ay + 4, 12, 34, '#c9ced4'); box(ax + 5, ay, 4, 4, '#6d727a', 0.6); box(ax + 20, ay, 4, 4, '#6d727a', 0.6); box(ax + 5, ay + 1, 19, 2, '#8a9099', 0.7); for (const o of [1, 16]) { box(ax + o + 1, ay + 14, 10, 3, '#3fb4e8', 0.8); } plate(ax, ay + 37, 30, 3, '#4a4f58', 0.6); }
  const [bx, by] = RG.breaker;
  { plate(bx, by, 14, 20, '#5a606b', 0.7); box(bx + 3, by + 3, 8, 8, '#16110e', 0.15); stripes(bx + 2, by + 14, 10, 3); }
  const [mx, my] = RG.motor;
  { // drill motor: a gearbox with a big toothed wheel and a shaft down through the floor
    plate(mx + 4, my + 6, 56, 28, '#4a4f58', 0.6); plate(mx, my + 30, 64, 10, '#3e424a', 0.55); stripes(mx + 2, my + 33, 60, 4);
    disc(mx + 32, my + 18, 12, '#737a85', 0.85); disc(mx + 32, my + 18, 4, '#20252b', 0.2);
    for (let k = 0; k < 8; k++) { const a = k * Math.PI / 4; box(mx + 31 + Math.round(Math.cos(a) * 12), my + 17 + Math.round(Math.sin(a) * 12), 3, 3, '#8a9099', 0.95); }
    for (const [qx, qy] of [[8, 10], [54, 10], [8, 28], [54, 28]]) bolt(mx + qx, my + qy);
    tank(mx + 10, my, 8, 8, '#6d727a'); tank(mx + 46, my, 8, 8, '#6d727a');
  }
  // the drill head: a row of teeth, three frames so it turns
  for (let f = 0; f < 3; f++) {
    const [dx, dy] = drillFrame(f);
    box(dx, dy, 16, 6, '#3e424a', 0.5); for (let i = 0; i < 16; i++) { P(dx + i, dy, '#20252b', 0.1); P(dx + i, dy + 5, '#20252b', 0.1); }
    for (let j = 6; j < 24; j++) { const half = Math.max(0, 8 - (j - 6) * 0.42); for (let i = 0; i < 16; i++) { const q = Math.abs(i - 7.5); if (q > half) continue; const band = ((j + i * (i < 8 ? 1 : -1) + f * 2) % 6 + 6) % 6; P(dx + i, dy + j, q > half - 1 ? '#16110e' : band < 2 ? '#e3e7ec' : band < 4 ? '#8a9099' : '#4a4f58', q > half - 1 ? 0.05 : band < 2 ? 0.95 : 0.55); } }
  }
  const [qx, qy] = RG.ladder;
  for (let j = 0; j < 8; j++) for (let i = 0; i < 16; i++) { const rail = i === 2 || i === 3 || i === 12 || i === 13, rung = j === 3 || j === 4; if (rail) P(qx + i, qy + j, i === 2 || i === 12 ? '#8a9099' : '#4a4f58', 0.8); else if (rung && i > 3 && i < 12) P(qx + i, qy + j, j === 3 ? '#737a85' : '#3e424a', 0.6); }
  const [px, py] = RG.lamp;
  { box(px, py, 12, 2, '#4a4f58', 0.6); box(px + 1, py + 2, 10, 3, '#fff2c4', 0.5, 1); for (let i = 0; i < 12; i++) P(px + i, py + 5, i > 1 && i < 10 ? '#ffe9a8' : '#4a4f58', 0.3, i > 1 && i < 10 ? 0.6 : 0); }
  const [ex, ey] = RG.breach;
  for (let j = 0; j < 16; j++) for (let i = 0; i < 12; i++) { const q = Math.hypot((i - 5.5) / 5.5, (j - 7.5) / 7.5) + (hash(i, j, 44) - 0.5) * 0.5; if (q < 0.55) P(ex + i, ey + j, '#050304', 0.02); else if (q < 0.85) P(ex + i, ey + j, hash(i, j, 45) < 0.3 ? '#ffb040' : '#2a2d33', 0.9, hash(i, j, 45) < 0.3 ? 0.8 : 0); }
  const [ix, iy] = RG.ping;
  for (let j = 0; j < 12; j++) for (let i = 0; i < 9; i++) { const q = Math.abs(i - 4); if ((j < 7 && q <= 1) || (j >= 6 && q <= 11 - j)) P(ix + i, iy + j, '#ffd23f', 0.5, 1); }
  const [vx, vy] = RG.valve;
  { box(vx + 5, vy, 4, 16, '#6d727a', 0.5); disc(vx + 7, vy + 7, 6, '#c0392b', 0.85); disc(vx + 7, vy + 7, 2, '#20252b', 0.3); box(vx + 1, vy + 6, 12, 2, '#e05a48', 0.95); box(vx + 6, vy + 1, 2, 12, '#e05a48', 0.95); }
  const [ox, oy] = RG.locker;
  { // tool locker: a tall cabinet, two doors with vents, a striped foot, a green lamp
    plate(ox, oy, 22, 30, '#56606e', 0.65); box(ox + 10, oy + 2, 2, 26, '#20252b', 0.1);
    for (const o of [3, 13]) { for (let j = 5; j < 12; j += 2) box(ox + o, oy + j, 6, 1, '#20252b', 0.15); box(ox + o + (o < 10 ? 5 : 0), oy + 16, 1, 4, '#c9ced4', 0.95); }
    plate(ox, oy + 30, 22, 4, '#3e424a', 0.5); stripes(ox + 2, oy + 31, 18, 2); P(ox + 10, oy + 1, '#9dff5a', 0.5, 1); P(ox + 11, oy + 1, '#9dff5a', 0.5, 1);
  }
  const [ax2, ay2] = RG.pod;
  { // air pod: a squat white tank on a foot, a blue band, a mask on a hook, a lamp on top (the game lights it)
    tank(ax2 + 2, ay2 + 4, 12, 15, '#d5dae0'); box(ax2 + 3, ay2 + 9, 10, 3, '#3fb4e8', 0.8); box(ax2 + 6, ay2 + 1, 4, 3, '#6d727a', 0.6); plate(ax2, ay2 + 19, 16, 3, '#4a4f58', 0.6); P(ax2 + 13, ay2 + 6, '#16110e', 0.2); P(ax2 + 14, ay2 + 7, '#16110e', 0.2); P(ax2 + 14, ay2 + 8, '#e9e1c9', 0.6); P(ax2 + 15, ay2 + 8, '#e9e1c9', 0.6);
  }
  const [kx, ky] = RG.beacon;
  { box(kx + 2, ky + 4, 2, 6, '#6d727a', 0.6); box(kx + 1, ky, 4, 4, '#ff5040', 0.5, 0.2); }
}

// the Broodmother: a mushroom the size of a house, rooted where she stands. A cap freckled with her own light, gills under it,
// a pale stalk with a face in it (three eyes, a mouth she spits spores from), a skirt of root, and her young growing on her.
// Wilted, the cap hangs and the lights are out. Her bulbs are knots of the same root round a core of light.
// a spike of glass broken off the Glass's roof, point down: pale and lit from inside, a darker edge, brightest down its spine
export function drawSpike(put) {
  const [ox, oy, W, H] = SP.spike;
  for (let y = 0; y < H; y++) {
    const half = Math.max(0, (W / 2) * (1 - y / (H - 1)) ** 0.8 + (y < 3 ? 0.4 : 0));
    for (let x = 0; x < W; x++) {
      const d = Math.abs(x + 0.5 - W / 2); if (d > half + 0.01) continue;
      const edge = d > half - 0.9, spine = d < 0.8, h = 0.25 + 0.45 * (1 - d / Math.max(1, half));
      put(ox + x, oy + y, edge ? [0.3, 0.62, 0.78] : spine ? [0.92, 1, 1] : [0.55, 0.88, 1], ENC(Math.min(0.7, h), edge ? 0 : spine ? 1 : 0.55));
    }
  }
}
export function drawBrood(put) {
  const P = (x, y, c, h = 0.5, e = 0) => put(x, y, typeof c === 'string' ? hx(c) : c, ENC(h, e));
  CR.brood.forEach(([ox, oy, W, H], f) => {
    const wilt = f === 3, spit = f === 2, in_ = f === 1, S = (x, y, c, h, e) => { x = Math.round(x); y = Math.round(y); if (x >= 0 && x < W && y >= 0 && y < H) P(ox + x, oy + y, c, h, e); };
    // the skirt of root she stands in
    for (let y = 50; y < H; y++) for (let x = 6; x < 90; x++) {
      const top = 62 - 11 * Math.sqrt(Math.max(0, 1 - ((x - 48) / 43) ** 2)) + ((x * 7) % 5 === 0 ? 1 : 0) + (hash(x >> 2, 3, 90) > 0.6 ? 1 : 0); if (y < top) continue;
      const ridge = ((x + (y >> 1)) % 6) === 0, vein = ((x * 3 + y) % 23) === 0;
      S(x, y, vein && !wilt ? '#7dffb8' : ridge ? '#2a1226' : y - top < 1.5 ? '#7a4668' : '#4f2a46', vein ? 0.5 : ridge ? 0.12 : 0.35 + Math.min(0.4, (y - top) * 0.08), vein && !wilt ? 0.8 : 0);
    }
    // the stalk: pale, fibred, bellied in the middle; wilted it leans
    const lean = wilt ? 5 : 0, sy0 = wilt ? 30 : 26;
    for (let y = sy0; y < 58; y++) {
      const t = (y - sy0) / (58 - sy0), half = 15 + Math.sin(t * 3.0) * 4 + (in_ ? 1 : 0), cx = 48 + lean * (1 - t);
      for (let x = Math.ceil(cx - half); x <= Math.floor(cx + half); x++) {
        const u = (x - cx) / half, edge = Math.abs(u) > 0.88, fib = ((x * 5 + (y >> 2)) % 7) === 0;
        S(x, y, edge ? '#39483a' : fib ? '#b4c2a0' : wilt ? (u > 0.3 ? '#9a9c78' : '#bcbc94') : u > 0.35 ? '#b9c7a6' : u < -0.5 ? '#f2f7e0' : '#dfe8c8', edge ? 0.15 : 0.45 + (1 - Math.abs(u)) * 0.4, 0);
      }
    }
    // her face, low on the stalk and turned the way she faces: three eyes and the mouth
    const ex = 52 + lean * 0.5, ey = 38 + (wilt ? 3 : 0);
    for (const [dx, dy, r] of [[0, 0, 2], [7, -2, 2], [4, 5, 1]]) for (let j = -r; j <= r; j++) for (let i = -r; i <= r; i++) {
      if (i * i + j * j > r * r + 1) continue; const rim = i * i + j * j > (r - 1) * (r - 1) + 0.5 && r > 1;
      S(ex + dx + i, ey + dy + j, wilt ? (rim ? '#2a2a20' : '#5a5a44') : rim ? '#1a1206' : j < 0 ? '#fff6c0' : '#ffb030', wilt ? 0.2 : rim ? 0.2 : 0.9, wilt || rim ? 0 : 1);
    }
    const mw = spit ? 6 : 5, mh = spit ? 5 : wilt ? 1 : 2, mx = 55 + lean * 0.3, my = 49;
    for (let j = -mh; j <= mh; j++) for (let i = -mw; i <= mw; i++) {
      const q = (i / mw) ** 2 + (j / mh) ** 2; if (q > 1) continue; const lip = q > 0.6;
      S(mx + i, my + j, lip ? '#6a2a3a' : spit && q < 0.3 ? '#d8ff70' : '#1a0812', lip ? 0.3 : 0.1, spit && !lip && q < 0.3 ? 1 : 0);
    }
    if (!wilt) for (let i = -mw + 1; i < mw; i += 2) S(mx + i, my - mh + (spit ? 1 : 0), '#fffbe8', 0.8, 0.2); // teeth
    // gills under the cap
    const gy = wilt ? 31 : 27 - (in_ ? 1 : 0);
    for (let y = gy; y < gy + 4; y++) for (let x = 7; x < 89; x++) { const k = (x - 48) / 42; if (k * k > 1 - (y - gy) * 0.12) continue; const yy = y + (wilt ? Math.round(Math.max(0, x - 40) * 0.2) : 0); S(x, yy, (x % 3) === 0 ? '#5e7460' : (x % 3) === 1 ? '#dbe8cc' : '#9fb59a', 0.25 + (x % 3) * 0.12, 0); }
    // the cap: a dome, freckled with her light; wilted it has slid over one eye and gone the colour of old leaves
    const cy = wilt ? 31 : 28 - (in_ ? 1 : 0), ry = wilt ? 17 : spit ? 23 : in_ ? 26 : 25, rxx = wilt ? 44 : spit ? 47 : 46;
    for (let y = 0; y < cy; y++) for (let x = 0; x < W; x++) {
      const dx = (x - 48) / rxx, dy = (y - cy) / ry, q = dx * dx + dy * dy; if (q > 1) continue;
      const yy = y + (wilt ? Math.round(Math.max(0, x - 40) * 0.2) : 0), edge = q > 0.9 || y === cy - 1, band = dy < -0.62 ? 0 : dy < -0.3 ? 1 : 2;
      const spot = !edge && hash(x >> 2, y >> 2, 95) > 0.74 && ((x & 3) < 3) && ((y & 3) < 3) && !(((x & 3) === 0 || (x & 3) === 2) && ((y & 3) === 0 || (y & 3) === 2));
      const c = edge ? '#0f2a26' : spot ? (wilt ? '#8a8a58' : spit ? '#f6ffb4' : '#b8ffd8') : wilt ? ['#8f8a4e', '#77703c', '#5e582e'][band] : ['#56c7a8', '#3fae94', '#2b8372'][band];
      S(x, yy, c, edge ? 0.1 : 0.5 + (1 - q) * 0.45 - band * 0.06, edge || wilt ? 0 : spot ? (spit ? 1 : 0.75) : 0);
    }
    // her young, growing out of the skirt either side
    for (const [bx, by, r] of [[13, 50, 5], [84, 52, 4], [24, 54, 3]]) {
      for (let y = -r; y <= 0; y++) for (let x = -r; x <= r; x++) { const q = (x / r) ** 2 + (y / r) ** 2; if (q > 1) continue; S(bx + x, by + y, q > 0.7 ? '#0f2a26' : wilt ? '#77703c' : y < -r / 2 ? '#3fae94' : '#2b8372', q > 0.7 ? 0.1 : 0.7, 0); }
      for (let y = 1; y <= r; y++) { S(bx, by + y, '#dfe8c8', 0.6, 0); S(bx - 1, by + y, '#39483a', 0.2, 0); }
      if (!wilt) S(bx - 1, by - r + 2, '#b8ffd8', 0.9, 0.8);
    }
  });
  CR.bulb.forEach(([ox, oy], f) => {
    for (let y = 0; y < 20; y++) for (let x = 0; x < 20; x++) {
      const dx = x - 9.5, dy = y - 9.5, d = Math.hypot(dx, dy); if (d > 9.6) continue;
      const a = Math.atan2(dy, dx), petal = Math.floor((a + Math.PI) / (Math.PI * 2) * 6 + 0.5) % 6, seam = Math.abs(((a + Math.PI) / (Math.PI * 2) * 6 + 0.5) % 1 - 0.5) > 0.42;
      const open = f === 1 || f === 3, core = open ? 5.4 : f === 2 ? 3.2 : 1.3;
      if (d <= core) { // what is inside: her light, an ember, or the rot
        if (f === 1) P(ox + x, oy + y, d < 2.2 ? '#ffffff' : d < 4 ? '#d8ffc0' : '#7dffb8', 0.9, 1);
        else if (f === 3) P(ox + x, oy + y, ((x * 3 + y * 5) % 7) === 0 ? '#d8d040' : d < 2.5 ? '#12060f' : '#3a1440', 0.3, ((x * 3 + y * 5) % 7) === 0 ? 0.9 : 0);
        else if (f === 2) P(ox + x, oy + y, ((x + y * 2) % 5) === 0 ? '#ff7a20' : '#0c0a0a', 0.2, ((x + y * 2) % 5) === 0 ? 0.9 : 0);
        else P(ox + x, oy + y, '#7dffb8', 0.6, 0.7);
        continue;
      }
      const rim = d > 8.6, c = f === 2 ? (rim ? '#0a0808' : seam ? '#050404' : (petal & 1) ? '#2a2422' : '#1c1816') : rim ? '#1e0c1a' : seam ? '#2a1226' : (petal & 1) ? '#6a3a58' : '#4f2a46';
      P(ox + x, oy + y, c, rim ? 0.12 : seam ? 0.1 : 0.4 + (9.6 - d) * 0.05 + (open && d < core + 1.5 ? 0.25 : 0), open && d < core + 1.2 && f === 1 ? 0.5 : 0);
    }
  });
}

// the Queen: a rock-eater the size of a room. Six plates lapped down her back like a woodlouse's, a spine of ore on each and a
// crown of it on her head, jaws that glow like a forge, a pale belly, and behind her the sac her brood comes out of. Drawn into a
// buffer first, so the two poses that move her whole body (reared up, on her back) are only a change of where each dot lands
export function drawQueen(put) {
  const P = (x, y, c, h = 0.5, e = 0) => put(x, y, typeof c === 'string' ? hx(c) : c, ENC(h, e));
  CR.queen.forEach(([ox, oy, W, H], f) => {
    const buf = new Array(W * H).fill(null), rear = f === 3, back = f === 4, open = f === 2 ? 4 : f === 3 ? 3 : f === 1 ? 1 : 0, step = f === 1 ? 1 : 0;
    const set = (x, y, c, h = 0.5, e = 0) => {
      x = Math.round(x); y = Math.round(y);
      if (rear && x > 26) y -= Math.round((x - 26) * 0.22);        // head and shoulders up off the floor
      if (back) y = H + 10 - y;                                     // belly up, her plates on the floor
      if (x >= 0 && x < W && y >= 0 && y < H) buf[y * W + x] = [c, h, e];
    };
    // the sac: thin skin the colour of old wax, veins, and the eggs alight inside it
    for (let y = 18; y < 44; y++) for (let x = 0; x < 27; x++) {
      const dx = (x - 13) / 12.6, dy = (y - 31) / 11.6, q = dx * dx + dy * dy; if (q > 1) continue;
      const vein = ((x * 3 + y * 5) % 13) === 0 || ((x * 7 - y * 2 + 40) % 17) === 0, egg = hash(Math.floor(x / 3), Math.floor(y / 3), 41) > 0.62 && q < 0.7 && (x % 3) < 2 && (y % 3) < 2;
      set(x, y, egg ? '#ffe08a' : vein ? '#7c7a3e' : dy < -0.35 ? '#e6e2a4' : dy > 0.45 ? '#9c9a5a' : '#c6c47e', egg ? 0.6 : 0.3 + (1 - q) * 0.45, egg ? 0.9 : 0);
    }
    // her body: lapped plates above, belly below
    for (let y = 12; y < 45; y++) for (let x = 12; x < 66; x++) {
      const dx = (x - 38) / 25.5, dy = (y - 28) / 15.6, q = dx * dx + dy * dy; if (q > 1) continue;
      if (y >= 37) { const fold = ((x + 1) % 5) === 0; set(x, y, fold ? '#7a5248' : y > 40 ? '#a07262' : '#cfa18c', fold ? 0.18 : 0.34); continue; }
      const u = (x - 12 + (y - 12) * 0.22) / 8.8, t = u - Math.floor(u);         // which plate, and how far along it: the seams lean back
      const seam = t < 0.12, lip = t >= 0.12 && t < 0.24, shade = t > 0.74, skirt = y >= 34;
      const c = seam ? '#160a14' : skirt ? '#2e1428' : lip ? '#d9a0c6' : dy < -0.5 ? (shade ? '#6a3560' : '#8e4f80') : dy < 0.05 ? (shade ? '#4c2444' : '#6a3560') : (shade ? '#361832' : '#4c2444');
      set(x, y, c, seam ? 0.1 : skirt ? 0.25 : 0.42 + (1 - q) * 0.5 + (lip ? 0.12 : 0) - (shade ? 0.1 : 0));
    }
    // a spine of ore on each plate, the tallest in the middle
    for (const [sx, h] of [[17, 4], [26, 7], [35, 9], [44, 8], [52, 6]]) for (let j = 0; j < h; j++) {
      const top = 28 - 15.6 * Math.sqrt(Math.max(0, 1 - ((sx - 38) / 25.5) ** 2)), w = j < h - 5 ? 2 : j < h - 2 ? 1 : 0;
      for (let i = -w; i <= w; i++) set(sx + i - Math.round(j / 4), Math.round(top) + 1 - j, j === h - 1 ? '#ffffff' : i < 0 ? '#ffe9a8' : i > 0 || j === 0 ? '#a8702a' : '#f0b040', 0.92, j === h - 1 ? 1 : i <= 0 ? 0.4 : 0.15);
    }
    // her head: a helm of the same plate, a face of bare bone under it, two eyes that never shut
    for (let y = 17; y < 43; y++) for (let x = 49; x < 75; x++) {
      const dx = (x - 62) / 12.4, dy = (y - 30) / 11.8, q = dx * dx + dy * dy; if (q > 1) continue;
      const helm = dy < -0.12 - dx * 0.25, chin = dy > 0.5;
      const c = helm ? (((x * 2 + y) % 6) === 0 ? '#a25e92' : dy < -0.6 ? '#84487a' : '#5c2c54') : chin ? '#b89a84' : ((x + y * 2) % 7) === 0 ? '#cdbba4' : '#efe2c8';
      set(x, y, c, helm ? 0.55 + (1 - q) * 0.4 : chin ? 0.4 : 0.6 + (1 - q) * 0.3);
    }
    for (let x = 52; x < 73; x++) { const y = Math.round(30 - 0.12 * 11.8 - ((x - 62) / 12.4) * 0.25 * 11.8); set(x, y, '#1c0c1a', 0.2); } // the helm's edge
    for (const [sx, h] of [[53, 6], [58, 10], [63, 8], [68, 5]]) for (let j = 0; j < h; j++) {
      const top = 30 - 11.8 * Math.sqrt(Math.max(0, 1 - ((sx - 62) / 12.4) ** 2)), w = j < h - 5 ? 2 : j < h - 2 ? 1 : 0;
      for (let i = -w; i <= w; i++) set(sx + i + Math.round(j / 3), Math.round(top) + 1 - j, j === h - 1 ? '#ffffff' : i < 0 ? '#ffe9a8' : i > 0 || j === 0 ? '#a8702a' : '#f6b838', 0.95, j === h - 1 ? 1 : i <= 0 ? 0.5 : 0.2);
    }
    for (let j = -1; j < 5; j++) for (let i = -1; i < 6; i++) { const rim = i < 0 || i > 4 || j < 0 || j > 3; if ((i < 0 || i > 4) && (j < 0 || j > 3)) continue; set(63 + i, 25 + j, rim ? '#1c0c1a' : i === 3 ? '#3a0c08' : j === 0 ? '#fff6c0' : j === 3 ? '#ff8a20' : '#ffc040', rim ? 0.2 : 0.9, rim || i === 3 ? 0 : 1); } // her eye, deep in the helm: a slit in it
    set(57, 28, '#1c0c1a', 0.2); set(58, 28, '#ffb030', 0.9, 1); set(59, 28, '#fff6c0', 0.9, 1); set(60, 28, '#1c0c1a', 0.2); set(58, 29, '#7a3a10', 0.5, 0.3); set(59, 29, '#7a3a10', 0.5, 0.3); // and a smaller one behind
    for (const tx of [66, 69, 72]) { set(tx, 36, '#fffbe8', 0.8, 0.2); set(tx, 37, '#d8cbb0', 0.6); }                                                // teeth in the bone
    // the jaws: two hooks as long as a miner's arm, and the red of her throat between them when they open
    for (let k = 0; k < 10; k++) {
      const up = Math.round(open * k / 7) + (k > 6 ? k - 6 : 0) - (k > 8 ? 2 : 0), x = 70 + k;
      for (const sgn of [-1, 1]) {
        const y = 35 + sgn * (2 + up) + (sgn < 0 ? -1 : 2) + (k > 7 ? -sgn * (k - 7) : 0), hot = k > 6;
        set(x, y, hot ? '#fff2c0' : '#ffb850', 0.95, hot ? 1 : 0.75); set(x, y - sgn, hot ? '#ffc060' : '#d8802a', 0.85, 0.5); if (k < 6) set(x, y - sgn * 2, '#8a4416', 0.6, 0.2);
      }
      if (open > 2 && k < 6) for (let y = 34 - up + 2; y <= 36 + up - 1; y++) set(x, y, Math.abs(y - 35) < 2 ? '#ff5a3a' : '#7a0f1a', 0.3, Math.abs(y - 35) < 2 ? 0.55 : 0.15);
    }
    // four legs a side would be a blur: four in all, thick, taking turns, a claw of ore on each
    [20, 31, 42, 53].forEach((lx, n) => {
      const fwd = (n + step) & 1, lift = fwd && !back ? 1 : 0, sway = back ? (n & 1 ? 2 : -2) * (step ? 1 : -1) : 0;
      for (let j = 0; j < 9 - lift; j++) {
        const x = lx + sway * (j / 8) + (fwd ? Math.round(j / 2.5) : -Math.round(j / 4)), knee = j === 3 || j === 4;
        set(x - 1, 38 + j, '#160a14', 0.15); set(x, 38 + j, knee ? '#8e4f80' : '#3a1a34', knee ? 0.5 : 0.3); set(x + 1, 38 + j, knee ? '#6a3560' : '#26101f', 0.3); set(x + 2, 38 + j, '#160a14', 0.15);
      }
      const fx = lx + sway + (fwd ? 3 : -2); for (let i = 0; i < 4; i++) set(fx + i, 47 - lift, i === 3 ? '#fff2c0' : '#f0b040', 0.7, i === 3 ? 0.8 : 0.35);
    });
    // out onto the sheet, with a dark line round all of it
    const at = (x, y) => x >= 0 && x < W && y >= 0 && y < H && buf[y * W + x];
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      const q = buf[y * W + x];
      if (q) P(ox + x, oy + y, q[0], q[1], q[2]);
      else if (at(x - 1, y) || at(x + 1, y) || at(x, y - 1) || at(x, y + 1)) P(ox + x, oy + y, '#16110e', 0.08);
    }
  });
}

// ---------- creatures ----------
function drawCritters(put) {
  const P = (x, y, c, h = 0.5, e = 0) => put(x, y, typeof c === 'string' ? hx(c) : c, ENC(h, e));
  // rock-eater: an armoured grub, plates along its back, a pale belly, mandibles that glow like hot ore
  CR.eater.forEach(([ox, oy], f) => {
    for (let y = 0; y < 14; y++) for (let x = 0; x < 18; x++) {
      const dx = (x - 8.5) / 8.6, dy = (y - 6) / 5.2, q = dx * dx + dy * dy; if (q > 1) continue;
      const edge = q > 0.74, seam = ((x + f) % 4) === 0 && y < 9, belly = y >= 9;
      const c = edge ? '#1c0f18' : belly ? '#b98a7a' : seam ? '#4a2440' : y < 4 ? '#a8688e' : '#7d4468';
      P(ox + x, oy + y, c, edge ? 0.08 : belly ? 0.35 : 0.45 + (1 - q) * 0.5 - (seam ? 0.2 : 0));
    }
    P(ox + 14, oy + 4, '#fff0a0', 0.9, 1); P(ox + 15, oy + 4, '#16080f', 0.2);               // an eye
    const open = f ? 1 : 0;                                                                   // the mandibles work
    for (const k of [0, 1]) { P(ox + 17 + k, oy + 5 - open, '#ffc060', 0.9, 0.7); P(ox + 17 + k, oy + 8 + open, '#ffc060', 0.9, 0.7); } P(ox + 19, oy + 6 - open, '#fff2c0', 0.9, 1); P(ox + 19, oy + 7 + open, '#fff2c0', 0.9, 1);
    for (const lx of [3, 7, 11]) { P(ox + lx + f, oy + 11, '#1c0f18', 0.2); P(ox + lx + f + (f ? 1 : -1), oy + 12, '#1c0f18', 0.2); } // little legs
  });
  // frost mite: a pale bead of a body that glows faintly, six dark legs
  CR.mite.forEach(([ox, oy], f) => {
    for (let y = 0; y < 5; y++) for (let x = 1; x < 7; x++) { const q = Math.hypot((x - 3.5) / 2.9, (y - 2.2) / 2.4); if (q > 1) continue; P(ox + x, oy + y, q > 0.75 ? '#5d8fa8' : y < 2 ? '#f2fdff' : '#bfe6f5', 0.6, q > 0.75 ? 0 : 0.35); }
    P(ox + 5, oy + 2, '#10222c', 0.2); P(ox + 6, oy + 3, '#ff7a6a', 0.5, 0.8);
    for (const lx of [1, 3, 5]) P(ox + lx + (f ? 1 : 0), oy + 5 + ((lx + f) & 1), '#10222c', 0.2);
  });
  // cave eel: a long dark body that tapers to a fin, a pale belly, a ridge of fin along its back, a wide mouth and a glowing lure over its head; it wriggles
  CR.eel.forEach(([ox, oy], f) => {
    for (let x = 0; x < 21; x++) { // x from the head back
      const wave = Math.round(Math.sin((x + f * 3) * 0.6) * Math.min(1.4, x / 7)), th = x < 2 ? 3 : x < 13 ? 4 : x < 17 ? 3 : 2, cy = 5 + wave;
      for (let k = 0; k < th; k++) {
        const y = cy - (th >> 1) + k, top = k === 0, low = k === th - 1, spot = (x * 5 + k * 3) % 7 === 0 && !top && !low;
        P(ox + 21 - x, oy + y, top ? '#11302b' : low ? '#a9ccb0' : spot ? '#5f9a86' : '#2d5a50', top ? 0.3 : low ? 0.5 : 0.55 + (k === 1 ? 0.1 : 0));
      }
      if (x > 4 && x < 15 && (x & 1)) P(ox + 21 - x, oy + cy - (th >> 1) - 1, '#1c4038', 0.25); // the ridge
    }
    for (let k = -2; k <= 2; k++) P(ox, oy + 5 + Math.round(Math.sin(f * 3 * 0.6 + 12) * 1.4) + k, '#1c4038', 0.3); // the tail fin
    P(ox + 21, oy + 5, '#08100e', 0.1); P(ox + 20, oy + 6, '#08100e', 0.1); P(ox + 19, oy + 4, '#ffe9a0', 0.9, 0.8); // the mouth, an eye
    P(ox + 18, oy + 2, '#1e403a', 0.4); P(ox + 19, oy + 1, '#1e403a', 0.4); P(ox + 20, oy + 0, '#1e403a', 0.4); P(ox + 22, oy + 0, '#b8ffcc', 0.9, 1); P(ox + 21, oy + 0, '#7dffb0', 0.8, 0.9); P(ox + 22, oy + 1, '#7dffb0', 0.8, 0.9); // the lure
  });
  // magma hound: low and long, a crust of black rock cracked through with fire, a mane of flame along its back, a burning tail, eyes like
  // coals and a jaw full of light; two strides of its legs
  CR.hound.forEach(([ox, oy], f) => {
    // the body: a long low lump, its back glowing along the top edge so it reads against the dark, cracks of fire all through it
    for (let y = 2; y <= 10; y++) for (let x = 3; x <= 16; x++) {
      const q = ((x - 9.5) / 7) ** 2 + ((y - 6.6) / 3.6) ** 2; if (q > 1) continue;
      const crack = ((x * 3 + y * 5 + f * 2) % 6 === 0 || (x + y * 2) % 9 === 0) && q < 0.85, rim = q > 0.7 && y < 6.6, belly = y >= 9;
      P(ox + x, oy + y, crack ? '#ffb848' : rim ? '#ff7a26' : belly ? '#1a0f0b' : (x + y) & 1 ? '#4a2c22' : '#3c241c', crack ? 0.45 : rim ? 0.7 : belly ? 0.3 : 0.55, crack ? 0.9 : rim ? 0.55 : 0);
    }
    // the head, thrust forward and low: a snout, a jaw lit from inside, an eye like a coal
    for (let y = 3; y <= 9; y++) for (let x = 15; x <= 21; x++) {
      const inHead = (y >= 3 && y <= 7 && x <= 19) || (y >= 5 && y <= 8 && x <= 21); if (!inHead) continue;
      const mouth = y === 7 && x >= 18, jaw = y === 8, top = y === 3 || (y === 5 && x >= 20);
      P(ox + x, oy + y, mouth ? '#ff8a20' : jaw ? '#2a1610' : top ? '#ff7a26' : '#4a2c22', mouth ? 0.35 : jaw ? 0.35 : top ? 0.7 : 0.55, mouth ? 1 : top ? 0.5 : 0);
    }
    P(ox + 17, oy + 4, '#fff27a', 0.7, 1); P(ox + 18, oy + 4, '#ffd040', 0.7, 1); P(ox + 20, oy + 8, '#ffe0a0', 0.5, 0.8); P(ox + 18, oy + 8, '#ffe0a0', 0.5, 0.8); // the eye, fangs
    for (const x of [5, 7, 9, 11, 13, 15]) { const tall = (x + f * 2) % 4 === 1; P(ox + x, oy + 2, '#ff6a10', 0.5, 0.9); if (tall) P(ox + x, oy + 1, '#ffc040', 0.5, 1); } // the mane
    for (let k = 0; k < 4; k++) P(ox + 3 - k, oy + 5 + ((k + f) & 1) - (k >> 1), k ? '#ff5a10' : '#ffa030', 0.4, 1 - k * 0.15); // the tail
    const legs = f ? [[5, 1], [7, -1], [13, -1], [15, 1]] : [[5, -1], [7, 1], [13, 1], [15, -1]];
    for (const [x, d] of legs) { P(ox + x, oy + 11, '#3a2018', 0.45); P(ox + x + (d > 0 ? 1 : 0), oy + 12, '#3a2018', 0.4); P(ox + x + d, oy + 13, '#ff7a26', 0.35, 0.6); }
  });
  // a turret of the first people's: a low armoured dome on a foot plate, a slot of an eye across its front and a short barrel; asleep
  // the eye is dark, awake it burns. Frames 2 and 3 are the same hung from a roof
  CR.turret.forEach(([ox, oy], f) => {
    const awake = f & 1, roof = f >= 2, Y = y => roof ? 13 - y : y;
    for (let y = 0; y < 14; y++) for (let x = 0; x < 18; x++) {
      const plate = y >= 11 && x >= 1 && x <= 16, dome = Math.hypot((x - 8.5) / 7.5, (y - 10.5) / 8) <= 1 && y <= 10;
      if (!plate && !dome) continue;
      const eye = dome && y >= 5 && y <= 6 && x >= 4 && x <= 14, rim = dome && Math.hypot((x - 8.5) / 7.5, (y - 10.5) / 8) > 0.86, rivet = plate && (x === 2 || x === 15) && y === 12;
      P(ox + x, oy + Y(y), eye ? (awake ? (x === 12 || x === 13 ? '#ffe9b0' : '#ff5a3a') : '#141a1a') : rivet ? '#8fa39c' : plate ? '#2a3331' : rim ? '#1b2423' : y < 4 ? '#5d7470' : '#3e524e', eye ? 0.7 : plate ? 0.3 : 0.5 + (10 - y) * 0.03, eye && awake ? 1 : 0);
    }
    for (let x = 14; x < 18; x++) { P(ox + x, oy + Y(7), '#26302e', 0.6); P(ox + x, oy + Y(8), '#4a5c58', 0.7); } // the barrel
    if (awake) P(ox + 17, oy + Y(7), '#ff8a4a', 0.6, 0.9);
  });
  // a strider: a boxy body the size of a dog on two long jointed legs, a lamp of an eye. Asleep it squats, legs folded under it
  CR.strider.forEach(([ox, oy], f) => {
    const sit = f === 0, by = sit ? 9 : 2;
    for (let y = by; y < by + 8; y++) for (let x = 2; x < 14; x++) { const edge = y === by || y === by + 7 || x === 2 || x === 13, vent = y === by + 5 && x >= 4 && x <= 9 && (x & 1); P(ox + x, oy + y, edge ? '#1c2524' : vent ? '#10ff9a' : y < by + 3 ? '#61787a' : '#435755', edge ? 0.3 : 0.55 + (by + 7 - y) * 0.02, vent && !sit ? 0.5 : 0); }
    for (let y = by + 2; y < by + 5; y++) for (let x = 11; x < 15; x++) P(ox + x, oy + y, x >= 13 && y === by + 3 ? (sit ? '#203030' : '#ffef9a') : '#2e3b3a', 0.65, x >= 13 && y === by + 3 && !sit ? 1 : 0); // the head and its eye
    const legs = sit ? [[4, 0], [10, 0]] : f === 1 ? [[4, -2], [10, 2]] : [[4, 2], [10, -2]];
    for (const [lx, sw] of legs) { if (sit) { for (let x = lx - 1; x <= lx + 2; x++) P(ox + x, oy + 18, '#2a3533', 0.4); P(ox + lx, oy + 17, '#2a3533', 0.4); continue; } for (let k = 0; k < 10; k++) { const kx = Math.round(lx + (k < 5 ? sw * k / 5 : sw * (10 - k) / 5)); P(ox + kx, oy + 10 + k, k === 5 ? '#7f9a94' : '#2a3533', 0.45); } P(ox + lx - 1, oy + 19, '#1c2524', 0.3); P(ox + lx + 1, oy + 19, '#1c2524', 0.3); }
  });
  // the Warden: the first people's guard, twice a miner's height. A hunched gunmetal body on two thick legs, a small head with one
  // slot of an eye, a gun for a right arm, a lamp slung under its belly, and on its back a pack with the hatch over its core. Its eye
  // and lamp are dark here: the game lights them. Rust where the plates meet
  CR.ward.forEach(([ox, oy], f) => {
    const kneel = f === 2, dead = f === 3, dy = kneel ? 12 : 0, stride = f === 1 ? 3 : 0;
    const Q = (x, y, c, h, e) => { if (x >= 0 && x < 72 && y >= 0 && y < 60) P(ox + x, oy + y, c, h, e); };
    const plate = (x0, y0, x1, y1, h, rust) => { for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) { const edge = y === y0 || y === y1 || x === x0 || x === x1, rivet = !edge && (x === x0 + 2 || x === x1 - 2) && (y === y0 + 2 || y === y1 - 2), r = rust && ((x * 7 + y * 13) % 17 === 0); Q(x, y, edge ? '#151c1b' : rivet ? '#8fa39c' : r ? '#6a3a22' : y < y0 + 3 ? '#62797a' : (x + y) % 9 === 0 ? '#34453f' : '#3e524e', edge ? 0.25 : h + (1 - (y - y0) / Math.max(1, y1 - y0)) * 0.12); } };
    if (dead) { // a wreck: the body on its side, the legs out straight, the head off by its feet
      plate(10, 40, 50, 57, 0.45, true); plate(2, 44, 12, 56, 0.4, true);
      for (let x = 50; x < 70; x++) for (let y = 50; y < 58; y++) Q(x, y, y === 50 || y === 57 ? '#151c1b' : '#2a3331', 0.35);
      plate(58, 40, 68, 48, 0.4, false); for (let x = 60; x < 66; x++) Q(x, 44, '#141a1a', 0.3);
      for (let k = 0; k < 9; k++) Q(14 + k * 4, 39 - (k & 1), '#6a3a22', 0.4); return;
    }
    // the legs: thigh down to the knee, shin down to a wide foot. On its knees, the shins lie along the floor behind it
    for (const [hx, sw] of [[24, -stride], [44, stride]]) {
      if (kneel) { for (let y = 44; y < 54; y++) for (let x = hx - 4; x <= hx + 4; x++) Q(x, y, x === hx - 4 || x === hx + 4 ? '#151c1b' : '#2a3331', 0.4); for (let y = 54; y < 60; y++) for (let x = hx - 14; x <= hx + 4; x++) Q(x, y, y === 54 || y === 59 ? '#151c1b' : '#33423f', 0.35); continue; }
      for (let y = 34; y < 46; y++) for (let x = hx - 4; x <= hx + 4; x++) Q(x + Math.round(sw * (y - 34) / 12), y, x === hx - 4 || x === hx + 4 ? '#151c1b' : '#2f3d3a', 0.42);
      for (let y = 46; y < 56; y++) for (let x = hx - 3; x <= hx + 3; x++) Q(x + sw, y, x === hx - 3 || x === hx + 3 ? '#151c1b' : '#3a4b47', 0.45);
      for (let x = hx - 6; x <= hx + 7; x++) for (let y = 56; y < 60; y++) Q(x + sw, y, y === 56 ? '#5d7470' : '#26302e', 0.35);
      for (let y = 44; y < 48; y++) for (let x = hx - 2; x <= hx + 2; x++) Q(x + sw, y, '#8a5a32', 0.5); // (the knee joint, worn bright)
    }
    // the pack on its back and the hatch over the core
    plate(3, 9 + dy, 16, 31 + dy, 0.5, true);
    for (let y = -4; y <= 4; y++) for (let x = -4; x <= 4; x++) { const q = Math.hypot(x, y); if (q <= 4.2) Q(10 + x, 20 + dy + y, q > 3.2 ? '#151c1b' : '#22302d', 0.3); }
    // the body: hunched forward, its shoulders above its head
    plate(14, 6 + dy, 56, 36 + dy, 0.55, true);
    for (let x = 18; x < 52; x += 6) for (let y = 12 + dy; y < 34 + dy; y++) Q(x, y, '#2a3633', 0.45);
    // the lamp slung under its belly (the beam comes out of it)
    for (let y = 37 + dy; y < 42 + dy; y++) for (let x = 40; x < 56; x++) Q(x, y, y === 37 + dy || y === 41 + dy ? '#151c1b' : x > 51 ? '#141a1a' : '#2a3331', 0.4);
    // the head, low in front of the shoulders, one slot of an eye
    plate(42, 1 + dy, 58, 12 + dy, 0.6, false); for (let x = 47; x < 57; x++) { Q(x, 5 + dy, '#141a1a', 0.3); Q(x, 6 + dy, '#141a1a', 0.3); }
    // the gun arm: a shoulder, a forearm and a long barrel
    plate(50, 14 + dy, 60, 24 + dy, 0.55, false);
    for (let x = 58; x < 72; x++) for (let y = 18 + dy; y < 23 + dy; y++) Q(x, y, y === 18 + dy ? '#5d7470' : y === 22 + dy ? '#151c1b' : '#26302e', 0.5);
    for (let y = 18 + dy; y < 23 + dy; y++) Q(71, y, '#0c0f0f', 0.4);
  });
  // the Ferryman's head: long and flat like an eel's, slate black over a pale belly, milky eyes, a jaw of needles, and on a stalk over
  // its brow the lantern it is named for. Frames: jaws shut, jaws wide, and flinching (eyes screwed shut, jaws gaping, lantern dim)
  CR.ferry.forEach(([ox, oy], f) => {
    const gape = f === 0 ? 0 : f === 1 ? 6 : 4;
    for (let y = 0; y < 30; y++) for (let x = 0; x < 52; x++) {
      const t = x / 51, top = 13 - 7 * Math.sin(Math.min(1, t * 1.35) * Math.PI / 2) + t * 3, bot = 17 + 6 * Math.sin(Math.min(1, t * 1.35) * Math.PI / 2) - t * 4.5; // (the skull: wide behind, tapering to the snout)
      const jawTop = 16 - gape * t * 0.5, jawBot = 16 + gape * t * 0.6, upper = y >= top && y < jawTop, lower = y > jawBot && y <= bot;
      if (!upper && !lower) { if (gape && y >= jawTop && y <= jawBot && x > 18 && x < 50 && y > top && y < bot) P(ox + x, oy + y, y === Math.round(jawTop) || y === Math.round(jawBot) ? '#c84a5a' : '#2a0a12', 0.15, 0); continue; }
      const edge = y <= top + 1 || y >= bot - 1, belly = lower || (upper && y > jawTop - 2), spot = ((x * 7 + y * 3) % 11 === 0) && !edge && !belly;
      P(ox + x, oy + y, edge ? '#0b1416' : belly ? (lower ? '#9fb5a8' : '#5c7468') : spot ? '#3f6a64' : (x + y) & 1 ? '#1d2e30' : '#18282a', edge ? 0.25 : belly ? 0.45 : 0.6 + (1 - Math.abs(y - (top + 3)) / 10) * 0.2, spot ? 0.25 : 0);
    }
    // the teeth: needles along both jaws, longest at the front
    for (let x = 22; x < 50; x += 3) { const t = x / 51, jt = Math.round(16 - gape * t * 0.5), jb = Math.round(16 + gape * t * 0.6), n = 1 + (x > 40 ? 1 : 0); for (let k = 0; k < n; k++) { P(ox + x, oy + jt + k, '#f2f0e0', 0.8, 0.1); P(ox + x + 1, oy + jb - k, '#e6e2d0', 0.8, 0.1); } }
    // the eyes: big, milky and blind, or screwed shut
    for (const [ex, ey] of [[28, 11]]) for (let y = -2; y <= 2; y++) for (let x = -2; x <= 2; x++) { if (x * x + y * y > 5) continue; P(ox + ex + x, oy + ey + y, f === 2 ? (y === 0 ? '#0b1416' : '#1d2e30') : x * x + y * y < 2 ? '#f4fff8' : '#a8d8c8', 0.7, f === 2 ? 0 : 0.55); }
    // the stalk and the lantern on it, hanging forward over the snout
    for (let k = 0; k < 14; k++) { const x = 22 + k * 1.6, y = 7 - Math.sin(k / 13 * Math.PI) * 6; P(ox + Math.round(x), oy + Math.round(y), '#2c4440', 0.5, 0.05); }
    const lx = 45, ly = 9, lit = f === 2 ? 0.35 : 1;
    for (let y = -3; y <= 3; y++) for (let x = -3; x <= 3; x++) { const q = Math.hypot(x, y); if (q > 3.2) continue; P(ox + lx + x, oy + ly + y, q < 1.4 ? '#fffbe0' : q < 2.4 ? (f === 2 ? '#7a8a60' : '#d8ffb0') : '#4a7a50', 0.8, q < 2.4 ? lit * (1 - q * 0.15) : 0.2 * lit); }
    // the gill slits and a fin along the back of the head
    for (let k = 0; k < 3; k++) for (let y = 13; y < 21; y++) P(ox + 8 + k * 3, oy + y, '#0b1416', 0.3);
    for (let x = 0; x < 16; x++) { const h = 2 + ((x + f) % 4 === 0 ? 1 : 0); for (let y = 0; y < h; y++) P(ox + x, oy + Math.round(9 - x * 0.2) - y, '#24403c', 0.45, 0.05); }
  });
  // a coil of the Ferryman's body, end on: a thick round of slate-black hide over a pale belly, with a row of lights down its flank
  CR.coil.forEach(([ox, oy], f) => {
    for (let y = 0; y < 22; y++) for (let x = 0; x < 22; x++) {
      const dx = x - 10.5, dy = y - 10.5, q = Math.hypot(dx, dy) / 10.4; if (q > 1) continue;
      const edge = q > 0.86, belly = dy > 3.5, light = Math.abs(dy - 1) < 1.2 && ((x + 2) % 4 === 0) && !edge, spot = ((x * 5 + y * 7) % 13 === 0) && !edge && !belly;
      P(ox + x, oy + y, edge ? (dy < -6 ? '#4a7a70' : '#0a1214') : light ? (f ? '#d8ffb0' : '#6aa080') : belly ? '#7e9488' : spot ? '#3a625c' : (x + y) & 1 ? '#22383a' : '#1c3032', edge ? 0.2 : 0.4 + (1 - q) * 0.4, light ? (f ? 0.95 : 0.55) : spot ? 0.2 : edge && dy < -6 ? 0.15 : 0);
    }
  });
  // nerve knot: a swollen, veined lump grown out of the chamber wall, its core glowing; the second frame is it clenched on a beat
  CR.knot.forEach(([ox, oy], f) => {
    const R = f ? 7.2 : 8.2;
    for (let y = 0; y < 18; y++) for (let x = 0; x < 18; x++) {
      const dx = x - 8.5, dy = y - 8.5, q = Math.hypot(dx, dy) / R; if (q > 1) continue;
      const vein = ((Math.round(Math.atan2(dy, dx) * 3) + 12) % 3 === 0) && q > 0.35, edge = q > 0.82;
      P(ox + x, oy + y, edge ? '#3a0f1c' : q < 0.3 ? (f ? '#ffd0a0' : '#ff9a6a') : vein ? '#9c1f3a' : q < 0.55 ? '#e0566a' : '#b83450', edge ? 0.15 : 0.35 + (1 - q) * 0.4, q < 0.3 ? 0.9 : vein ? 0.3 : 0);
    }
    for (const [x, y] of [[1, 9], [16, 7], [8, 1], [9, 16]]) P(ox + x, oy + y, '#6a1a2c', 0.2); // roots into the wall
  });
  // antibody: a pale, three-pronged cell, a stem and two arms with fat glowing tips; the third frame has its arms clamped shut, tips gone red
  CR.anti.forEach(([ox, oy], f) => {
    const blob = (cx, cy, r, col, edge, h, e) => { for (let y = Math.floor(cy - r - 1); y <= cy + r + 1; y++) for (let x = Math.floor(cx - r - 1); x <= cx + r + 1; x++) { const q = Math.hypot(x - cx, y - cy) / r; if (q > 1) continue; P(ox + x, oy + y, q > 0.7 ? edge : col, q > 0.7 ? 0.2 : h, q > 0.7 ? 0 : e); } };
    const arm = (x0, y0, x1, y1) => { const n = Math.ceil(Math.hypot(x1 - x0, y1 - y0) * 2); for (let k = 0; k <= n; k++) { const x = Math.round(x0 + (x1 - x0) * k / n), y = Math.round(y0 + (y1 - y0) * k / n); P(ox + x, oy + y, '#e9cdd4', 0.45); P(ox + x + 1, oy + y, '#7a4656', 0.2); } };
    const spread = f === 0 ? 5 : f === 1 ? 4 : 2, tip = f === 2 ? '#ff4a5e' : '#fff0c8';
    arm(7, 7, 7, 12); arm(7, 7, 7 - spread, 2 + (f === 2 ? 2 : 0)); arm(7, 7, 7 + spread, 2 + (f === 2 ? 2 : 0));
    blob(7, 7, 2.6, '#f4dde2', '#6a3a4c', 0.6, 0);
    for (const [x, y] of [[7 - spread, 2 + (f === 2 ? 2 : 0)], [7 + spread, 2 + (f === 2 ? 2 : 0)], [7, 12]]) blob(x, y, 1.7, tip, '#6a3a4c', 0.8, 0.85);
  });
  // spore walker: a fat mushroom on two stub legs; the third frame is the cap swollen tight and about to go
  CR.walker.forEach(([ox, oy], f) => {
    const big = f === 2, cw = big ? 7.9 : 6.8, chh = big ? 9.4 : 7.4, base = big ? 10 : 9;
    for (let y = 0; y <= base; y++) for (let x = 0; x < 16; x++) {
      const dx = (x - 7.5) / cw, dy = (y - base) / chh, q = dx * dx + dy * dy; if (q > 1) continue;
      const edge = q > 0.74 || y === base, spot = !edge && ((x * 5 + y * 3) % 7) === 0;
      P(ox + x, oy + y, edge ? '#0f2a26' : spot ? (big ? '#f6ffb4' : '#b8ffd8') : big ? (y < 5 ? '#cfee70' : '#93c44e') : (y < 4 ? '#3fae94' : '#2b8372'), edge ? 0.1 : 0.5 + (1 - q) * 0.45, edge ? 0 : spot ? (big ? 1 : 0.6) : big ? 0.4 : 0);
    }
    for (let x = 4; x < 12; x++) P(ox + x, oy + base + 1, (x & 1) ? '#dbe8cc' : '#8da58c', 0.3);                           // gills
    for (let y = base + 2; y < 17; y++) for (let x = 5; x < 11; x++) { const e = x === 5 || x === 10; P(ox + x, oy + y, e ? '#3d4a3c' : y > 14 ? '#a9b89b' : '#e2ead0', e ? 0.15 : 0.6); } // the stalk
    P(ox + 8, oy + base + 3, '#0c1410', 0.2); P(ox + 10, oy + base + 3, '#0c1410', 0.2); P(ox + 9, oy + base + 5, big ? '#0c1410' : '#77806a', 0.3); // two eyes, and a mouth it opens at the end
    const [la, lb] = big ? [4, 11] : f ? [5, 9] : [6, 10];
    for (const [lx, up] of [[la, f === 1 ? 1 : 0], [lb, 0]]) { P(ox + lx, oy + 17 - up, '#3d4a3c', 0.2); P(ox + lx, oy + 18 - up, '#3d4a3c', 0.2); P(ox + lx + (lx < 8 ? -1 : 1), oy + 19 - up, '#1d2620', 0.2); P(ox + lx, oy + 19 - up, '#1d2620', 0.2); }
  });
  // glass crawler: a blind, flat thing under a shell of grown crystal; and the same with the shell knocked off (soft, pink, and angry)
  for (const [name, bare] of [['crawler', 0], ['crawlerBare', 1]]) CR[name].forEach(([ox, oy], f) => {
    for (let y = 7; y < 14; y++) for (let x = 1; x < 21; x++) {
      const dx = (x - 10.5) / 10, dy = (y - 13.5) / 7, q = dx * dx + dy * dy; if (q > 1) continue;
      const edge = q > 0.76, fold = bare && ((x * 3 + y) % 5) === 0;
      P(ox + x, oy + y, edge ? '#120d1c' : bare ? (fold ? '#7d4a66' : y < 10 ? '#d3a0b0' : '#a8788e') : (y < 10 ? '#5b5f8a' : '#3d3f63'), edge ? 0.1 : 0.4 + (1 - q) * 0.35);
    }
    P(ox + 18, oy + 12, '#1a0f1f', 0.1); P(ox + 19, oy + 12, '#f4f0ff', 0.8, 0.4); P(ox + 20, oy + 11, '#f4f0ff', 0.8, 0.4); P(ox + 17, oy + 11, '#f4f0ff', 0.7, 0.3); // a mouth and no eyes
    for (const lx of [3, 8, 13]) { P(ox + lx + (f ? 1 : 0), oy + 14, '#120d1c', 0.2); P(ox + lx + (f ? 2 : -1), oy + 15, '#120d1c', 0.2); P(ox + lx + 3 - (f ? 1 : 0), oy + 14, '#120d1c', 0.2); }
    // the shell: five blades of crystal up its back (or the stumps of them)
    for (const [sx, h, lean] of [[3, 4, -1], [7, 7, 0], [11, 9, 0], [15, 6, 1], [18, 4, 1]]) {
      const tall = bare ? (sx % 4 === 3 ? 2 : 1) : h;
      for (let j = 0; j < tall; j++) {
        const half = bare ? 0 : Math.min(2, Math.floor((j + 1) / 2.6)), cx = sx + Math.round(lean * (tall - 1 - j) / 3), y = 9 - tall + j; if (y < 0) continue;
        for (let i = -half; i <= half; i++) P(ox + cx + i, oy + y, bare ? '#6aa9c2' : j === tall - 1 ? '#3b8fb0' : i < 0 ? '#eafcff' : i > 0 ? '#59b8d8' : j === 0 ? '#ffffff' : '#a6ecff', bare ? 0.5 : 0.95 - j * 0.03, bare ? 0 : j === 0 ? 0.9 : i === 0 ? 0.4 : 0.2);
      }
    }
  });
}
