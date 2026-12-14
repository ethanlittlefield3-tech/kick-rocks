// ---------- the planet's layers: what each one is made of, how it looks and what lives in it ----------
// A descent is a stack of layers. The Crust is always on top and the Heart's layer always at the bottom; the ones
// between are drawn from the pool, in an order the planet's seed picks. Everything here is plain data and whole-number
// sums, so every machine agrees on it.
//
// pal: the colours the ground is painted in (art.js paints one atlas a layer). rim: the dust on top of each material.
// amb: the light there is with every lamp off. wall: the tint of what has been dug out. water: the pools, deep and top.
// crit: how often each family turns up when the director sends something (see critters.js).

const h = (a, b) => { let x = (Math.imul(a | 0, 374761393) + Math.imul(b | 0, 668265263)) | 0; x = Math.imul(x ^ (x >>> 13), 1274126177); return ((x ^ (x >>> 16)) >>> 0) / 4294967296; };

export const POOL = ['fungal', 'crystal'];
export function biomeOf(seed, layer, layers) {
  if (layer <= 0) return 'crust';
  if (layer >= layers - 1) return 'living';
  const order = POOL.map((k, i) => [h(seed, 500 + i), k]).sort((a, b) => a[0] - b[0]).map(e => e[1]);
  return order[(layer - 1) % order.length]; // a descent longer than the pool goes round it again
}

export const BIOMES = {
  crust: {
    name: 'The Crust', say: 'Dead rock, ice and rust. That is what the survey said.',
    amb: [0.045, 0.045, 0.06], wall: [0.36, 0.38, 0.46], water: [0.1, 0.3, 0.48], waterTop: [0.55, 0.85, 1],
    pal: {}, rim: {}, crit: { eater: 1, mite: 1 },
  },
  fungal: {
    name: 'The Bloom', say: 'Warm, wet and growing. Nothing in the survey grows.',
    amb: [0.028, 0.058, 0.052], wall: [0.3, 0.44, 0.4], water: [0.06, 0.32, 0.27], waterTop: [0.5, 1, 0.78],
    pal: {
      dirt: ['#3f2d3d', '#4b3647', '#352636', '#573f50', '#44303f'],   // black loam with a plum cast
      rock: ['#33464a', '#3d5256', '#2b3c40', '#475d60'],             // damp green slate
      bed: ['#141c1f', '#192326', '#101719'],
      sand: ['#6c7a52', '#7b8a5d', '#5d6a46', '#8a9a69'],             // spore drift
      ore: ['#34444a', '#3d4e53', '#2e3c41'],
      soil: ['#4a3446', '#573d51', '#3d2a3b', '#624659'],
      gravel: ['#40565a', '#4a6266', '#364a4e', '#566e71'],
    },
    rim: { 1: [0.36, 0.78, 0.6], 2: [0.42, 0.7, 0.66], 3: [0.14, 0.24, 0.24], 4: [0.7, 0.82, 0.5], 10: [0.4, 0.7, 0.56], 11: [0.45, 0.68, 0.66] },
    crit: { eater: 1, walker: 2 },
  },
  crystal: {
    name: 'The Glass', say: 'Every sound down here comes back. Keep it down.',
    amb: [0.034, 0.044, 0.085], wall: [0.3, 0.36, 0.56], water: [0.1, 0.22, 0.52], waterTop: [0.6, 0.8, 1],
    pal: {
      dirt: ['#2f3350', '#383d5c', '#282c46', '#424868', '#33385a'],  // blue-black grit
      rock: ['#2b2f4a', '#343957', '#23273e', '#3d4364'],             // midnight slabs
      bed: ['#0f1020', '#141528', '#0b0c18'],
      sand: ['#8f9cc4', '#a0acd2', '#7d8ab2', '#b2bde0'],             // ground glass
      ore: ['#2e3150', '#373b5b', '#272a45'],
      cryst: ['#1c1f36', '#23263f'],
      soil: ['#353a5a', '#3f4567', '#2c304d', '#4a5074'],
      gravel: ['#3a4066', '#454b73', '#30355a', '#50577f'],
    },
    rim: { 1: [0.5, 0.6, 0.95], 2: [0.5, 0.62, 0.92], 3: [0.16, 0.18, 0.34], 4: [0.8, 0.86, 1], 10: [0.5, 0.58, 0.9], 11: [0.55, 0.62, 0.92] },
    crit: { eater: 1, crawler: 2 },
  },
  living: {
    name: 'The Heart', say: 'That is not rock. Rock does not flinch.',
    amb: [0.13, 0.04, 0.046], wall: [0.85, 0.36, 0.38], throb: 1, water: [0.4, 0.06, 0.09], waterTop: [1, 0.45, 0.4],
    pal: {
      dirt: ['#5a3038', '#66383f', '#4d2930', '#734048', '#5f343b'],  // scab
      rock: ['#4d4048', '#594a52', '#42363e', '#63535b'],             // gristle
      bed: ['#211318', '#28181d', '#1a0f13'],
      sand: ['#a07a70', '#b0897e', '#8d6a61', '#bf978b'],
      ore: ['#50414a', '#5a4a53', '#463840'],
      soil: ['#6a3840', '#774048', '#5a2f36', '#834851'],
      gravel: ['#5e4d56', '#6a5861', '#52424a', '#75626b'],
    },
    rim: { 1: [0.85, 0.42, 0.42], 2: [0.72, 0.55, 0.58], 3: [0.3, 0.14, 0.17], 4: [0.9, 0.7, 0.62], 10: [0.85, 0.45, 0.45], 11: [0.75, 0.58, 0.6] },
    crit: { eater: 1, crawler: 1, anti: 3 },
  },
};
export const biome = key => BIOMES[key] || BIOMES.crust;
export const layerName = (seed, layer, layers) => biome(biomeOf(seed, layer, layers)).name;
