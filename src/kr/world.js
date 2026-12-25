// ---------- the world: fine grains of rock, 4 px each, made from the seed, then carved, crumbled and flooded ----------
// Every machine builds the same world from the seed (integer hashes and plain arithmetic only, so every browser
// gets the same numbers). After that only the host changes it: burning, bites, cave-ins, falling rubble, flowing water.
// The host sends the grains that changed; a late joiner gets every grain changed since the world was made.
//
// Two grids share the space: grains (CELL = 4 px, CW x CH) hold the rock, and tiles (TILE = 16 px, TW x TH) are
// the coarser squares the light map and a few counts use.
import { TR } from './planet.js';

export const CELL = 4, TILE = 16, CPT = TILE / CELL;
export const TW = 200, TH = 150, CW = TW * CPT, CH = TH * CPT, NC = CW * CH;
export const W = TW, H = TH; // the world in tiles, for things that think in tiles
export const WPX = CW * CELL, HPX = CH * CELL;
export const M = { AIR: 0, DIRT: 1, ROCK: 2, BED: 3, SAND: 4, ORE: 5, CRYST: 6, ICE: 7, METAL: 8, HEART: 9, SOIL: 10, GRAVEL: 11, WATER: 12, DOOR: 13, FOAM: 14, BRACE: 15, SCRAP: 16, FUNGUS: 17, FLESH: 18, BONE: 19, ROOT: 20, LAVA: 21, ALLOY: 22 };
// hard: how much a grain takes before it breaks (0: nothing a miner carries can). snd: the sound a hit makes.
// rub + rubP: the loose stuff a broken grain may leave. drop + per: a pickup for every `per` grains broken.
// fall: loose, it falls and piles. liquid: it flows. door: miners walk through it, nothing else does.
export const MAT = [
  { n: 'air' },
  { n: 'regolith', solid: 1, hard: 2, snd: 'soft', rub: 10, rubP: 0.16, heal: 1 }, // heal: the planet grows it back where the crew dug it out
  { n: 'rock', solid: 1, hard: 4, snd: 'rock', rub: 11, rubP: 0.12, heal: 1 },
  { n: 'bedrock', solid: 1, hard: 0, snd: 'metal' },
  { n: 'sand', solid: 1, hard: 1, snd: 'soft', fall: 1, rub: 4, rubP: 0.3 },
  { n: 'ore', solid: 1, hard: 5, snd: 'rock', drop: 'ore', per: 7, rub: 11, rubP: 0.08 },
  { n: 'crystal', solid: 1, hard: 7, snd: 'glass', drop: 'shard', per: 8 },
  { n: 'ice', solid: 1, hard: 3, snd: 'glass', drop: 'ice', per: 9 },
  { n: 'hull', solid: 1, hard: 0, snd: 'metal' },
  { n: 'heart', solid: 1, hard: 0, snd: 'flesh' },
  { n: 'soil', solid: 1, hard: 1, snd: 'soft', fall: 1 },
  { n: 'gravel', solid: 1, hard: 1, snd: 'rock', fall: 1 },
  { n: 'water', liquid: 1 },
  { n: 'door', solid: 1, hard: 0, snd: 'metal', door: 1 },
  { n: 'foam', solid: 1, hard: 1, snd: 'soft' }, // sprayed from the foam gun: sets where it lands, holds a roof, burns off easily
  { n: 'brace', solid: 1, hard: 9, snd: 'metal' }, // a steel beam the crew built: holds whatever rock touches it
  { n: 'scrap', solid: 1, hard: 6, snd: 'metal', drop: 'ore', per: 12, rub: 11, rubP: 0.05 }, // the wreck of the Lucky Strike: plating a burner can cut up, and the reactor will burn
  { n: 'fungus', solid: 1, hard: 1, snd: 'soft', rub: 10, rubP: 0.1, heal: 1 }, // the Bloom's glowing growth: mats on the walls and mushrooms the size of trees
  { n: 'flesh', solid: 1, hard: 2, snd: 'flesh', rub: 11, rubP: 0.04, heal: 1 }, // what the planet is under its shell: soft, wet, and it bleeds
  { n: 'bone', solid: 1, hard: 8, snd: 'rock' }, // ribs the size of mountains
  { n: 'root', solid: 1, hard: 0, snd: 'soft' }, // the Broodmother's own: nothing a miner carries cuts it. She is killed at the bulbs her roots end in
  { n: 'lava', liquid: 1 }, // the Kiln's: flows slowly, cooks a suit, and sets to rock where it meets water or foam
  { n: 'alloy', solid: 1, hard: 12, snd: 'metal' }, // the first people's plating, in the Works: a burner gets through it in its own time, a charge or the cutter far sooner
];
export const NMAT = MAT.length;
export const SOLID = Uint8Array.from(MAT, m => m.solid ? 1 : 0);
export const FALLS = Uint8Array.from(MAT, m => m.fall ? 1 : 0);
const HEALS = Uint8Array.from(MAT, m => m.heal ? 1 : 0), GRIPS = Uint8Array.from(MAT, m => m.solid && !m.fall && !m.door && !['hull', 'foam', 'brace', 'scrap'].includes(m.n) ? 1 : 0); // what grows back, and what it grows from
export const LIQUID = Uint8Array.from(MAT, m => m.liquid ? 1 : 0);
export const RIGID = Uint8Array.from(MAT, m => m.solid && !m.fall ? 1 : 0);
export const BODY = Uint8Array.from(MAT, m => m.solid && !m.door ? 1 : 0); // what stops a miner
const HP = Uint8Array.from(MAT, m => (m.hard || 0) * 4);
export const RIG_W = 52, RIG_H = 78, RIG_BIT = 6; // the Rig's hull in grains (rig.js draws it; the cave is made to fit)
export const FULL = 16; // what waterPx answers for a grain of water (bodies compare against parts of it)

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

// ---------- the wreck of the Lucky Strike, on the surface beside the crater ----------
// One grain a character. # plating (scrap: a burner cuts it up, and the reactor burns it), . the inside, c something
// left in the hold, x the flight recorder. The middle is torn open, so the crew can walk in off the ground.
const WRECK = [
  '         ###                                                ',
  '        ####                                                ',
  '       #####                                                ',
  '      ######            ####                                ',
  '   ###########################        #################     ',
  '  ##############################    #####################   ',
  ' ###.....#........#.........#.##    ##....#........#.....## ',
  '###......#........#.........#..#    #.....#........#......##',
  '###............................      ......................#',
  '###............................      ......................#',
  '###............................      ......................#',
  '###............................      ......................#',
  '###............................      .....................##',
  ' ##............................#    #....................## ',
  ' ##...c..c...........c.....c...##  ##......c....x........## ',
  ' ################################  ######################   ',
  '  ##############################    ####################    ',
  '     #########################        ###############       ',
];
const WRECK_FLOOR = 15; // the row of the plan that lies on the ground

// ---------- the world ----------
const CS = 16, CXN = Math.ceil(CW / CS), CYN = Math.ceil(CH / CS); // the rules only run in chunks where something moved lately
// A descent is a stack of layers, each a world of its own made from the planet's seed and the layer's number. The top
// one has the sky and the crater; the ones under it are sealed rock that the Rig breaks into from above. Only the last
// one holds the heart: in the others the Rig drills to the bottom, and the crew drops through to the next.
export const layerSeed = (seed, layer) => (layer ? Math.floor(hash(seed | 0, layer, 77) * 4294967296) : seed) >>> 0;
export function createWorld(seed, opt = {}) {
  const layer = Math.max(0, opt.layer | 0), last = opt.last !== false;
  const w = {
    seed: layerSeed(seed, layer), planet: seed >>> 0, layer, last, traits: Array.isArray(opt.traits) ? opt.traits : [], logN: opt.logN == null ? 2 : Math.max(1, Math.min(6, opt.logN | 0)), biome: opt.biome || (layer ? (last ? 'living' : 'fungal') : 'crust'), mat: new Uint8Array(NC), back: new Uint8Array(NC), dmg: new Uint8Array(NC), stg: new Uint8Array(NC),
    fill: new Uint8Array(TW * TH),   // solid grains in each tile (16 is full): the light map's walls
    glow: new Uint8Array(TW * TH * 4), // grains of crystal, ore, ice and fungus in each tile: where the glints come from
    awake: new Uint8Array(CXN * CYN),
    changed: new Set(), // grains changed since the host last sent them
    edited: new Set(),  // grains changed since the world was made (what a late joiner needs)
    sent: null,         // host only: what everyone was last told about each grain
    chips: [], acc: new Float32Array(NMAT), dug: [], was: new Uint8Array(NC), healAt: 0, now: 0,
    boulders: [], loot: [], geodes: [], logs: [], vault: null, past: null, gate: null, ferry: null, ward: null, ruins: [], machines: [], site: null, nest: null, garden: null, cath: null, heart: { x: 0, y: 0 }, rigStart: { cx: 0, cy: 0, stopCy: 0 }, ladders: [], rig: null, depth0: 0, tick: 0,
  };
  generate(w);
  w.back0 = w.back.slice(); // the back wall as the planet made it: what a shaft shows once the Rig has passed
  recount(w);
  // let loose sand slide and the pools find their level before anyone arrives (the same on every machine)
  w.fast = true; w.awake.fill(6); for (let k = 0, still = 0; k < 4000 && still < 8; k++) still = step(w) ? 0 : still + 1; w.fast = false; // (fast: lava runs at water's pace until it has settled)
  // the Kiln: lava that ran into the Rig's way down while it settled has cooled there to basalt (the Rig drills rock, it does not swim)
  if (w.biome === 'hot') { const c0 = w.rigStart.cx - 10, c1 = w.rigStart.cx + RIG_W + 10; for (let y = 1; y < CH - 1; y++) for (let x = Math.max(1, c0); x <= Math.min(CW - 2, c1); x++) if (w.mat[y * CW + x] === M.LAVA) w.mat[y * CW + x] = M.ROCK; }
  placeLogs(w); if (!w.last) vault(w); if (opt.past) oldRig(w); recount(w);
  w.tick = 0; w.edited.clear(); w.changed.clear(); w.awake.fill(0);
  return w;
}
// what earlier crews left: a recorder in a dry niche on a cave floor, and what is left of whoever carried it. Two to a layer,
// one each side of the Rig's way down more or less, out of the heart's own chamber. Done once the sand and the pools have
// settled, so nothing floods it, and with a dice of its own, so the cave is the cave it was before there were any.
function placeLogs(w) {
  const { mat, back } = w, R = rng((w.seed ^ 0x5bd1e995) >>> 0), sealed = w.layer > 0, mid = w.rigStart.cx + RIG_W / 2;
  w.logs = [];
  const want = w.logN; // (two; one on some layers of a long descent, more on an Old planet's middle layers: logIds in story.js)
  for (let k = 0; k < 1400 && w.logs.length < want; k++) {
    const x = 24 + Math.floor(R() * (CW - 48)), y0 = (sealed ? 50 : 170) + Math.floor(R() * (CH - (sealed ? 110 : 240)));
    if (mat[y0 * CW + x] !== M.AIR || !back[y0 * CW + x] || Math.abs(x - mid) < RIG_W / 2 + 36) continue;
    let fy = y0; while (fy < CH - 24 && mat[(fy + 1) * CW + x] === M.AIR) fy++;
    if (fy >= CH - 24 || !RIGID[mat[(fy + 1) * CW + x]]) continue;
    if (Math.hypot(x / CPT - w.heart.x, fy / CPT - w.heart.y) < 22 || w.logs.some(L => Math.abs(L.x / CELL - x) < 150)) continue;
    if (w.site && Math.abs((x + 0.5) * CELL - w.site.cx) < w.site.w) continue; // not in the wreck
    let dry = true; for (let dy = -16; dy <= 3 && dry; dy++) for (let dx = -14; dx <= 14; dx++) { const m = mat[(fy + dy) * CW + x + dx]; if (m === M.WATER || m === M.LAVA || m === M.SAND || m === M.GRAVEL) { dry = false; break; } }
    if (!dry) continue;
    for (let dy = -9; dy <= 1; dy++) for (let dx = -4; dx <= 4; dx++) {
      const i = (fy + dy) * CW + x + dx, m = mat[i]; if (m === M.BED || m === M.METAL || m === M.HEART) continue;
      if (dy === 1) { if (!RIGID[m]) mat[i] = M.ROCK; } else if (m !== M.AIR && (Math.abs(dx) < 4 || dy > -7)) { mat[i] = M.AIR; if (!back[i]) back[i] = w.back0[i] = M.ROCK; }
    }
    for (const [dx, dy] of [[-3, 0], [-2, 0], [3, 0], [-3, -1], [2, 0]]) mat[(fy + dy) * CW + x + dx] = M.BONE;
    w.logs.push({ x: (x + 0.5) * CELL, y: (fy + 1) * CELL });
  }
}
// a vault an earlier crew sealed a relic in (relics.js): a small room shut in the rock beside a cave, at the height of the
// cave's floor, framed in scrap, with a window of crystal three grains thick between it and the cave, so it glows through
// and a burner gets in. A bone plinth in the middle for the relic (the host puts it there: w.vault). Placed like the
// recordings, after the settle and with a dice of its own; well above the layer's floor, where the set pieces are.
function vault(w) {
  const { mat, back } = w, R = rng((w.seed ^ 0x7f4a7c15) >>> 0), mid = w.rigStart.cx + RIG_W / 2, floorY = w.rigStart.stopCy + NEST_SILL;
  const ok = m => m !== M.AIR && m !== M.WATER && m !== M.LAVA && m !== M.SAND && m !== M.GRAVEL && m !== M.BED && m !== M.METAL && m !== M.HEART && m !== M.SCRAP && m !== M.DOOR && m !== M.ALLOY;
  for (let k = 0; k < 20000 && !w.vault; k++) { // (2,500 tries found no wall for it on one Crust in nine, and that layer had no relic)
    const x = 30 + Math.floor(R() * (CW - 60)), y = 40 + Math.floor(R() * (CH - 100)), d = R() < 0.5 ? -1 : 1;
    if (mat[y * CW + x] !== M.AIR || !back[y * CW + x] || Math.abs(x - mid) < RIG_W / 2 + 34) continue;
    let fy = y; while (fy < CH - 20 && mat[(fy + 1) * CW + x] === M.AIR) fy++;
    if (fy >= CH - 20 || fy > floorY - 50 || !RIGID[mat[(fy + 1) * CW + x]]) continue;
    // the cave's wall, at a miner's chest height, no more than 24 grains along
    let wx = x; while (Math.abs(wx - x) < 24 && mat[(fy - 4) * CW + wx + d] === M.AIR) wx += d; wx += d;
    if (Math.abs(wx - x) >= 24 || !ok(mat[(fy - 4) * CW + wx])) continue;
    // solid rock where the room goes, with a grain to spare all round
    let solid = true; for (let dy = -11; dy <= 2 && solid; dy++) for (let j = 0; j <= 16; j++) { const xx = wx + d * j; if (xx < 4 || xx >= CW - 4 || !ok(mat[(fy + dy) * CW + xx])) { solid = false; break; } }
    if (!solid) continue;
    const cx = wx + d * 9;
    if (Math.hypot(cx / CPT - w.heart.x, fy / CPT - w.heart.y) < 24 || w.logs.some(L => Math.abs(L.x / CELL - cx) < 40 && Math.abs(L.y / CELL - fy) < 30)) continue;
    if (w.site && Math.abs((cx + 0.5) * CELL - w.site.cx) < w.site.w + 40) continue;
    for (let dy = -10; dy <= 1; dy++) for (let j = 0; j <= 15; j++) {
      const i = (fy + dy) * CW + wx + d * j, edge = dy === -10 || dy === 1 || j === 15;
      if (j < 3) { mat[i] = dy > -9 && dy < 1 ? M.CRYST : M.SCRAP; continue; } // the window, framed
      if (edge || j === 3) mat[i] = M.SCRAP; else { mat[i] = M.AIR; back[i] = M.METAL; }
    }
    for (let dy = -1; dy <= 0; dy++) for (let j = -1; j <= 1; j++) mat[(fy + dy) * CW + cx + j] = M.BONE; // the plinth
    w.vault = { x: (cx + 0.5) * CELL, y: (fy - 1) * CELL, d };
  }
}
// one of this browser's own past crews (the host's Wall of Crews, wall.js): their Rig on its side in a cave, hull broken
// open, drill bit still on, the recorder in the cabin ('x': w.past) and a little left in the hold ('c', put in w.loot).
// Placed like the vault, after the settle and with a dice of its own; carved out of the rock where it lies, so one side
// of it may be in the wall. Only the layer the start message names gets one (pastLayer in wall.js).
const OLD_RIG = [
  '      ####                 ',
  '   ####..######            ',
  '  ##.......x..#####        ',
  ' ##..c..........#.###  ##  ',
  ' #...#####......#...####DD ',
  ' #.c.#   #..c...#......#DDD',
  ' ##..#   #......#..c...#DD ',
  '  ###########################',
];
function oldRig(w) {
  const { mat, back } = w, R = rng((w.seed ^ 0x2545f491) >>> 0), W = Math.max(...OLD_RIG.map(r => r.length)), H = OLD_RIG.length;
  const mid = w.rigStart.cx + RIG_W / 2, floorY = w.rigStart.stopCy + NEST_SILL;
  const bad = m => m === M.WATER || m === M.LAVA || m === M.SAND || m === M.GRAVEL || m === M.BED || m === M.METAL || m === M.HEART || m === M.DOOR || m === M.BONE || m === M.SCRAP || m === M.ROOT || m === M.ALLOY;
  for (let k = 0; k < 3000 && !w.past; k++) {
    const x = 40 + Math.floor(R() * (CW - 80)), y = 40 + Math.floor(R() * (CH - 100));
    if (mat[y * CW + x] !== M.AIR || !back[y * CW + x]) continue;
    let fy = y; while (fy < CH - 20 && mat[(fy + 1) * CW + x] === M.AIR) fy++;
    if (fy >= CH - 20 || (w.last ? false : fy > floorY - 50) || !RIGID[mat[(fy + 1) * CW + x]]) continue;
    const flip = R() < 0.5, x0 = x - (W >> 1), y0 = fy - H + 2; // the keel sits a grain into the floor
    if (x0 < 8 || x0 + W >= CW - 8 || Math.abs(x0 + W / 2 - mid) < RIG_W / 2 + W / 2 + 30) continue;
    if (Math.hypot((x0 + W / 2) / CPT - w.heart.x, fy / CPT - w.heart.y) < 30) continue;
    if (w.logs.some(L => Math.abs(L.x / CELL - (x0 + W / 2)) < W && Math.abs(L.y / CELL - fy) < 30)) continue;
    if (w.vault && Math.abs(w.vault.x / CELL - (x0 + W / 2)) < W + 20 && Math.abs(w.vault.y / CELL - fy) < 30) continue;
    if (w.site && Math.abs((x0 + W / 2) * CELL - w.site.cx) < w.site.w + 60) continue;
    let ok = true; for (let dy = -4; dy <= H + 2 && ok; dy++) for (let dx = -3; dx <= W + 3; dx++) { if (bad(mat[(y0 + dy) * CW + x0 + dx])) { ok = false; break; } }
    if (!ok) continue;
    const loot = [];
    for (let py = -3; py < H; py++) for (let px = -2; px < W + 2; px++) {
      const ch = py >= 0 ? (OLD_RIG[py][flip ? W - 1 - px : px] || ' ') : ' ', xx = x0 + px, yy = y0 + py, i = yy * CW + xx;
      if (px < 0 || px >= W || ch === ' ') { if (py < H - 1 && mat[i] !== M.AIR) { mat[i] = M.AIR; if (!back[i]) back[i] = w.back0[i] = M.ROCK; } continue; } // room round it
      if (ch === '#') { mat[i] = (px * 7 + py * 3) % 5 === 0 ? M.METAL : M.SCRAP; back[i] = M.METAL; continue; }
      if (ch === 'D') { mat[i] = M.METAL; continue; }
      mat[i] = M.AIR; back[i] = M.METAL;
      if (ch === 'x') w.past = { x: (xx + 0.5) * CELL, y: (yy + 1) * CELL };
      if (ch === 'c') loot.push({ k: loot.length === 1 ? 'ice' : 'ore', x: (xx + 0.5) * CELL, y: (yy + 1) * CELL - 3 });
    }
    for (let px = -2; px < W + 2; px++) { const i = (y0 + H) * CW + x0 + px; if (!RIGID[mat[i]]) mat[i] = M.ROCK; } // firm under it
    w.loot.push(...loot);
  }
}
export const cidx = (x, y) => y * CW + x;
export const inside = (x, y) => x >= 0 && y >= 0 && x < CW && y < CH;
export const tileOf = i => (((i / CW) | 0) >> 2) * TW + ((i % CW) >> 2);
export const matPx = (w, px, py) => { const x = Math.floor(px / CELL), y = Math.floor(py / CELL); return inside(x, y) ? w.mat[y * CW + x] : M.BED; };
// is the pixel (world px) inside something solid
export const solidPx = (w, px, py) => SOLID[matPx(w, px, py)] === 1;
export const bodyPx = (w, px, py) => BODY[matPx(w, px, py)] === 1;
export const waterPx = (w, px, py) => { const m = matPx(w, px, py); return m === M.WATER || m === M.LAVA ? FULL : 0; }; // (a body swims in lava too, heavily, for the second or two it lasts)
export const lavaPx = (w, px, py) => matPx(w, px, py) === M.LAVA;
export const solidTile = (w, tx, ty) => tx < 0 || ty < 0 || tx >= TW || ty >= TH || w.fill[ty * TW + tx] >= 7;

const GLOW = new Int8Array(NMAT).fill(-1); GLOW[M.CRYST] = 0; GLOW[M.ORE] = 1; GLOW[M.ICE] = 2; GLOW[M.FUNGUS] = 3; GLOW[M.LAVA] = 1; // (lava lights its cave the way ore does, only far more of it)
function recount(w) {
  w.fill.fill(0); w.glow.fill(0);
  for (let y = 0; y < CH; y++) for (let x = 0; x < CW; x++) { const m = w.mat[y * CW + x], t = (y >> 2) * TW + (x >> 2); if (SOLID[m]) w.fill[t]++; const g = GLOW[m]; if (g >= 0 && w.glow[t * 4 + g] < 255) w.glow[t * 4 + g]++; }
}
function wake(w, i) {
  const cx = ((i % CW) / CS) | 0, cy = (((i / CW) | 0) / CS) | 0;
  for (let j = cy > 0 ? cy - 1 : 0; j <= cy + 1 && j < CYN; j++) for (let k = cx > 0 ? cx - 1 : 0; k <= cx + 1 && k < CXN; k++) w.awake[j * CXN + k] = 6;
}
function mark(w, i) { w.changed.add(i); w.edited.add(i); }
// put a material in a grain (host rules, and a client applying what the host sent)
export function setCell(w, i, m, quiet) {
  const was = w.mat[i]; if (was === m && !w.dmg[i] && !w.stg[i]) return;
  const t = (((i / CW) | 0) >> 2) * TW + ((i % CW) >> 2);
  if (SOLID[was] !== SOLID[m]) w.fill[t] += SOLID[m] ? 1 : -1;
  const g0 = GLOW[was], g1 = GLOW[m]; if (g0 !== g1) { if (g0 >= 0 && w.glow[t * 4 + g0]) w.glow[t * 4 + g0]--; if (g1 >= 0 && w.glow[t * 4 + g1] < 255) w.glow[t * 4 + g1]++; }
  w.mat[i] = m; w.dmg[i] = 0; w.stg[i] = 0;
  if (!quiet) { mark(w, i); wake(w, i); }
}
// two grains change places (the rules' only move); keeps the per-tile counts right
function swap(w, i, j) {
  const a = w.mat[i], b = w.mat[j];
  const ga = GLOW[a], gb = GLOW[b];
  if (SOLID[a] !== SOLID[b] || ga !== gb) {
    const ti = (((i / CW) | 0) >> 2) * TW + ((i % CW) >> 2), tj = (((j / CW) | 0) >> 2) * TW + ((j % CW) >> 2);
    if (ti !== tj) {
      if (SOLID[a] !== SOLID[b]) { w.fill[ti] += SOLID[b] ? 1 : -1; w.fill[tj] += SOLID[a] ? 1 : -1; }
      if (ga !== gb) { // (lava that flowed kept its glow where it had been, on the host's screen only: everyone else is told grain by grain, through setCell)
        if (ga >= 0) { if (w.glow[ti * 4 + ga]) w.glow[ti * 4 + ga]--; if (w.glow[tj * 4 + ga] < 255) w.glow[tj * 4 + ga]++; }
        if (gb >= 0) { if (w.glow[tj * 4 + gb]) w.glow[tj * 4 + gb]--; if (w.glow[ti * 4 + gb] < 255) w.glow[ti * 4 + gb]++; }
      }
    }
  }
  w.mat[i] = b; w.mat[j] = a; w.dmg[i] = w.dmg[j] = 0; w.stg[i] = w.stg[j] = 0;
  w.changed.add(i); w.changed.add(j); w.edited.add(i); w.edited.add(j);
}

function generate(w) {
  const R = rng(w.seed), s = w.seed % 100003, B = w.biome, hol = w.traits.includes('hollow') ? TR.hollow : 0, wet = w.traits.includes('drowned'); // (the planet's traits: planet.js)
  const { mat, back } = w;
  const sealed = w.layer > 0; // no sky: rock to the top, and the Rig comes in through the roof
  const craterX = Math.floor(TW / 2 + (R() - 0.5) * 50), ground = 16; // in tiles
  const surf = new Float32Array(CW); // the surface, in tiles from the top, for every column of grains
  for (let x = 0; x < CW; x++) {
    const u = x / CPT, bowl = Math.max(0, 9 - Math.abs(u - craterX) * 0.42);
    surf[x] = sealed ? -46 : ground + (vnoise(u * 0.07, 0.5, s) - 0.5) * 7 + bowl + (vnoise(u * 0.9, 3.5, s) - 0.5) * 0.5;
  }
  w.depth0 = sealed ? 0 : ground;
  for (let y = 0; y < CH; y++) for (let x = 0; x < CW; x++) {
    const i = y * CW + x, u = (x + 0.5) / CPT, v = (y + 0.5) / CPT, d = v - surf[x];
    let m, b;
    if (d < 0) { m = M.AIR; b = 0; }
    else if (B === 'fungal') {
      // the Bloom: black loam shot through with slate, drifts of spores, and caverns big enough to grow a forest in
      m = b = vnoise(u * 0.07, v * 0.09, s + 2) > 0.6 ? M.ROCK : M.DIRT;
      if (vnoise(u * 0.11, v * 0.13, s + 3) > 0.81) m = M.SAND;
      else if (vnoise(u * 0.19, v * 0.19, s + 4) > 0.75 && vnoise(u * 1.1, v * 1.1, s + 41) > 0.3) m = M.ORE;
      const cave = fbm(u * 0.042, v * 0.062, s + 6) + (vnoise(u * 0.8, v * 0.8, s + 42) - 0.5) * 0.035;
      if (cave > 0.575 - hol) m = M.AIR;
    }
    else if (B === 'crystal') {
      // the Glass: midnight slabs, seams of crystal running through them, and tall narrow rifts
      m = b = vnoise(u * 0.07, v * 0.09, s + 2) > 0.84 ? M.DIRT : M.ROCK;
      if (vnoise(u * 0.19, v * 0.19, s + 4) > 0.73 && vnoise(u * 1.1, v * 1.1, s + 41) > 0.3) m = M.ORE;
      else if (vnoise(u * 0.12, v * 0.12, s + 5) > 0.85) m = M.ICE;
      else if (Math.abs(vnoise(u * 0.085, v * 0.085, s + 8) - 0.5) < 0.012 && vnoise(u * 0.4, v * 0.4, s + 9) > 0.3) m = M.CRYST;
      const cave = fbm(u * 0.078, v * 0.044, s + 6) + (vnoise(u * 0.8, v * 0.8, s + 42) - 0.5) * 0.035;
      if (cave > 0.645 - hol) m = M.AIR;
    }
    else if (B === 'flooded') {
      // the Sump: wet slate and silt, long low galleries one over another, and the water standing deep in all of them (the pools, below)
      m = b = vnoise(u * 0.07, v * 0.09, s + 2) > 0.7 ? M.DIRT : M.ROCK;
      if (vnoise(u * 0.11, v * 0.13, s + 3) > 0.8) m = M.SAND;
      else if (vnoise(u * 0.19, v * 0.19, s + 4) > 0.77 && vnoise(u * 1.1, v * 1.1, s + 41) > 0.3) m = M.ORE;
      else if (vnoise(u * 0.12, v * 0.12, s + 5) > 0.87) m = M.ICE;
      const cave = fbm(u * 0.03, v * 0.085, s + 6) + (vnoise(u * 0.8, v * 0.8, s + 42) - 0.5) * 0.035;
      if (cave > 0.6 - hol) m = M.AIR;
    }
    else if (B === 'hot') {
      // the Kiln: black basalt seamed with ash, drifts of cinder, and lava tubes winding through it (the lava itself lies in the pools, below)
      m = b = vnoise(u * 0.07, v * 0.09, s + 2) > 0.78 ? M.DIRT : M.ROCK;
      if (vnoise(u * 0.11, v * 0.13, s + 3) > 0.83) m = M.SAND;
      else if (vnoise(u * 0.19, v * 0.19, s + 4) > 0.72 && vnoise(u * 1.1, v * 1.1, s + 41) > 0.3) m = M.ORE;
      const tube = Math.abs(vnoise(u * 0.045, v * 0.03, s + 6) - 0.5), wide = 0.035 + vnoise(u * 0.09, v * 0.09, s + 45) * 0.04;
      if (tube < wide * (hol ? 1.4 : 1) || fbm(u * 0.05, v * 0.07, s + 46) > 0.7 - hol) m = M.AIR;
    }
    else if (B === 'ruins') {
      // the Works: grey stone and old rust, broad low caves; the first people's halls are built into it (below)
      m = b = vnoise(u * 0.07, v * 0.09, s + 2) > 0.72 ? M.DIRT : M.ROCK;
      if (vnoise(u * 0.11, v * 0.13, s + 3) > 0.82) m = M.SAND;
      else if (vnoise(u * 0.19, v * 0.19, s + 4) > 0.75 && vnoise(u * 1.1, v * 1.1, s + 41) > 0.3) m = M.ORE;
      const cave = fbm(u * 0.055, v * 0.07, s + 6) + (vnoise(u * 0.8, v * 0.8, s + 42) - 0.5) * 0.035;
      if (cave > 0.63 - hol) m = M.AIR;
    }
    else if (B === 'living') {
      // the Heart's layer: the planet's shell thins out into meat, with vessels winding through it and a few wide chambers
      const meat = Math.min(1, Math.max(0, (v - 10) / 40));
      m = b = vnoise(u * 0.06, v * 0.08, s + 2) > 0.3 + meat * 0.5 ? M.ROCK : M.FLESH;
      if (m === M.ROCK && vnoise(u * 0.19, v * 0.19, s + 4) > 0.74 && vnoise(u * 1.1, v * 1.1, s + 41) > 0.3) m = M.ORE;
      const tube = Math.abs(vnoise(u * 0.034, v * 0.058, s + 6) - 0.5), wide = 0.03 + vnoise(u * 0.09, v * 0.09, s + 45) * 0.045;
      if (tube < wide * (hol ? 1.4 : 1) || fbm(u * 0.05, v * 0.075, s + 46) > 0.69 - hol) m = M.AIR;
    }
    else {
      const upper = d < 34;
      m = upper ? (vnoise(u * 0.08, v * 0.08, s + 1) > 0.7 ? M.ROCK : M.DIRT) : (vnoise(u * 0.07, v * 0.09, s + 2) > 0.74 ? M.DIRT : M.ROCK);
      b = m;
      if (d < 62 && d > 2 && vnoise(u * 0.11, v * 0.13, s + 3) > 0.77) m = M.SAND;
      if (m === M.ROCK || m === M.DIRT) {
        const deep = Math.min(1, d / 120);
        if (vnoise(u * 0.19, v * 0.19, s + 4) > 0.79 - deep * 0.06 && vnoise(u * 1.1, v * 1.1, s + 41) > 0.3) m = M.ORE;
        else if (vnoise(u * 0.12, v * 0.12, s + 5) > (d < 40 ? 0.82 : 0.865)) m = M.ICE; // ice all the way down, more of it near the top
      }
      const cave = fbm(u * 0.05, v * 0.075, s + 6) + (vnoise(u * 0.8, v * 0.8, s + 42) - 0.5) * 0.035, thr = 0.63 - Math.min(d, 90) * 0.0011;
      if (d > 5 && cave > thr - hol) m = M.AIR;
    }
    if (x < 8 || x >= CW - 8 || y >= CH - 8 || (sealed && y < 8)) { m = M.BED; b = M.BED; }
    mat[i] = m; back[i] = b;
  }
  // ribs: arcs of bone over the heart, each bigger than the last. They run on through the caves, so they bridge them
  if (B === 'living') {
    const hx = craterX + 0.5, hy = TH - 16 + 0.5;
    for (let y = 9; y < CH - 9; y++) for (let x = 9; x < CW - 9; x++) {
      const u = (x + 0.5) / CPT - hx, v = (y + 0.5) / CPT - hy; if (v > 4) continue;
      for (let k = 0; k < 5; k++) {
        const rx = 26 + k * 21, ry = 17 + k * 15, e = Math.sqrt((u * u) / (rx * rx) + (v * v) / (ry * ry));
        if (Math.abs(e - 1) * ry > 1.05 + (vnoise(x * 0.06, y * 0.06, s + 60 + k) - 0.5) * 0.7) continue;
        if (vnoise((u + 200) * 0.045, k * 9.5, s + 61) < 0.3) continue; // a break in it
        mat[y * CW + x] = M.BONE; break;
      }
    }
  }
  const disc = (cx, cy, r, f) => { for (let y = Math.max(1, Math.floor(cy - r)); y <= Math.min(CH - 9, Math.ceil(cy + r)); y++) for (let x = Math.max(8, Math.floor(cx - r)); x <= Math.min(CW - 9, Math.ceil(cx + r)); x++) { const dx = x + 0.5 - cx, dy = y + 0.5 - cy; if (dx * dx + dy * dy <= r * r) f(y * CW + x, x, y); } };
  const rigCx = Math.round((craterX * CPT - RIG_W / 2) / CPT) * CPT, rigCy = sealed ? 24 : Math.round(surf[craterX * CPT] * CPT); // the Rig's top-left grain
  // a winding shaft from the crater toward the bottom, in pieces: the gaps are for digging
  {
    let x = (craterX + 14) * CPT, y = sealed ? rigCy + 60 : (surf[craterX * CPT] + 6) * CPT;
    const goalY = (TH - 22) * CPT;
    while (y < goalY) {
      const len = 6 + Math.floor(R() * 10), dx = R() < 0.5 ? -1 : 1, carve = R() < 0.62;
      for (let k = 0; k < len; k++) {
        if (R() < 0.55) y += CPT; else x += dx * CPT;
        x = Math.max(6 * CPT, Math.min((TW - 7) * CPT, x));
        const r = 4.5 + R() * 2.5;
        if (carve) disc(x + (R() - 0.5) * 3, y + (R() - 0.5) * 3, r, i => { if (back[i]) mat[i] = M.AIR; });
      }
    }
  }
  // the heartbeat chamber, near the bottom of the last layer. Above that it is only something beating, far below
  if (!w.last) w.heart = { x: craterX, y: TH + 30 };
  else {
    const hx = craterX, hy = TH - 16; // in tiles: straight down from the crater, where the Rig is headed
    w.heart = { x: hx, y: hy };
    for (let y = (hy - 10) * CPT; y <= (hy + 10) * CPT; y++) for (let x = (hx - 12) * CPT; x <= (hx + 12) * CPT; x++) {
      if (!inside(x, y) || x < 8 || x >= CW - 8 || y >= CH - 8) continue;
      const dx = ((x + 0.5) / CPT - hx - 0.5) / 1.25, dy = (y + 0.5) / CPT - hy - 0.5, d = Math.sqrt(dx * dx + dy * dy), i = y * CW + x;
      if (d < 7.2) { mat[i] = M.AIR; back[i] = M.ROCK; }
      else if (d < 9.2) { mat[i] = M.ROCK; back[i] = M.ROCK; }
      if (d < 2.3) mat[i] = M.HEART;
      if (d < 7.2 && (y + 0.5) / CPT > hy + 3.8 && Math.abs((x + 0.5) / CPT - hx - 0.5) < 8) mat[i] = M.ROCK; // a floor to stand on, close enough to kick from
    }
  }
  // crystals grow on deep cave walls (in the Glass, on most of them); in the Bloom it is fungus, on rock and loam alike
  if (B === 'crust' || B === 'crystal') for (let y = 3; y < CH - 3; y++) for (let x = 3; x < CW - 3; x++) {
    const i = y * CW + x; if (mat[i] !== M.ROCK || y / CPT - surf[x] < 45) continue;
    const u = x / CPT, v = y / CPT; if (vnoise(u * 0.33, v * 0.33, s + 7) <= (B === 'crystal' ? 0.5 : 0.66)) continue;
    let open = false; for (let k = 1; k <= 3 && !open; k++) open = !mat[i - k] || !mat[i + k] || !mat[i - k * CW] || !mat[i + k * CW];
    if (open) mat[i] = M.CRYST;
  }
  if (B === 'fungal') for (let y = 9; y < CH - 9; y++) for (let x = 9; x < CW - 9; x++) {
    const i = y * CW + x; if (mat[i] !== M.ROCK && mat[i] !== M.DIRT) continue;
    const u = x / CPT, v = y / CPT; if (vnoise(u * 0.21, v * 0.21, s + 7) <= 0.5) continue;
    let open = false; for (let k = 1; k <= 2 && !open; k++) open = !mat[i - k] || !mat[i + k] || !mat[i - k * CW] || !mat[i + k * CW];
    if (open) mat[i] = M.FUNGUS;
  }
  // pools of water in cave floors, filled level
  const sump = B === 'flooded' ? 2.5 : 1; // (the Sump's pools are deep: two and a half times the depth, and room for it)
  const soak = wet && B === 'flooded' ? 1.25 : 1, wet2 = wet && B !== 'flooded' && B !== 'hot'; // a Drowned planet's Sump is only a little wetter, or there is no air left in it
  const hot = B === 'hot', liq = hot ? M.LAVA : M.WATER, cap = hot ? 0.6 : 1; // the Kiln's pools are lava, and none of them in the Rig's way down
  for (let k = 0, pools = Math.round((B === 'fungal' ? 26 : B === 'crystal' ? 10 : B === 'living' ? 9 : B === 'flooded' ? 44 : hot ? 20 : 14) * (wet2 ? TR.pools : soak)); k < pools; k++) {
    let x = 16 + Math.floor(R() * (CW - 32)), top = sealed ? 2 : surf[x], y = Math.floor((top + 18) * CPT + R() * (CH - top * CPT - 160));
    if (mat[y * CW + x] !== M.AIR || (hot && x > rigCx - 70 && x < rigCx + RIG_W + 70)) continue;
    while (y < CH - 10 && mat[(y + 1) * CW + x] === M.AIR) y++;
    const level = y - Math.floor(R() * 11 * (wet2 ? TR.deep : 1) * sump);
    // what this pool's water could reach below its level, then filled from the lowest row up, so it is lying where it would
    // settle and the settle below has little to do (a pool filled outward from one grain stood in walls and took seconds to slump)
    const need = (wet2 ? 1900 * TR.deep : 1900) * sump * sump * cap, q = [y * CW + x], seen = new Set(q), got = []; let qi = 0;
    while (qi < q.length && got.length < need * 3) {
      const i = q[qi++], yy = (i / CW) | 0; if (mat[i] !== M.AIR || yy < level) continue;
      got.push(i);
      for (const j of [i - 1, i + 1, i + CW, i - CW]) if (!seen.has(j)) { seen.add(j); q.push(j); }
    }
    got.sort((a, b) => ((b / CW) | 0) - ((a / CW) | 0) || a - b);
    for (let n = 0; n < got.length && n < need; n++) mat[got[n]] = liq;
  }
  // where the Rig starts: sunk into the bottom of the crater, its roof level with the ground, open sky above it
  {
    const cx = rigCx, cy = rigCy;
    if (sealed) {
      // it came through the roof: the hole it made above it, and a cavern it has dropped into, with the rubble it brought down
      for (let y = 8; y < cy; y++) for (let x = cx; x < cx + RIG_W; x++) mat[y * CW + x] = M.AIR;
      const mx = cx + RIG_W / 2, my = cy + 16, rx = RIG_W / 2 + 30, ry = 30; // its floor is about level with the side doors
      for (let y = cy - 8; y <= my + ry; y++) for (let x = Math.max(9, Math.floor(mx - rx)); x <= Math.min(CW - 10, Math.ceil(mx + rx)); x++) {
        const dx = (x + 0.5 - mx) / rx, dy = (y + 0.5 - my) / ry, e = dx * dx + dy * dy + (vnoise(x * 0.11, y * 0.11, s + 43) - 0.5) * 0.3; if (e > 1 || y < 9) continue;
        const i = y * CW + x; mat[i] = y > my + ry - 7 - hash(x, 1, s + 44) * 5 && (x < cx - 1 || x > cx + RIG_W) ? M.GRAVEL : M.AIR;
      }
    }
    else {
      for (let y = cy - 44; y < cy; y++) for (let x = cx - 10; x < cx + RIG_W + 10; x++) { if (!inside(x, y)) continue; const lip = Math.max(0, cx - x, x - (cx + RIG_W - 1)); if (y < cy - lip * 2) { mat[y * CW + x] = M.AIR; back[y * CW + x] = 0; } }
      for (let y = cy; y < cy + 12; y++) for (let x = cx - 10; x < cx + RIG_W + 10; x++) if (x < cx || x >= cx + RIG_W) { const i = y * CW + x; if (!SOLID[mat[i]] || mat[i] === M.SAND) mat[i] = M.DIRT; if (!back[i]) back[i] = M.DIRT; }
    }
    // it stops with the drill just through the roof of the heart's chamber, or on the layer's floor when there is another one under it
    const stopCy = w.last ? Math.floor((w.heart.y - 6.7) * CPT) + 2 - RIG_H - RIG_BIT : CH - 12 - RIG_H - RIG_BIT;
    w.rigStart = { cx, cy, stopCy };
  }
  if (!sealed) wreck(w, surf, craterX);
  // what grows in a layer once its caves are there. Nothing grows where the Rig is going to come down
  const clearOfRig = x => x < rigCx - 8 || x > rigCx + RIG_W + 8;
  const floorUnder = (x, y) => { while (y < CH - 10 && !SOLID[mat[(y + 1) * CW + x]] && !LIQUID[mat[(y + 1) * CW + x]]) y++; return y; };
  // the Works: halls the first people built, walled in their alloy and half buried, a doorway in each end wall at the floor, the roof
  // fallen in here and there. Their machines still stand inside, asleep: a turret on the roof or the floor, a strider or two. Never
  // in the Rig's way down, never two halls touching. w.ruins: each hall's box in grains; w.machines: what stands where (px)
  if (B === 'ruins') {
    const RR = rng((w.seed ^ 0x2c1b3c6d) >>> 0);
    for (let tries = 0; tries < 400 && w.ruins.length < 10; tries++) {
      const wd = 30 + Math.floor(RR() * 32), ht = 16 + Math.floor(RR() * 7), x0 = 14 + Math.floor(RR() * (CW - 28 - wd)), y0 = 26 + Math.floor(RR() * (CH - 80 - ht)), x1 = x0 + wd, y1 = y0 + ht;
      if (!(x1 < rigCx - 16 || x0 > rigCx + RIG_W + 16) || !w.ruins.every(q => x1 + 8 < q.x0 || x0 - 8 > q.x1 || y1 + 8 < q.y0 || y0 - 8 > q.y1)) continue;
      for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) { const i = y * CW + x, edge = x < x0 + 2 || x > x1 - 2 || y < y0 + 2 || y > y1 - 2; mat[i] = edge ? M.ALLOY : M.AIR; back[i] = M.ALLOY; }
      for (const dx of [x0, x0 + 1, x1 - 1, x1]) for (let y = y1 - 8; y <= y1 - 2; y++) mat[y * CW + dx] = M.AIR; // (doorways, often straight into rock: burn through)
      const fell = []; // (the roof's holes: nothing stands under one, the rubble heaps there)
      for (let k = 0, n = Math.floor(RR() * 3); k < n; k++) { // the roof fallen in, the rubble under the hole
        const rx = x0 + 5 + Math.floor(RR() * (wd - 12)), rw = 2 + Math.floor(RR() * 4); fell.push([rx, rx + rw]);
        for (let x = rx; x < rx + rw; x++) { mat[y0 * CW + x] = M.GRAVEL; mat[(y0 + 1) * CW + x] = M.GRAVEL; for (let y = y1 - 3; y <= y1 - 2; y++) mat[y * CW + x] = M.GRAVEL; }
      }
      const free = gx => fell.every(([a, b]) => gx < a - 3 || gx > b + 2), kit = [];
      for (let k = 0; k < 2; k++) { const x = x0 + 4 + Math.floor(RR() * (wd - 8)); if (mat[(y1 - 2) * CW + x] === M.AIR) { mat[(y1 - 2) * CW + x] = M.SCRAP; kit.push(x); } } // (bits of their kit)
      const fl = (y1 - 1) * CELL, roof = (y0 + 2) * CELL, up = RR() < 0.6;
      // a machine's column, near where it was meant to be, clear of the holes and the kit (one that finds none stays asleep for good)
      const at = f => { const g = x0 + 3 + Math.floor(f * (wd - 6)); for (let d = 0; d < wd; d++) for (const q of [g + d, g - d]) if (q > x0 + 3 && q < x1 - 3 && free(q) && kit.every(x => Math.abs(x - q) > 2)) return (q + 0.5) * CELL; return -1; };
      const put = (k, x, y, o) => { if (x >= 0 && w.machines.every(m => Math.abs(m.x - x) > 18 || Math.abs(m.y - y) > 18)) w.machines.push({ k, x, y, ...o }); };
      put('turret', at(0.35 + RR() * 0.3), up ? roof + 7 : fl - 7, { up: up ? 1 : 0 });
      for (let k = 0, n = 1 + (RR() < 0.5 ? 1 : 0); k < n; k++) put('strider', at(k ? 0.8 : 0.18), fl - 7);
      w.loot.push({ k: 'ore', x: at(0.5), y: fl - 5 }); if (RR() < 0.5) w.loot.push({ k: 'shard', x: at(0.6), y: fl - 5 });
      w.ruins.push({ x0, y0, x1, y1 });
    }
  }
  if (B === 'fungal') {
    // mushrooms the size of trees: a stem rooted in the cave floor and a cap a miner can stand on. Chop the stem and it all comes down
    for (let k = 0; k < 150; k++) {
      const x = 14 + Math.floor(R() * (CW - 28)), y0 = 40 + Math.floor(R() * (CH - 70)), tall = 14 + Math.floor(R() * 30), half = 7 + Math.floor(R() * 12), dome = 4 + Math.floor(R() * 5), lean = (R() - 0.5) * 0.3;
      if (mat[y0 * CW + x] !== M.AIR || !clearOfRig(x)) continue;
      const fy = floorUnder(x, y0); if (!RIGID[mat[(fy + 1) * CW + x]]) continue;
      let room = 0; while (room < tall + dome + 3 && mat[(fy - room) * CW + x] === M.AIR) room++;
      const hgt = Math.min(tall, room - dome - 3); if (hgt < 9) continue;
      const sw = hgt > 26 ? 2 : 1, topX = x + Math.round(lean * hgt), topY = fy - hgt;
      for (let j = 0; j <= hgt; j++) { const sx = x + Math.round(lean * j); for (let q = -sw; q <= sw; q++) { const i = (fy - j) * CW + sx + q; if (mat[i] === M.AIR) mat[i] = M.FUNGUS; } }
      for (let dy = -dome; dy <= 1; dy++) for (let dx = -half; dx <= half; dx++) {
        const X = topX + dx, Y = topY + dy; if (X < 9 || X >= CW - 9 || Y < 9) continue;
        const e = (dx * dx) / (half * half) + (dy < 0 ? (dy * dy) / (dome * dome) : dy * 0.6); if (e > 1) continue;
        if (dy === 1 && Math.abs(dx) < half * 0.45) continue; // hollow under the middle of the cap
        const i = Y * CW + X; if (mat[i] === M.AIR) mat[i] = M.FUNGUS;
      }
    }
  }
  if (B === 'crystal') {
    // geodes: a shell of crystal round a hollow, shut in the rock until somebody cracks one
    for (let k = 0; k < 12; k++) {
      const cx = 30 + Math.floor(R() * (CW - 60)), cy = 90 + Math.floor(R() * (CH - 150)), rx = 10 + Math.floor(R() * 10), ry = 7 + Math.floor(R() * 7);
      if (!clearOfRig(cx - rx) || !clearOfRig(cx + rx) || !clearOfRig(cx) || mat[cy * CW + cx] !== M.ROCK) continue;
      for (let y = cy - ry; y <= cy + ry; y++) for (let x = cx - rx; x <= cx + rx; x++) {
        const dx = (x + 0.5 - cx) / rx, dy = (y + 0.5 - cy) / ry, e = dx * dx + dy * dy + (hash(x >> 1, y >> 1, s + 62) - 0.5) * 0.16; if (e > 1) continue;
        const i = y * CW + x; if (e > 0.5) mat[i] = M.CRYST; else { mat[i] = M.AIR; back[i] = M.ROCK; }
      }
      w.geodes.push({ x: (cx + 0.5) * CELL, y: (cy + ry * 0.6) * CELL });
    }
    // spires: spikes of crystal standing on cave floors and hanging from the roofs
    for (let k = 0; k < 260; k++) {
      const x = 14 + Math.floor(R() * (CW - 28)), y0 = 40 + Math.floor(R() * (CH - 70)), up = R() < 0.4, len = 5 + Math.floor(R() * 13), base = 1 + Math.floor(R() * 2.4), lean = (R() - 0.5) * 0.5;
      if (mat[y0 * CW + x] !== M.AIR || !clearOfRig(x)) continue;
      let y = y0; if (up) { while (y > 10 && mat[(y - 1) * CW + x] === M.AIR) y--; if (!RIGID[mat[(y - 1) * CW + x]]) continue; } else { y = floorUnder(x, y0); if (!RIGID[mat[(y + 1) * CW + x]]) continue; }
      for (let j = -2; j < len; j++) { const wdt = Math.round(base * (1 - Math.max(0, j) / len)), Y = up ? y + j : y - j, X = x + Math.round(lean * Math.max(0, j)); if (Y < 9 || Y >= CH - 9) break; for (let q = -wdt; q <= wdt; q++) { const i = Y * CW + X + q; if (X + q > 8 && X + q < CW - 9 && mat[i] === M.AIR) mat[i] = M.CRYST; } }
    }
  }
  if (!sealed && !w.last) nest(w, s);
  if (B === 'fungal' && !w.last) garden(w, s, w.rigStart.cx + RIG_W / 2, w.rigStart.stopCy + NEST_SILL, (i, m) => { mat[i] = m; if (m === M.AIR && !back[i]) back[i] = M.ROCK; });
  if (B === 'ruins' && !w.last) armory(w, s, w.rigStart.cx + RIG_W / 2, w.rigStart.stopCy + NEST_SILL, (i, m) => { mat[i] = m; if (m === M.AIR && !back[i]) back[i] = M.ALLOY; });
  if (B === 'flooded' && !w.last) cistern(w, s, w.rigStart.cx + RIG_W / 2, w.rigStart.stopCy + NEST_SILL, (i, m) => { mat[i] = m; if (m === M.AIR && !back[i]) back[i] = M.ROCK; });
  if (B === 'hot' && !w.last) furnace(w, s, w.rigStart.cx + RIG_W / 2, w.rigStart.stopCy + NEST_SILL, (i, m) => { mat[i] = m; if (m === M.AIR && !back[i]) back[i] = M.ROCK; });
  if (B === 'crystal' && !w.last) cathedral(w, s, w.rigStart.cx + RIG_W / 2, w.rigStart.stopCy + NEST_SILL, (i, m) => { mat[i] = m; if (m === M.AIR && !back[i]) back[i] = M.ROCK; });
  // boulders sit on cave floors
  for (let y = 16; y < CH - 12; y += 2) for (let x = 12; x < CW - 12; x += 4) {
    const i = y * CW + x;
    if (mat[i] !== M.AIR || !back[i] || !SOLID[mat[i + CW]] || mat[i - CW * 4] !== M.AIR || mat[i - CW * 2] !== M.AIR || y / CPT - surf[x] < 8) continue;
    if (x >= rigCx - 2 && x < rigCx + RIG_W + 2 && y >= rigCy - 2 && y < rigCy + RIG_H + RIG_BIT + 2) continue; // (not where the Rig stands as the layer starts: about one layer in six began with a boulder inside the hull, in the reactor or the drill room or stuck in the plating)
    if (hash(x, y, s + 9) < 0.035) w.boulders.push({ x: (x + 0.5) * CELL, y: (y + 1) * CELL - 7 });
  }
}

// The Queen's nest: where the first layer ends, when there is another under it. A long low cavern across the Rig's path, its floor
// level with the sills of the side doors once the Rig has come to rest, sealed in rock so that nothing floods it. She sleeps at
// one end on what she has hoarded, and what is left of an earlier crew lies about. Sets w.nest (px: the middle, the floor's top,
// both ends, where she sleeps). Made after everything else and with hash and vnoise only, so the cave above is the cave it was.
export const NEST_SILL = 38; // grains from the hull's top to the floor outside its side doors
function nest(w, s) {
  const { mat, back } = w, rs = w.rigStart, fl = rs.stopCy + NEST_SILL, mid = rs.cx + RIG_W / 2, half = RIG_W / 2 + 62, side = hash(s, 5, 71) < 0.5 ? -1 : 1;
  const x0 = Math.max(14, Math.floor(mid - half)), x1 = Math.min(CW - 15, Math.ceil(mid + half));
  const roofAt = x => { const d = (x + 0.5 - mid) / half, a = Math.sqrt(Math.max(0, 1 - d * d)); return fl - Math.round(5 + a * (22 + vnoise(x * 0.09, 3.3, s + 81) * 10)); };
  for (let x = x0 - 6; x <= x1 + 6; x++) {
    const inX = x >= x0 && x <= x1, top = inX ? roofAt(x) : fl;
    for (let y = fl - 44; y <= fl + 6; y++) {
      const i = y * CW + x;
      if (inX && y >= top && y < fl) { mat[i] = M.AIR; if (!back[i]) back[i] = M.ROCK; }
      else if ((inX ? y >= top - 6 : y >= fl - 14) && (!SOLID[mat[i]] || FALLS[mat[i]])) { mat[i] = M.ROCK; if (!back[i]) back[i] = M.ROCK; } // the shell
    }
  }
  const qc = side < 0 ? x0 + 15 : x1 - 15; // the column she sleeps in
  // her hoard: ore in the floor around her bed, more of it the nearer
  for (let x = qc - 20; x <= qc + 20; x++) for (let y = fl; y < fl + 4; y++) if (x > x0 && x < x1 && vnoise(x * 0.42, y * 0.42, s + 82) > 0.46 + Math.abs(x - qc) * 0.012) mat[y * CW + x] = M.ORE;
  // bones and bits of an earlier crew's kit on the floor, away from the Rig's own column
  for (let k = 0; k < 9; k++) {
    const x = x0 + 8 + Math.floor(hash(k, 6, s + 83) * (x1 - x0 - 16)); if (x > rs.cx - 4 && x < rs.cx + RIG_W + 4) continue;
    const m = hash(k, 7, s + 83) < 0.7 ? M.BONE : M.SCRAP, n = 2 + Math.floor(hash(k, 8, s + 83) * 3);
    for (let j = 0; j < n; j++) mat[(fl - 1) * CW + x + j] = m; if (m === M.BONE && n > 2) mat[(fl - 2) * CW + x + 1] = m;
  }
  // boulders to kick at her, three a side
  for (const sd of [-1, 1]) for (let k = 0; k < 3; k++) w.boulders.push({ x: (mid + sd * (RIG_W / 2 + 12 + k * 13 + hash(k, sd + 2, s + 84) * 5)) * CELL, y: fl * CELL - 7 });
  w.nest = { x: mid * CELL, y: fl * CELL, x0: x0 * CELL, x1: (x1 + 1) * CELL, side, qx: (qc + 0.5) * CELL, qy: fl * CELL - 14 };
}

// The Glass's last hall: where the crystal layer ends, when there is another under it. No guardian: a tall hall of crystal across the
// Rig's path, its roof hung with glass, and under the Rig a plug of crystal the drill has to go through (R.plug, rig.js). The drill
// sets the hall singing, and it comes apart while the drill works: the host drops the glass on whatever is under it. Sets w.cath
// (px: the middle, the floor's top, both ends; spikes: where glass hangs, its tip and the roof it hangs from; shaft: where glass
// falls down the Rig's own shaft onto the hull). `set` as for the garden. hash and vnoise only.
export function cathedral(w, s, mid, fl, set) {
  const { mat } = w, half = RIG_W / 2 + 58, rx0 = w.rigStart.cx, rx1 = w.rigStart.cx + RIG_W - 1;
  const x0 = Math.max(30, Math.floor(mid - half)), x1 = Math.min(CW - 31, Math.ceil(mid + half));
  // (low enough at the sides that the glass hangs where a miner on the floor can see it: a vault over the Rig, a long low roof either side)
  const roofAt = x => { const out = Math.max(0, Math.abs(x + 0.5 - mid) - RIG_W / 2 - 4), end = Math.min(x - x0, x1 - x), vault = 48 - Math.min(24, out * 1.6); return fl - Math.round(Math.min(vault, 13 + end * 1.4) + vnoise(x * 0.09, 6.1, s + 95) * 5); };
  for (let x = x0 - 12; x <= x1 + 12; x++) {
    const inX = x >= x0 && x <= x1, top = inX ? roofAt(x) : fl;
    for (let y = fl - 76; y <= fl + 10; y++) {
      const i = y * CW + x, m = mat[i], shaft = x >= rx0 - 1 && x <= rx1 + 1 && y < fl - 8; // (never fill the Rig's own way down)
      if (inX && y >= top && y < fl) set(i, M.AIR);
      else if (!shaft && (inX ? y >= top - 7 : y >= fl - 30) && (!SOLID[m] || FALLS[m])) set(i, M.ROCK); // the shell
      else if (!shaft && inX && y >= top - 2 && y < top && SOLID[m]) set(i, M.CRYST); // lined with crystal
    }
  }
  // crystal coming up through the floor, never under the Rig or in the doorways
  for (let x = x0 + 2; x < x1 - 1; x++) if (x < rx0 - 8 || x > rx1 + 8) { const n = Math.floor(vnoise(x * 0.3, 8.3, s + 96) * 7) - 3; for (let j = 0; j < n; j++) set((fl - 1 - j) * CW + x, M.CRYST); }
  // glass hanging from the roof: a spike every few columns, longest over the middle of each side
  const spikes = [];
  for (let x = x0 + 5; x <= x1 - 5; x++) {
    if (x >= rx0 - 3 && x <= rx1 + 3) continue;
    if (hash(x, 9, s + 97) > 0.2 || spikes.some(q => Math.abs(q.cx - x) < 5)) continue;
    const top = roofAt(x), len = 4 + Math.floor(hash(x, 10, s + 97) * 6); if (fl - top > 34) continue; // (none up in the vault, out of a miner's sight)
    for (let j = 0; j < len; j++) { const wd = j < len - 3 ? 1 : 0; for (let q = -wd; q <= wd; q++) set((top + j) * CW + x + q, M.CRYST); }
    spikes.push({ cx: x, x: (x + 0.5) * CELL, y: (top + len) * CELL, top, len });
  }
  // down the shaft: the roof over the Rig is the shaft it came down, and the glass round its mouth comes down onto the hull
  const shaft = [0.15, 0.4, 0.62, 0.86].map(f => ({ x: (rx0 + Math.round(f * (RIG_W - 1)) + 0.5) * CELL, y: (fl - 62) * CELL }));
  w.cath = { x: mid * CELL, y: fl * CELL, x0: x0 * CELL, x1: (x1 + 1) * CELL, spikes: spikes.map(({ cx, ...q }) => q), shaft };
}

// The Ferryman's cistern: where the Sump ends, when there is another layer under it. A tall drowned hall across the Rig's path: a
// ledge of rock outside each side door, then a deep pool either side, and a shelf at each far wall. The Ferryman sleeps at the
// bottom of one pool (its home: deeper, with a hole at the bottom) and comes up round the hull when the Rig lands (game.js).
// The vault over the Rig is high enough for its coils to go over the roof. Sets w.ferry (px: the middle, the floor's top, both
// ends, its home side, the pools, where it sleeps). `set` as for the garden. hash and vnoise only.
export const FERRY_LEDGE = 12, FERRY_DEEP = 22; // grains of floor outside a side door, and how deep a pool is under the floor
export function cistern(w, s, mid, fl, set) {
  const { mat } = w, half = RIG_W / 2 + 84, rx0 = w.rigStart.cx, rx1 = w.rigStart.cx + RIG_W - 1, side = hash(s, 6, 131) < 0.5 ? -1 : 1;
  const x0 = Math.max(30, Math.floor(mid - half)), x1 = Math.min(CW - 31, Math.ceil(mid + half));
  const roofAt = x => { const out = Math.max(0, Math.abs(x + 0.5 - mid) - RIG_W / 2), end = Math.min(x - x0, x1 - x), vault = 64 - Math.min(26, out * 0.5); return fl - Math.round(Math.min(vault, 16 + end * 1.5) + vnoise(x * 0.08, 7.3, s + 132) * 5); };
  // a pool's edges, in grains: from past the door's ledge to the shelf at the far wall
  const pools = [-1, 1].map(sd => { const a = sd < 0 ? x0 + 14 : rx1 + 1 + FERRY_LEDGE, b = sd < 0 ? rx0 - 1 - FERRY_LEDGE : x1 - 14; return { sd, a, b, deep: FERRY_DEEP + (sd === side ? 6 : 0) }; });
  const bottom = x => { for (const P of pools) if (x >= P.a && x <= P.b) { const e = Math.min(x - P.a, P.b - x); return fl + Math.min(P.deep, 4 + e * 2) + Math.round(vnoise(x * 0.2, 7.9, s + 133) * 2); } return fl; };
  for (let x = x0 - 12; x <= x1 + 12; x++) {
    const inX = x >= x0 && x <= x1, top = inX ? roofAt(x) : fl, bot = inX ? bottom(x) : fl;
    for (let y = fl - 92; y <= fl + FERRY_DEEP + 14; y++) {
      const i = y * CW + x, m = mat[i], shaft = x >= rx0 - 1 && x <= rx1 + 1 && y < fl + 40; // (never fill the Rig's own way down, or its box)
      if (inX && y >= top && y < bot) set(i, y >= fl + 3 ? M.WATER : M.AIR); // (the water stands three grains under the floor)
      else if (!shaft && (inX ? y >= top - 7 : y >= fl - 40) && (!SOLID[m] || FALLS[m] || m === M.WATER)) set(i, M.ROCK); // the shell, and nothing drains in through it
    }
  }
  // the Rig's way down over the hall is solid slate for a stretch, so no silt or water runs down it before the Rig does
  for (let x = rx0 - 1; x <= rx1 + 1; x++) for (let y = Math.max(10, fl - 132); y < roofAt(x); y++) { const i = y * CW + x; if (!SOLID[mat[i]] || FALLS[mat[i]] || mat[i] === M.WATER) set(i, M.ROCK); }
  // what it has dragged down there: bones on the shelves and the pool floors
  for (let k = 0; k < 10; k++) {
    const P = pools[k & 1], x = P.a + 3 + Math.floor(hash(k, 7, s + 134) * (P.b - P.a - 6)), y = bottom(x) - 1;
    for (let j = 0; j < 2 + (k % 3); j++) if (mat[y * CW + x + j] === M.WATER) set(y * CW + x + j, hash(k, j, s + 135) < 0.8 ? M.BONE : M.SCRAP);
  }
  const H = pools.find(P => P.sd === side), hx = side < 0 ? H.a + 18 : H.b - 18;
  w.ferry = { x: mid * CELL, y: fl * CELL, x0: x0 * CELL, x1: (x1 + 1) * CELL, side, fl, pools: pools.map(P => ({ sd: P.sd, x0: P.a * CELL, x1: (P.b + 1) * CELL, lvl: (fl + 3) * CELL })), hx: (hx + 0.5) * CELL, hy: (fl + H.deep - 6) * CELL };
}

// The Warden's hall: where the Works ends, when there is another layer under it. The first people's last and biggest room, across the
// Rig's path: lined in alloy (all but the floor under the Rig, which is rock, or the drill would be at it all night), a bay in each
// end wall where their striders were kept, three plates let into the floor, and the Warden standing at one end where it always has.
// Any of the Works' halls in the way is gone, and its machines with it. Sets w.ward (px: the hall, its floor row and the box in
// grains for its lights, the side the Warden stands, where it stands, the bays and the plates)
export function armory(w, s, mid, fl, set) {
  const { mat } = w, half = RIG_W / 2 + 92, rx0 = w.rigStart.cx, rx1 = w.rigStart.cx + RIG_W - 1, side = hash(s, 8, 141) < 0.5 ? -1 : 1, H = 30;
  const x0 = Math.max(30, Math.floor(mid - half)), x1 = Math.min(CW - 31, Math.ceil(mid + half)), y0 = fl - H;
  const gone = h => !(h.x1 < x0 - 14 || h.x0 > x1 + 14 || h.y1 < y0 - 14 || h.y0 > fl + 12);
  w.machines = w.machines.filter(q => !w.ruins.some(h => gone(h) && q.x >= h.x0 * CELL && q.x <= (h.x1 + 1) * CELL && q.y >= h.y0 * CELL && q.y <= (h.y1 + 1) * CELL) && !(q.x > (x0 - 14) * CELL && q.x < (x1 + 14) * CELL && q.y > (y0 - 14) * CELL && q.y < (fl + 12) * CELL));
  w.ruins = w.ruins.filter(h => !gone(h));
  const roofAt = x => y0 + Math.max(0, 6 - Math.min(x - x0, x1 - x)); // (a flat roof, its corners cut)
  for (let x = x0 - 8; x <= x1 + 8; x++) {
    const inX = x >= x0 && x <= x1, top = inX ? roofAt(x) : fl, under = x >= rx0 - 1 && x <= rx1 + 1;
    for (let y = y0 - 10; y <= fl + 6; y++) {
      const i = y * CW + x, m = mat[i], shaft = under && y < fl + 2;
      if (inX && y >= top && y < fl) set(i, M.AIR);
      else if (shaft) continue; // (the Rig's own way down, and its box)
      else if (inX && (y >= top - 2 && y < top) || (inX && y >= fl && y < fl + 2 && !under) || (!inX && Math.abs(x - (x < x0 ? x0 : x1)) <= 2 && y >= y0 - 2 && y < fl + 2)) set(i, M.ALLOY); // the lining
      else if ((inX ? y >= top - 8 : y >= y0 - 8) && (!SOLID[m] || FALLS[m] || m === M.WATER)) set(i, M.ROCK); // the shell, and nothing runs in through it
    }
  }
  // the Rig's way down over the hall is solid for a stretch, so nothing runs down it before the Rig does
  for (let x = rx0 - 1; x <= rx1 + 1; x++) for (let y = Math.max(10, fl - 120); y < y0; y++) { const i = y * CW + x; if (!SOLID[mat[i]] || FALLS[mat[i]] || mat[i] === M.WATER) set(i, M.ROCK); }
  // a bay in each end wall: a low room into the lining, where a strider would wait
  const bays = [-1, 1].map(sd => { const bx = sd < 0 ? x0 - 1 : x1 + 1; for (let x = bx - 6; x <= bx + 6; x++) for (let y = fl - 9; y < fl; y++) if (sd < 0 ? x <= bx : x >= bx) set(y * CW + x, M.AIR); return { x: (bx + sd * 3 + 0.5) * CELL, y: fl * CELL - 7 }; });
  const hx = side < 0 ? x0 + 18 : x1 - 18, far = side < 0 ? x1 - 16 : x0 + 16;
  const plates = [rx0 - 22, rx1 + 22, far].map(x => ({ x: (x + 0.5) * CELL, y: fl * CELL }));
  w.ward = { x: mid * CELL, y: fl * CELL, x0: x0 * CELL, x1: (x1 + 1) * CELL, fl, box: { x0, y0, x1, y1: fl + 1 }, side, hx: (hx + 0.5) * CELL, hy: fl * CELL, bays, plates };
}

// The Furnace Gate: where the Kiln ends, when there is another layer under it. A long low basalt chamber across the Rig's path,
// its floor a crust over the magma, cracked at the vents. No guardian: once the drill is on the gate (the plug, rig.js) the magma
// comes up through the vents and the chamber fills from the floor while the drill works (the host's, in game.js). The Rig's own
// box is never carved or filled. Sets w.gate: the chamber in px, its floor row and top row in grains, and the vents
export function furnace(w, s, mid, fl, set) {
  const { mat } = w, half = RIG_W / 2 + 64, rx0 = w.rigStart.cx, rx1 = w.rigStart.cx + RIG_W - 1, H = 46;
  const x0 = Math.max(30, Math.floor(mid - half)), x1 = Math.min(CW - 31, Math.ceil(mid + half));
  const roofAt = x => { const end = Math.min(x - x0, x1 - x); return fl - Math.round(Math.min(H, 12 + end * 1.3) + vnoise(x * 0.11, 4.7, s + 99) * 4); };
  for (let x = x0 - 12; x <= x1 + 12; x++) {
    const inX = x >= x0 && x <= x1, top = inX ? roofAt(x) : fl;
    for (let y = fl - H - 30; y <= fl + 10; y++) {
      const i = y * CW + x, m = mat[i], shaft = x >= rx0 - 1 && x <= rx1 + 1 && y < fl - 8;
      if (inX && y >= top && y < fl) set(i, M.AIR);
      else if (!shaft && (inX ? y >= top - 7 : y >= fl - 30) && (!SOLID[m] || FALLS[m] || m === M.LAVA)) set(i, M.ROCK); // the shell, and no lava pool runs in through it
    }
  }
  // the Rig's way down over the chamber is solid basalt for a stretch, so no cinder drift or lava runs down it into the chamber before the Rig does
  for (let x = rx0 - 1; x <= rx1 + 1; x++) for (let y = Math.max(10, fl - H - 40); y < roofAt(x); y++) { const i = y * CW + x; if (!SOLID[mat[i]] || FALLS[mat[i]] || mat[i] === M.LAVA) set(i, M.ROCK); }
  // the vents: cracks in the floor either side of the Rig, glowing, where the magma will come up
  const vents = [];
  for (const side of [-1, 1]) for (let k = 0; k < 3; k++) {
    const x = side < 0 ? rx0 - 14 - k * 20 - Math.floor(hash(k, 3, s + 98) * 8) : rx1 + 14 + k * 20 + Math.floor(hash(k, 4, s + 98) * 8); if (x <= x0 + 3 || x >= x1 - 3) continue;
    for (let d = 0; d < 6; d++) set((fl + d) * CW + x + (d & 1), M.LAVA);
    vents.push({ x: (x + 0.5) * CELL, y: fl * CELL });
  }
  w.gate = { x: mid * CELL, y: fl * CELL, x0: x0 * CELL, x1: (x1 + 1) * CELL, fl, top: fl - H, vents };
}

// The Broodmother's garden: where the Bloom ends, when there is another layer under it. A cavern across the Rig's path like the
// Queen's nest, taller and grown over. She is rooted at one end, and her four roots come up again as four bulbs: one on the floor
// at the far end, one hanging from the roof on her side, one shut in the rock behind her, one under the floor across the Rig.
// Root is nothing a miner can cut, so it marks the way without being in it: a vein in the floor that runs into the wall, two
// stubs either side of the soft patch over the one below. Sets w.garden (px: the middle, the floor's top, both ends, where she
// stands, the bulbs, and the order she feeds from them). `set(i, m)` puts a grain: straight into the arrays while the world is
// being made, through setCell when a test grows a garden in a world that is already there. hash and vnoise only.
export function garden(w, s, mid, fl, set) {
  const { mat } = w, half = RIG_W / 2 + 66, side = hash(s, 5, 91) < 0.5 ? -1 : 1;
  const x0 = Math.max(30, Math.floor(mid - half)), x1 = Math.min(CW - 31, Math.ceil(mid + half));
  const roofAt = x => { const d = (x + 0.5 - mid) / half, a = Math.sqrt(Math.max(0, 1 - d * d)); return fl - Math.round(8 + a * (30 + vnoise(x * 0.08, 5.3, s + 91) * 9)); };
  for (let x = x0 - 20; x <= x1 + 20; x++) {
    const inX = x >= x0 && x <= x1, top = inX ? roofAt(x) : fl;
    for (let y = fl - 58; y <= fl + 16; y++) {
      const i = y * CW + x, m = mat[i];
      if (inX && y >= top && y < fl) set(i, M.AIR);
      else if ((inX ? y >= top - 6 : y >= fl - 22) && (!SOLID[m] || FALLS[m] || m === M.FUNGUS)) set(i, M.ROCK); // the shell
    }
  }
  // grown over: a mat on the floor, and growth hanging from the roof (never in the Rig's way)
  for (let x = x0 + 1; x < x1; x++) {
    if (vnoise(x * 0.21, 1.7, s + 92) > 0.42) { set(fl * CW + x, M.FUNGUS); if (vnoise(x * 0.33, 2.9, s + 92) > 0.6) set((fl + 1) * CW + x, M.FUNGUS); }
    if (Math.abs(x - mid) > RIG_W / 2 + 4) { const n = Math.floor(vnoise(x * 0.37, 7.1, s + 93) * 5) - 1, top = roofAt(x); for (let j = 0; j < n; j++) set((top + j) * CW + x, M.FUNGUS); }
  }
  const qc = side < 0 ? x0 + 18 : x1 - 18, pocket = (cx, y0, y1) => { for (let y = y0; y <= y1; y++) for (let x = cx - 4; x <= cx + 4; x++) set(y * CW + x, M.AIR); };
  const root = (xa, xb, y) => { for (let x = Math.min(xa, xb); x <= Math.max(xa, xb); x++) { set(y * CW + x, M.ROOT); set((y + 1) * CW + x, M.ROOT); } };
  // where she stands, and the vein that leaves her for the wall behind
  const wx = side < 0 ? x0 - 12 : x1 + 12; root(qc - 9, qc + 9, fl); root(qc, wx, fl);
  // 0: on the floor at the far end, on a stub of root
  const fx = side < 0 ? x1 - 10 : x0 + 10; root(fx - 2, fx + 2, fl);
  // 1: hanging from the roof on her side of the Rig, low enough that a jump with the burner on just reaches it
  const rx = qc - side * 30, by1 = fl - 18; for (let y = roofAt(rx); y <= by1 - 3; y++) { set(y * CW + rx, M.ROOT); set(y * CW + rx + 1, M.ROOT); }
  // 2: shut in the rock behind her: the vein in the floor runs to it
  pocket(wx, fl - 9, fl - 1);
  // 3: under the floor across the Rig: soft growth over it, a stub of root either side
  const ux = Math.round(mid - side * (RIG_W / 2 + 30)); pocket(ux, fl + 6, fl + 11); for (let x = ux - 3; x <= ux + 3; x++) for (let y = fl; y <= fl + 5; y++) set(y * CW + x, M.FUNGUS);
  root(ux - 7, ux - 6, fl); root(ux + 6, ux + 7, fl); root(ux - 2, ux + 2, fl + 12);
  const bulbs = [{ x: (fx + 0.5) * CELL, y: fl * CELL - 9 }, { x: (rx + 1) * CELL, y: by1 * CELL }, { x: (wx + 0.5) * CELL, y: fl * CELL - 9 }, { x: (ux + 0.5) * CELL, y: (fl + 12) * CELL - 9 }];
  const order = [0, 1, 2, 3]; for (let k = 3; k > 0; k--) { const j = Math.floor(hash(s, k, 94) * (k + 1)); [order[k], order[j]] = [order[j], order[k]]; }
  w.garden = { x: mid * CELL, y: fl * CELL, x0: x0 * CELL, x1: (x1 + 1) * CELL, side, bx: (qc + 0.5) * CELL, by: fl * CELL, bulbs, order };
}

// The ship came down beside the crater, nose first, and broke its back. It lies on the side of the crater with more
// room, its tail toward the Rig. Sets w.site (where it is, the flight recorder, the fires) and w.loot (what is in the hold).
function wreck(w, surf, craterX) {
  const { mat, back } = w, W = WRECK[0].length, H = WRECK.length, side = craterX < TW / 2 ? 1 : -1;
  const x0 = (craterX + side * 30) * CPT - (W >> 1), mid = x0 + (W >> 1), gy0 = Math.round(surf[mid] * CPT) - WRECK_FLOOR;
  const col = px => x0 + (side > 0 ? px : W - 1 - px), row = (px, py) => gy0 + py + Math.round((px - W / 2) * 0.07); // nose down a little
  const at = (px, py) => row(px, py) * CW + col(px);
  w.loot = []; const fires = [];
  for (let px = 0; px < W; px++) {
    const x = col(px), floor = row(px, WRECK_FLOOR); if (x < 9 || x >= CW - 9) continue;
    // open sky over it and firm ground under it, whatever the land was doing here
    for (let y = Math.max(1, row(px, 0) - 6); y < floor; y++) { const i = y * CW + x; mat[i] = M.AIR; back[i] = 0; }
    for (let y = floor; y < floor + 24 && y < CH - 9; y++) { const i = y * CW + x; if (SOLID[mat[i]] && !FALLS[mat[i]] && y > floor + 3) break; mat[i] = M.DIRT; if (!back[i]) back[i] = M.DIRT; }
    for (let py = 0; py < H; py++) {
      const ch = WRECK[py][px]; if (ch === ' ') continue; const i = at(px, py);
      mat[i] = ch === '#' ? M.SCRAP : M.AIR; back[i] = M.METAL;
      if (ch === 'c') w.loot.push({ k: w.loot.length % 3 === 2 ? 'ice' : 'ore', x: (x + 0.5) * CELL, y: (row(px, py) + 1) * CELL - 3 });
      if (ch === 'x') w.site = { box: { x: (x + 0.5) * CELL, y: (row(px, py) + 1) * CELL } };
    }
  }
  // the earth it pushed up: a bank falling away from each end, so nobody has to climb a cliff to get to it
  for (const end of [0, W - 1]) for (let k = 1; k <= 26; k++) {
    const x = col(end) + (end ? side : -side) * k; if (x < 9 || x >= CW - 9) break;
    const top = row(end, WRECK_FLOOR) + Math.floor(k * 0.7) + (hash(x, 3, w.seed % 1009) < 0.3 ? 1 : 0);
    for (let y = top; y < top + 30 && y < CH - 9; y++) { const i = y * CW + x; if (SOLID[mat[i]] && !FALLS[mat[i]]) break; mat[i] = M.DIRT; if (!back[i]) back[i] = M.DIRT; }
  }
  // bits of it lie about, and two of them are still burning
  for (const [px, n] of [[-12, 3], [-7, 2], [33, 2], [34, 3], [W + 5, 3], [W + 10, 2], [W + 17, 2]]) {
    const x = col(px); if (x < 10 || x >= CW - 12) continue; let y = 2; while (y < CH - 10 && !SOLID[mat[y * CW + x]]) y++;
    for (let k = 0; k < n; k++) for (let j = 0; j < (k === 1 ? 2 : 1); j++) { const i = (y - 1 - j) * CW + x + k * side; if (!mat[i]) { mat[i] = M.SCRAP; back[i] = back[i] || 0; } }
    if (px === 33 || px === -12) fires.push({ x: (x + 1.5 * side) * CELL, y: (y - 2) * CELL });
  }
  const bx = Math.min(col(0), col(W - 1)) * CELL, by = row(0, 0) * CELL;
  w.site = { ...(w.site || {}), x: bx, y: by, w: W * CELL, h: H * CELL, cx: mid * CELL, cy: row(W >> 1, 9) * CELL, fires, side, lamps: [[15, 8], [46, 8]].map(([px, py]) => ({ x: (col(px) + 0.5) * CELL, y: row(px, py) * CELL })) };
}

// ---------- the host's rules: loose grains fall and pile, water flows, 30 times a second ----------
// Only chunks where something changed lately are looked at, so a quiet cave costs nothing.
export function step(w) {
  const { mat, awake } = w; const t = ++w.tick, ltr = t & 1;
  let moved = 0;
  for (let cy = CYN - 1; cy >= 0; cy--) {
    let any = false; for (let k = 0; k < CXN; k++) if (awake[cy * CXN + k]) { any = true; break; }
    if (!any) continue;
    const yTop = cy * CS, yBot = Math.min(CH - 2, yTop + CS - 1);
    for (let y = yBot; y >= yTop; y--) for (let kc = 0; kc < CXN; kc++) {
      const cx = ltr ? kc : CXN - 1 - kc; if (!awake[cy * CXN + cx]) continue;
      const xa = Math.max(1, cx * CS), xb = Math.min(CW - 2, cx * CS + CS - 1);
      for (let kx = xa; kx <= xb; kx++) {
        const x = ltr ? kx : xb - (kx - xa); let i = y * CW + x; const m = mat[i];
        if (FALLS[m]) {
          // straight down (through water too), up to two grains a tick; else down a slope
          let n = 0;
          while (n < 2) { const b = i + CW, mb = mat[b]; if (mb === M.AIR || mb === M.WATER || mb === M.LAVA) { swap(w, i, b); i = b; n++; } else break; }
          if (!n) { const sd = ((x + y + t) & 1) ? 1 : -1; for (const d of [sd, -sd]) { const sm = mat[i + d], dm = mat[i + CW + d]; if (!SOLID[sm] && !SOLID[dm]) { swap(w, i, i + CW + d); i += CW + d; n = 1; break; } } }
          if (n) { moved++; wake(w, i); }
        } else if (m === M.WATER) {
          let n = 0;
          while (n < 2 && mat[i + CW] === M.AIR) { swap(w, i, i + CW); i += CW; n++; }
          if (!n) {
            const sd = ((x * 7 + y + t) & 1) ? 1 : -1;
            for (const d of [sd, -sd]) if (mat[i + d] === M.AIR && mat[i + CW + d] === M.AIR) { swap(w, i, i + CW + d); i += CW + d; n = 1; break; }
            // water with water on top of it is under pressure: it spreads sideways, which is how a pool finds its level
            if (!n && mat[i - CW] === M.WATER) for (const d of [sd, -sd]) { let j = i, k = 0; while (k < 3 && mat[j + d] === M.AIR) { j += d; k++; if (mat[j + CW] === M.AIR) break; } if (j !== i) { swap(w, i, j); i = j; n = 1; break; } }
            // a lone drop on dry ground dries up
            if (!n && mat[i - 1] !== M.WATER && mat[i + 1] !== M.WATER && mat[i - CW] !== M.WATER && mat[i + CW] !== M.WATER && hash(x, y, t) < 0.03) { setCell(w, i, M.AIR); n = 1; }
          }
          if (n) { moved++; wake(w, i); }
        } else if (m === M.LAVA) {
          // where it meets water, foam or ice it sets to rock (the water goes up as steam, the ice melts). Otherwise it flows like water
          // but slowly: it drops a grain a tick, slides on about two ticks in five, and only a grain sideways under pressure
          let n = 0;
          for (const j of [i + CW, i - 1, i + 1, i - CW]) { const mj = mat[j]; if (mj === M.WATER || mj === M.FOAM || mj === M.ICE) { setCell(w, j, mj === M.ICE ? M.WATER : mj === M.WATER ? M.AIR : M.ROCK); setCell(w, i, M.ROCK); wake(w, j); n = 1; break; } }
          if (!n) {
            const sd = ((x * 7 + y + t) & 1) ? 1 : -1, d0 = mat[i + CW] === M.AIR;
            let to = d0 ? i + CW : -1;
            if (to < 0) for (const d of [sd, -sd]) if (mat[i + d] === M.AIR && mat[i + CW + d] === M.AIR) { to = i + CW + d; break; }
            if (to < 0 && mat[i - CW] === M.LAVA) for (const d of [sd, -sd]) if (mat[i + d] === M.AIR) { to = i + d; break; }
            if (to >= 0) { if (d0 || w.fast || hash(x, y, t) < 0.4) { swap(w, i, to); i = to; } n = 1; } // (one that waits its turn still counts as moving, so the settle does not stop on it)
          }
          if (n) { moved++; wake(w, i); }
        }
      }
    }
  }
  for (let c = 0; c < awake.length; c++) if (awake[c]) awake[c]--;
  return moved;
}

// ---------- digging ----------
// A bite (host only; the jackhammer, the lance, a flung boulder): an ellipse of damage, long across the blow and short along it.
// (px, py) is where the blow lands, (ax, ay) the way it was struck, back how far behind that the miner stands.
// Grains that take enough break; some of the broken rock flies off as chips that land as loose rubble.
// Returns what happened, for the sounds and the drops.
export function bite(w, px, py, ax, ay, along, across, power, back = 0, rnd = Math.random) {
  const out = { n: 0, hit: 0, m: 0, bounce: false, drops: [], fell: 0 };
  const r = Math.max(along, across) + back, x0 = Math.max(1, Math.floor((px - r) / CELL)), x1 = Math.min(CW - 2, Math.floor((px + r) / CELL)), y0 = Math.max(1, Math.floor((py - r) / CELL)), y1 = Math.min(CH - 2, Math.floor((py + r) / CELL));
  const count = new Uint16Array(NMAT); let hard0 = 0;
  for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
    // the shape: half an ellipse ahead of the blow, and a straight run back toward the miner, so no corners get left behind
    const dx = (x + 0.5) * CELL - px, dy = (y + 0.5) * CELL - py, v = (-dx * ay + dy * ax) / across; let u = dx * ax + dy * ay;
    u = u >= 0 ? u / along : u >= -back ? 0 : (u + back) / along; const q = u * u + v * v;
    if (q > 1) continue;
    const i = y * CW + x, m = w.mat[i]; if (!SOLID[m]) continue;
    const hp = HP[m]; if (!hp) { hard0++; continue; }
    out.hit++; count[m]++;
    const d = w.dmg[i] + Math.max(1, Math.round(power * 4 * (1 - 0.55 * q) * (0.75 + rnd() * 0.5)));
    if (d >= hp) {
      const T = MAT[m]; dugOut(w, i, m); setCell(w, i, M.AIR); out.n++;
      if (T.rub && rnd() < T.rubP) w.chips.push({ x: (x + 0.5) * CELL, y: (y + 0.5) * CELL, vx: -ax * (40 + rnd() * 90) + (rnd() - 0.5) * 80, vy: -ay * 60 - 60 - rnd() * 110, m: T.rub, t: 0 });
      if (T.drop) { w.acc[m] += 1; if (w.acc[m] >= T.per) { w.acc[m] -= T.per; out.drops.push({ k: T.drop, x: (x + 0.5) * CELL, y: (y + 0.5) * CELL }); } }
    } else { w.dmg[i] = d; const st = Math.min(3, Math.ceil((d / hp) * 3)); if (st !== w.stg[i]) { w.stg[i] = st; mark(w, i); } }
  }
  let best = 0; for (let m = 1; m < NMAT; m++) if (count[m] > best) { best = count[m]; out.m = m; }
  if (!out.hit && hard0) { out.bounce = true; out.m = matPx(w, px + ax * 2, py + ay * 2) || M.METAL; }
  if (out.n) out.fell = caveIn(w, x0, y0, x1, y1, out.drops);
  return out;
}

// After a bite: rock left hanging in mid-air comes down. Looks at a window around the bite; any lump of rigid rock
// inside it that reaches neither the window's edge nor bedrock or hull turns to rubble and falls.
const MARGIN = 22;
let seenBuf = null, stack = null;
export function caveIn(w, bx0, by0, bx1, by1, drops) {
  const x0 = Math.max(1, bx0 - MARGIN), y0 = Math.max(1, by0 - MARGIN), x1 = Math.min(CW - 2, bx1 + MARGIN), y1 = Math.min(CH - 2, by1 + MARGIN), ww = x1 - x0 + 1, hh = y1 - y0 + 1;
  if (!seenBuf || seenBuf.length < ww * hh) { seenBuf = new Uint8Array(ww * hh); stack = new Int32Array(ww * hh); } else seenBuf.fill(0, 0, ww * hh);
  const { mat } = w; let sp = 0;
  const push = (x, y) => { const k = (y - y0) * ww + (x - x0); if (seenBuf[k]) return; if (!RIGID[mat[y * CW + x]]) return; seenBuf[k] = 1; stack[sp++] = k; };
  for (let x = x0; x <= x1; x++) { push(x, y0); push(x, y1); }
  for (let y = y0; y <= y1; y++) { push(x0, y); push(x1, y); }
  // anything fixed inside the window holds too
  for (let y = y0 + 1; y < y1; y++) for (let x = x0 + 1; x < x1; x++) { const m = mat[y * CW + x]; if (m === M.BED || m === M.METAL || m === M.HEART || m === M.DOOR || m === M.BRACE) push(x, y); }
  while (sp) { const k = stack[--sp], x = x0 + k % ww, y = y0 + ((k / ww) | 0); if (x > x0) push(x - 1, y); if (x < x1) push(x + 1, y); if (y > y0) push(x, y - 1); if (y < y1) push(x, y + 1); }
  let fell = 0;
  for (let y = y0 + 1; y < y1; y++) for (let x = x0 + 1; x < x1; x++) {
    const k = (y - y0) * ww + (x - x0); if (seenBuf[k]) continue; const i = y * CW + x, m = mat[i]; if (!RIGID[m]) continue;
    const T = MAT[m]; fell++;
    if (T.drop) { w.acc[m] += 1; if (w.acc[m] >= T.per) { w.acc[m] -= T.per; drops && drops.push({ k: T.drop, x: (x + 0.5) * CELL, y: (y + 0.5) * CELL }); } }
    setCell(w, i, T.rub && T.rub !== m ? T.rub : m === M.ICE || m === M.CRYST || m === M.FOAM ? M.AIR : M.GRAVEL);
  }
  return fell;
}

// chips of broken rock in flight (host only): where one lands it becomes a loose grain
export function stepChips(w, dt) {
  const { chips, mat } = w;
  for (let k = chips.length - 1; k >= 0; k--) {
    const c = chips[k]; c.t += dt; c.vy += 600 * dt;
    // in steps of 3 px at most, like everything loose: a chip that only looked at where its frame ended went through the Rig's roof on a slow frame and lay on the bridge
    const n = Math.max(1, Math.ceil(Math.max(Math.abs(c.vx), Math.abs(c.vy)) * dt / 3)); let stop = c.t > 3;
    for (let q = 0; q < n && !stop; q++) {
      const nx = c.x + c.vx * dt / n, ny = c.y + c.vy * dt / n, cx = Math.floor(nx / CELL), cy = Math.floor(ny / CELL);
      if (!inside(cx, cy) || SOLID[mat[cy * CW + cx]]) stop = true; else { c.x = nx; c.y = ny; }
    }
    if (stop) {
      const ox = Math.floor(c.x / CELL), oy = Math.floor(c.y / CELL);
      if (inside(ox, oy) && mat[oy * CW + ox] === M.AIR && ox > 0 && ox < CW - 1 && oy > 0 && oy < CH - 1) setCell(w, oy * CW + ox, c.m);
      chips.splice(k, 1);
    }
  }
}

// carve or fill a round patch (blasts, the drill, tests). keep: a function (material) => true to leave a grain alone
export function fillDisc(w, px, py, r, m, keep) {
  const x0 = Math.max(1, Math.floor((px - r) / CELL)), x1 = Math.min(CW - 2, Math.floor((px + r) / CELL)), y0 = Math.max(1, Math.floor((py - r) / CELL)), y1 = Math.min(CH - 2, Math.floor((py + r) / CELL)); let n = 0;
  for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) { const dx = (x + 0.5) * CELL - px, dy = (y + 0.5) * CELL - py; if (dx * dx + dy * dy > r * r) continue; const i = y * CW + x, was = w.mat[i]; if (was === m || was === M.BED || (keep && keep(was))) continue; setCell(w, i, m); n++; }
  return n;
}

// A blast (host only): a round hole, bedrock too near the middle; the rock around it cracks, bits fly, and whatever
// was left hanging comes down. Hull, doors and the heart hold. Returns what happened, for the sounds and the drops.
export function blast(w, px, py, r, rnd = Math.random) {
  const out = { n: 0, drops: [], fell: 0 }, R2 = r + 10;
  const x0 = Math.max(2, Math.floor((px - R2) / CELL)), x1 = Math.min(CW - 3, Math.floor((px + R2) / CELL)), y0 = Math.max(2, Math.floor((py - R2) / CELL)), y1 = Math.min(CH - 10, Math.floor((py + R2) / CELL));
  for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
    const dx = (x + 0.5) * CELL - px, dy = (y + 0.5) * CELL - py, d = Math.sqrt(dx * dx + dy * dy); if (d > R2) continue;
    const i = y * CW + x, m = w.mat[i]; if (m === M.AIR || m === M.METAL || m === M.HEART || m === M.DOOR) continue;
    const T = MAT[m], hp = HP[m]; let gone = false;
    if (d <= r) gone = m !== M.BED || d <= r * 0.55;
    else if (hp) { const dm = w.dmg[i] + Math.round(hp * (1 - (d - r) / 10) * (0.5 + rnd() * 0.6)); if (dm >= hp) gone = true; else { w.dmg[i] = dm; const st = Math.min(3, Math.ceil((dm / hp) * 3)); if (st !== w.stg[i]) { w.stg[i] = st; mark(w, i); } } }
    if (!gone) continue;
    if (SOLID[m]) out.n++;
    if (T.drop) { w.acc[m] += 1; if (w.acc[m] >= T.per) { w.acc[m] -= T.per; out.drops.push({ k: T.drop, x: (x + 0.5) * CELL, y: (y + 0.5) * CELL }); } }
    if (T.rub && rnd() < 0.07 && w.chips.length < 400) { const k = 120 + rnd() * 200, q = d || 1; w.chips.push({ x: (x + 0.5) * CELL, y: (y + 0.5) * CELL, vx: dx / q * k, vy: dy / q * k - 80, m: T.rub, t: 0 }); }
    dugOut(w, i, m); setCell(w, i, M.AIR);
  }
  out.fell = caveIn(w, x0, y0, x1, y1, out.drops);
  return out;
}
// The plasma cutter (host only): everything breakable in a small round spot takes the same share of its strength,
// so crystal cuts as fast as dirt; ice turns to water. Returns what happened.
export function cutDisc(w, px, py, r, frac) {
  const out = { n: 0, hit: 0, m: 0, drops: [], fell: 0, melted: 0 };
  const x0 = Math.max(1, Math.floor((px - r) / CELL)), x1 = Math.min(CW - 2, Math.floor((px + r) / CELL)), y0 = Math.max(1, Math.floor((py - r) / CELL)), y1 = Math.min(CH - 2, Math.floor((py + r) / CELL));
  for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
    const dx = (x + 0.5) * CELL - px, dy = (y + 0.5) * CELL - py; if (dx * dx + dy * dy > r * r) continue;
    const i = y * CW + x, m = w.mat[i], hp = HP[m]; if (!hp) { if (SOLID[m] && !out.m) out.m = m; continue; }
    out.hit++; out.m = m;
    if (m === M.ICE) { setCell(w, i, M.WATER); out.melted++; out.n++; continue; }
    const d = w.dmg[i] + Math.max(1, Math.ceil(hp * frac));
    if (d >= hp) { const T = MAT[m]; dugOut(w, i, m); setCell(w, i, M.AIR); out.n++; if (T.drop) { w.acc[m] += 1; if (w.acc[m] >= T.per) { w.acc[m] -= T.per; out.drops.push({ k: T.drop, x: (x + 0.5) * CELL, y: (y + 0.5) * CELL }); } } }
    else { w.dmg[i] = d; const st = Math.min(3, Math.ceil((d / hp) * 3)); if (st !== w.stg[i]) { w.stg[i] = st; mark(w, i); } }
  }
  if (out.n) out.fell = caveIn(w, x0, y0, x1, y1, out.drops);
  return out;
}

// ---------- the burner ----------
// The hand laser every miner carries. It burns a tunnel a miner can walk down while holding the button, whichever
// way it is aimed, and that takes a plan in whole grains rather than a beam's width:
//   level (aimed within 25 degrees of level): eight rows up from the boots (the miner and room for the helmet),
//     dead level. A miner walking into a face that is half burnt would climb onto what is left of it and the tunnel
//     would creep upward, so while a level burn has something to burn the boots do not step up (`flat` in miner.js).
//   a ramp (25 to 70 degrees): stairs of one grain a column, up or down, with the headroom an upright miner needs.
//   a shaft (within 20 degrees of straight up or down): as wide as a miner and a grain each side.
// The plan hangs on the column the miner's front edge is in and the row the boots are in, so it does not shift as
// the miner shuffles forward. Only a grain the beam can see takes the heat (a side open to the air, and clear air
// between it and the laser), so rock burns from its face inward and nothing burns through a wall. What lies on top
// of the miner burns too, seen or not: that is how a buried miner gets out.
// Nothing is left lying: what burns is gone (ore, crystal and ice still come away in chunks).
export const BURN_REACH = 30, BURN_UP = 12, BURN_N = 7; // px from the middle of the miner; the laser's height above the boots; columns ahead
const burnSeen = (w, px, py, x, y) => {
  const dx = (x + 0.5) * CELL - px, dy = (y + 0.5) * CELL - py, d = Math.hypot(dx, dy), n = Math.floor((d - 3) / 3);
  for (let k = 1; k <= n; k++) { const q = k * 3 / d; if (SOLID[matPx(w, px + dx * q, py + dy * q)]) return false; }
  return true;
};
export const burnKind = (ax, ay) => Math.abs(ay) < 0.42 ? 0 : Math.abs(ay) > 0.94 ? 2 : 1; // level, ramp, shaft
// every grain the burner at (px, py) (the middle of the miner), aimed along (ax, ay), is working on:
// each(i, material, how far off 0..1, x, y). Any machine may ask (it is how the beams are drawn); only the host burns.
export function scanBurn(w, px, py, ax, ay, each) {
  const mat = w.mat, sx = ax < 0 ? -1 : 1, up = ay < 0, kind = burnKind(ax, ay), feet = py + BURN_UP;
  const r = Math.floor((feet - 0.5) / CELL), c = Math.floor((px + sx * 4.99) / CELL); // the row the boots are in, the column the front edge is in
  const bx0 = Math.floor((px - 5) / CELL), bx1 = Math.floor((px + 4.99) / CELL);       // the columns the miner stands in
  const at = (x, y, far, sure) => {
    if (x < 1 || y < 1 || x > CW - 2 || y > CH - 2) return; const i = y * CW + x, m = mat[i]; if (!SOLID[m]) return;
    if (!sure) { if (SOLID[mat[i - 1]] && SOLID[mat[i + 1]] && SOLID[mat[i - CW]] && SOLID[mat[i + CW]]) return; if (!burnSeen(w, px, py, x, y)) return; }
    each(i, m, far, x, y);
  };
  for (let x = bx0; x <= bx1; x++) for (let y = r - 5; y <= r; y++) at(x, y, 0, true); // on top of the miner
  if (kind === 0) {
    for (let x = bx0; x <= bx1; x++) for (let y = r - 7; y <= r - 6; y++) at(x, y, 0.2);
    for (let n = 1; n <= BURN_N; n++) for (let y = r - 7; y <= r; y++) { if (n === BURN_N && (y === r - 7 || y === r)) continue; at(c + sx * n, y, n / BURN_N); }
  } else if (kind === 1) {
    if (up) for (let x = bx0; x <= bx1; x++) for (let y = r - 8; y <= r - 6; y++) at(x, y, 0.2); // room over the head to step up into
    else { for (let x = bx0; x <= bx1; x++) at(x, r + 1, -0.3, true); at(c + sx, r + 1, -0.3, true); } // going down, the step the miner stands on and the next one, or the floor never keeps up with the walking
    for (let n = 1; n <= BURN_N; n++) { const lo = up ? r - n : r + n, hi = up ? r - n - 8 : r - 7; for (let y = hi; y <= lo; y++) at(c + sx * n, y, n / BURN_N); }
  } else {
    const x0 = Math.floor((px - 9) / CELL), x1 = Math.floor((px + 8.99) / CELL);
    for (let x = x0; x <= x1; x++) for (let n = 1; n <= BURN_N; n++) at(x, up ? r - 5 - n : r + n, n / BURN_N);
  }
}
// one tick of the burner (host only), about twelve a second. Returns what happened, like a bite.
export function burn(w, px, py, ax, ay, power, rnd = Math.random) {
  const out = { n: 0, hit: 0, m: 0, drops: [], fell: 0, hard: 0 }, gone = [], count = new Uint16Array(NMAT);
  let x0 = CW, x1 = 0, y0 = CH, y1 = 0;
  scanBurn(w, px, py, ax, ay, (i, m, far, x, y) => {
    const hp = HP[m]; if (!hp) { out.hard++; if (!out.m) out.m = m; return; }
    out.hit++; count[m]++;
    const d = w.dmg[i] + Math.max(1, Math.round(power * 4 * (1 - 0.45 * far) * (0.8 + rnd() * 0.4)));
    if (d >= hp) { gone.push(i); if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
    else { w.dmg[i] = d; const st = Math.min(3, Math.ceil((d / hp) * 3)); if (st !== w.stg[i]) { w.stg[i] = st; mark(w, i); } }
  });
  // (burnt after the look, so that one grain going does not bare the next within the same tick)
  for (const i of gone) { const m = w.mat[i], T = MAT[m]; dugOut(w, i, m); setCell(w, i, M.AIR); out.n++; if (T.drop) { w.acc[m] += 1; if (w.acc[m] >= T.per) { w.acc[m] -= T.per; out.drops.push({ k: T.drop, x: (i % CW + 0.5) * CELL, y: (((i / CW) | 0) + 0.5) * CELL }); } } }
  let best = 0; for (let m = 1; m < NMAT; m++) if (count[m] > best) { best = count[m]; out.m = m; }
  if (out.n) out.fell = caveIn(w, x0, y0, x1, y1, out.drops);
  return out;
}

// ---------- over the network ----------
// one number for a grain: where it is, what it is, and how cracked
const code = (w, i) => w.mat[i] | (w.stg[i] << 6);
// the grains in `set` as numbers; with the host's memory of what was sent, grains that are back as they were are left out
export function pack(w, set, remember) {
  const out = [];
  if (remember) { if (!w.sent) { w.sent = new Uint8Array(NC); for (let i = 0; i < NC; i++) w.sent[i] = w.mat[i]; for (const i of w.edited) w.sent[i] = 255; for (const i of set) w.sent[i] = 255; } for (const i of set) { const c = code(w, i); if (w.sent[i] !== c) { w.sent[i] = c; out.push(i * 256 + c); } } }
  else for (const i of set) out.push(i * 256 + code(w, i));
  return out;
}
// returns [grain, what it was] for each grain that changed
export function unpack(w, a) {
  const got = [];
  for (let k = 0; k < a.length; k++) { const v = a[k], i = Math.floor(v / 256), c = v & 255; if (!(i >= 0 && i < NC)) continue; const was = w.mat[i], m = c & 63; if (m >= NMAT) continue; setCell(w, i, m, true); w.stg[i] = c >> 6; got.push([i, was]); }
  return got;
}
// a short fingerprint of the grains: the tests check every machine has the same world
export function checksum(w) { let h = 2166136261; for (let i = 0; i < NC; i++) h = Math.imul(h ^ w.mat[i], 16777619); return (h >>> 0).toString(16); }

// ---------- the rock heals (host only) ----------
// What the crew digs, bores, cuts or blasts out of plain rock (not ore, crystal or ice: what was mined stays mined) is
// remembered, with when. Later the planet grows it back, a grain at a time and from the edges in, the way a scab closes:
// a grain comes back only into air, with rock on at least two sides (now and then on one), once it was dug before
// `before` (on the world's clock, `w.now`), and where `clear(x, y)` says nothing is in the way. Returns how many grains
// closed, and where one was. Host only, so it may use Math.random.
export function dugOut(w, i, m) { if (!HEALS[m]) return; if (!w.was[i]) w.dug.push(i, w.now); w.was[i] = m; }
export function heal(w, n, before, clear) {
  const D = w.dug, out = { n: 0, x: 0, y: 0 }; if (!D.length || n <= 0) return out;
  let at = w.healAt < D.length ? w.healAt : 0, gone = 0;
  // (it looks through a sixth of the list at a time, 900 holes at least: a long dig's tunnels still get a look every few seconds)
  for (let looked = 0, most = Math.max(900, D.length / 12); looked < most && looked * 2 < D.length && out.n < n; looked++, at = at + 2 < D.length ? at + 2 : 0) {
    const i = D[at]; if (i < 0) { gone++; continue; }
    const m = w.mat[i];
    if (m !== M.AIR) { if (!FALLS[m] && !LIQUID[m]) { w.was[i] = 0; D[at] = -1; } continue; } // something that stays lies there now (foam, a brace, the Rig): forget the hole. Rubble or water may only be passing: look again later
    if (D[at + 1] > before) continue;
    const g = GRIPS[w.mat[i - 1]] + GRIPS[w.mat[i + 1]] + GRIPS[w.mat[i - CW]] + GRIPS[w.mat[i + CW]];
    if (g < 2 && (!g || Math.random() > 0.1)) continue; // (a corner closes at once; a flat wall only buds now and then, or a straight tunnel open at both ends would never close)
    const x = (i % CW + 0.5) * CELL, y = (((i / CW) | 0) + 0.5) * CELL; if (clear && !clear(x, y)) continue;
    setCell(w, i, w.was[i]); w.was[i] = 0; D[at] = -1; out.n++; out.x = x; out.y = y;
  }
  w.healAt = at;
  if (gone > 300) { let k = 0; for (let j = 0; j < D.length; j += 2) if (D[j] >= 0) { D[k++] = D[j]; D[k++] = D[j + 1]; } D.length = k; w.healAt = 0; } // tidy the list now and then
  return out;
}

// ---- the gadgets' work on the grains (host only) ----
// the tuning fork: every crystal grain in a cone along the aim (reach px, cos of the half angle) shatters. Answers how many
export function ring(w, x, y, ax, ay, reach, cosHalf) {
  let n = 0; const x0 = Math.max(1, Math.floor((x - reach) / CELL)), x1 = Math.min(CW - 2, Math.floor((x + reach) / CELL)), y0 = Math.max(1, Math.floor((y - reach) / CELL)), y1 = Math.min(CH - 2, Math.floor((y + reach) / CELL));
  for (let gy = y0; gy <= y1; gy++) for (let gx = x0; gx <= x1; gx++) {
    const dx = (gx + 0.5) * CELL - x, dy = (gy + 0.5) * CELL - y, d = Math.hypot(dx, dy); if (d > reach || d < 2 || (dx * ax + dy * ay) / d < cosHalf) continue;
    const i = gy * CW + gx; if (w.mat[i] !== M.CRYST) continue; dugOut(w, i, M.CRYST); setCell(w, i, M.AIR); n++;
  }
  return n;
}
// the cryo gun: in a disc, water freezes to ice and lava sets to rock. Answers how many
export function freeze(w, x, y, r) {
  let n = 0; const x0 = Math.max(1, Math.floor((x - r) / CELL)), x1 = Math.min(CW - 2, Math.floor((x + r) / CELL)), y0 = Math.max(1, Math.floor((y - r) / CELL)), y1 = Math.min(CH - 2, Math.floor((y + r) / CELL));
  for (let gy = y0; gy <= y1; gy++) for (let gx = x0; gx <= x1; gx++) {
    if (Math.hypot((gx + 0.5) * CELL - x, (gy + 0.5) * CELL - y) > r) continue;
    const i = gy * CW + gx, m = w.mat[i]; if (m === M.WATER) { setCell(w, i, M.ICE); n++; } else if (m === M.LAVA) { setCell(w, i, M.ROCK); n++; }
  }
  return n;
}
// the arc prod: the water that touches a point (within 3 grains), followed grain to grain up to most grains. Answers a Set of grain indexes (empty: no water there)
export function waterBody(w, x, y, most) {
  const out = new Set(), gx = Math.floor(x / CELL), gy = Math.floor(y / CELL), q = [];
  for (let j = -3; j <= 3 && !q.length; j++) for (let i = -3; i <= 3; i++) { const k = (gy + j) * CW + gx + i; if (gx + i > 0 && gx + i < CW - 1 && gy + j > 0 && gy + j < CH - 1 && w.mat[k] === M.WATER) { q.push(k); out.add(k); break; } }
  while (q.length && out.size < most) { const k = q.shift(); for (const d of [1, -1, CW, -CW]) { const n = k + d; if (n > 0 && n < w.mat.length && !out.has(n) && w.mat[n] === M.WATER) { out.add(n); q.push(n); } } }
  return out;
}

