// ---------- relics: what earlier crews sealed away, one strange power each ----------
// Every layer but the heart's hides one vault: a small room shut in the rock beside a cave, its wall a window of crystal
// that glows through (`vault` in world.js). Inside, on a plinth of bone, lies a relic. Whoever takes it gives its power to the
// character they play, for the rest of the descent; a character holds one relic, and taking another leaves the old one
// where the new one lay. Which relic a layer holds comes from the planet's seed, no two the same in a descent.
// A relic is numbers and nothing else, the same numbers skills and tool ranks change (statsOf in skills.js), so the host
// and the miner always agree. Two of them need a line of their own: `jumps` (miner.js) and `spare` (hurt, game.js).
export const RELICS = {
  heel: { name: 'Spring Heel', does: 'Jump again in mid-air', a: { jumps: 1 }, col: ['#ffd23f', '#8a5a14'] },
  eye: { name: 'Glass Eye', does: 'Feel what is alive through the rock around you', a: { sense: 160 }, col: ['#9ff4ff', '#2a6a80'] },
  lung: { name: 'Lung Stone', does: 'Your suit\'s tank lasts twice as long', m: { air: 2 }, col: ['#c8f0ff', '#46708a'] },
  feather: { name: 'Feather Bone', does: 'No fall ever hurts you', m: { fall: 0 }, col: ['#f2ead8', '#8a7a60'] },
  hush: { name: 'Hush Stone', does: 'Everything you do makes half the noise', m: { quiet: 0.5 }, col: ['#b9a8ff', '#3e3270'] },
  wind: { name: 'Second Wind', does: 'Once a layer, a blow that would kill you leaves you standing', a: { spare: 1 }, col: ['#9dff5a', '#2e6a1c'] },
  ember: { name: 'Ember Heart', does: 'Your burner cuts a third faster', m: { dig: 1.33 }, col: ['#ff7a3a', '#7a2210'] },
  pouch: { name: 'Deep Pouch', does: 'Carry six more chunks', a: { pack: 6 }, col: ['#e0a040', '#5a3814'] },
};
export const RELIC_IDS = Object.keys(RELICS);
export const SPARE_SUIT = 0.35; // what Second Wind leaves of the suit

// which relic a layer's vault holds: the planet's seed shuffles the eight, layer n takes the nth
export function relicOf(seed, layer) {
  const ids = RELIC_IDS.slice(); let s = (seed ^ 0x2c1b3c6d) >>> 0;
  for (let i = ids.length - 1; i > 0; i--) { s = (Math.imul(s, 1664525) + 1013904223) >>> 0; const j = s % (i + 1); [ids[i], ids[j]] = [ids[j], ids[i]]; }
  return ids[layer % ids.length];
}
// who holds what: one of the seven's id to a relic's id. Read back from a save or a message, so checked
export function cleanRelics(v) {
  const o = {}; if (!v || typeof v !== 'object') return o; const seen = new Set();
  for (const c of ['dutch', 'mo', 'pip', 'juno', 'doc', 'boom', 'ada']) { const r = v[c]; if (typeof r === 'string' && Object.hasOwn(RELICS, r) && !seen.has(r)) { o[c] = r; seen.add(r); } }
  return o;
}
// a relic's numbers on a character's own (statsOf calls this last)
export function applyRelic(st, id) {
  const R = RELICS[id]; if (!R) return st;
  for (const k in R.m || {}) if (k in st) st[k] *= R.m[k];
  for (const k in R.a || {}) if (k in st) st[k] += R.a[k];
  return st;
}
