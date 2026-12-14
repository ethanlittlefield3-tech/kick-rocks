// ---------- art drawn in code: the rock textures and every sprite, with a height per pixel for the lighting ----------
// Each pixel stores a colour and, in alpha, how it is lit:
//   alpha 0: empty · up to 0.7: height (0 deep, 0.7 high), the light pass turns it into a normal · 0.75..1: glows by itself
import { hash, NMAT } from './world.js';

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
const GEN = [
  null,
  // regolith: rusty, crumbly, small cells
  ROCKY(['#6e3f2b', '#804b32', '#5c3424', '#8d5838', '#744430'], 8, 11, { pebbles: 1 }),
  // rock: cold grey-violet slabs with strata
  ROCKY(['#4b4654', '#58525f', '#403b48', '#625b6b'], 16, 12, { strata: 1, squash: 1.4 }),
  // bedrock: near black, flat
  ROCKY(['#211f28', '#28252f', '#1b1a21'], 16, 13, { flat: 0.6 }),
  // sand: loose grains and ripples
  (x, y) => { const g = hp(x, y, 14, 128), rip = vnp(x * 0.125, y * 0.5, 15, 16); let c = hx(['#b48c55', '#c49e62', '#a07a47', '#d2ae72'][Math.floor(g * 4)]); c = c.map(v => v * (0.88 + rip * 0.2)); return [c, 0.3 + g * 0.25 + rip * 0.2, 0]; },
  // ore: rock with copper-gold nuggets that catch the light
  (x, y) => {
    const base = ROCKY(['#4f4650', '#5a4f57', '#463e47'], 16, 16, { strata: 1 })(x, y), { edge, r } = cells(x, y, 8, 17);
    if (r < 0.34 && edge > 1.2) { const n = vnp(x * 0.5, y * 0.5, 18, 64); let c = hx(n > 0.5 ? '#e0a040' : '#b8702c'); let e = 0; if (hp(x, y, 19, 128) < 0.1 && edge > 2.2) { c = hx('#fff0b0'); e = 0.9; } return [c, 0.55 + clamp(edge / 4) * 0.4, e]; }
    return base;
  },
  // crystal: dark rock full of cyan glass
  (x, y) => {
    const { edge, r } = cells(x, y, 8, 20, 0.7);
    if (r < 0.55) { const t = clamp(edge / 4); let c = [0.18 + t * 0.35, 0.55 + t * 0.4, 0.75 + t * 0.25]; let e = edge > 2.6 ? 0.35 : 0; if (hp(x, y, 21, 128) < 0.05 && edge > 2) { c = [0.85, 1, 1]; e = 1; } return [c, 0.45 + t * 0.5, e]; }
    return ROCKY(['#2c2a36', '#34303f'], 8, 22)(x, y);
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
  (x, y) => { const g = hp(x >> 2, y >> 2, 30, 32), f = hp(x, y, 31, 128); let c = hx(['#7a4a33', '#8b563a', '#66392a', '#96603f'][Math.floor(g * 4)]); c = c.map(v => v * (0.85 + f * 0.25)); const lx = (x & 3) - 1.5, ly = (y & 3) - 1.5; return [c, 0.75 - (lx * lx + ly * ly) * 0.11, 0]; },
  // gravel: loose grey stones
  (x, y) => { const g = hp(x >> 2, y >> 2, 32, 32), f = hp(x, y, 33, 128); let c = hx(['#5f5968', '#6c6675', '#524c5b', '#77717f'][Math.floor(g * 4)]); c = c.map(v => v * (0.85 + f * 0.22)); const lx = (x & 3) - 1.5, ly = (y & 3) - 1.5; return [c, 0.85 - (lx * lx + ly * ly) * 0.13, 0]; },
  // water: the shader draws it; this is only its colour
  () => [[0.12, 0.32, 0.5], 0.3, 0],
  // door: hazard-striped plate (miners walk through; the game draws the open and shut halves)
  (x, y) => { const st = (((x + y) >> 2) & 1); return [hx(st ? '#e0a020' : '#23211f'), (y & 7) === 0 ? 0.2 : 0.6, 0]; },
];

export function makeTileAtlas() {
  const d = new Uint8Array(ATLAS_W * ATLAS_H * 4);
  const put = (x, y, c, a) => { const o = (y * ATLAS_W + x) * 4; d[o] = clamp(c[0]) * 255; d[o + 1] = clamp(c[1]) * 255; d[o + 2] = clamp(c[2]) * 255; d[o + 3] = a; };
  for (let m = 1; m < NMAT; m++) for (let y = 0; y < 128; y++) for (let x = 0; x < 128; x++) { const [c, h, e] = GEN[m](x, y); put(x, m * 128 + y, c, ENC(h, e)); }
  return d;
}
// the colour the top edge of each material gets (dust, frost, rust)
export const RIM = [[0, 0, 0], [0.72, 0.5, 0.36], [0.55, 0.53, 0.6], [0.2, 0.19, 0.24], [0.86, 0.72, 0.5], [0.62, 0.55, 0.52], [0.45, 0.8, 0.9], [0.9, 0.97, 1], [0.6, 0.63, 0.7], [0.75, 0.2, 0.25], [0.7, 0.48, 0.34], [0.6, 0.58, 0.66], [0.55, 0.85, 1], [0.9, 0.7, 0.3]];

// ---------- sprites ----------
export const SPR_W = 512, SPR_H = 256;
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
export const SP = { boulder: [144, 0, 16, 16], ore: [160, 0, 8, 8], shard: [168, 0, 8, 8], white: [176, 0, 2, 2], aim: [180, 0, 16, 16], chunk: [196, 0, 6, 6], ice: [204, 0, 8, 8] };
export const pickFrame = i => [144 + (i % 8) * 20, 32 + Math.floor(i / 8) * 20, 20, 20];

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
  // the pickaxe at 16 angles, pivot in the middle of its 20 x 20 cell
  for (let f = 0; f < 16; f++) {
    const [ox, oy] = pickFrame(f), a = (f / 16) * Math.PI * 2, cx = 10, cy = 10, dx = Math.cos(a), dy = Math.sin(a), px = -dy, py = dx;
    const dot = (x, y, c, h, e) => put(ox + Math.round(x), oy + Math.round(y), c, ENC(h, e));
    for (let t = -1; t <= 8; t += 0.5) dot(cx + dx * t, cy + dy * t, hx('#7a5232'), 0.55);
    for (let t = -4; t <= 4; t += 0.5) { const bend = (t * t) * 0.06; dot(cx + dx * (8 - bend) + px * t, cy + dy * (8 - bend) + py * t, t > 3 ? [1, 1, 1] : hx('#c9ced4'), 0.9, 0); }
    dot(cx + dx * 7.6 + px * 4.4, cy + dy * 7.6 + py * 4.4, [1, 1, 0.9], 0.9, 0.7);
  }
  return d;
}
