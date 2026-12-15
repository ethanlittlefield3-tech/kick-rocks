// ---------- KICK ROCKS: Deeper descents ----------
// Once a browser has seen a crew through to an ending, its host may start a harder descent: Deeper I, II or III (each
// one opened by finishing the one before). A Deeper descent is the same planet, made nastier: every level adds one
// of the planet's nastier traits (picked from the seed, shown with the others) and makes the creatures tougher and
// more frequent. The level is G.run.deep: it rides in every start message (dp) and the save, and the Wall remembers it.
const h = (a, b) => { let x = (Math.imul(a | 0, 374761393) ^ Math.imul(b | 0, 668265263)) >>> 0; x = Math.imul(x ^ (x >>> 13), 1274126177) >>> 0; return ((x ^ (x >>> 16)) >>> 0) / 4294967296; };

export const MOST = 3;
export const DEEP_NAME = ['', 'Deeper I', 'Deeper II', 'Deeper III'];
// the nastier traits: they come only with Deeper (planet.js shows them with the others)
export const NASTY = {
  starving: { name: 'Starving', does: 'Thin air: every suit\'s tank holds a quarter less' },
  spiteful: { name: 'Spiteful', does: 'The rock heals twice as fast behind you' },
  savage: { name: 'Savage', does: 'Its creatures take half as much again to kill' },
  wrathful: { name: 'Wrathful', does: 'It starts the descent already angry' },
  dark: { name: 'Dark', does: 'Lamps reach a third less far' },
  swarming: { name: 'Swarming', does: 'Its creatures come half as often again' },
};
export const NASTY_IDS = Object.keys(NASTY);
// numbers: per Deeper level, creatures' health and how often they come; the traits' own
export const DEEP = { hp: [1, 1.15, 1.3, 1.5], raid: [1, 1.15, 1.3, 1.5], air: 0.75, heal: 2, savage: 1.5, wrath: -0.35, lamp: 0.67, swarm: 1.5 };

export const cleanDeep = d => Number.isInteger(d) ? Math.max(0, Math.min(MOST, d)) : 0;
// which nasty traits a planet has at a Deeper level (one a level, never twice, the same on every machine)
export function nastyOf(seed, deep) {
  const ids = NASTY_IDS.slice();
  for (let i = ids.length - 1; i > 0; i--) { const j = Math.floor(h(seed, 2300 + i) * (i + 1)); [ids[i], ids[j]] = [ids[j], ids[i]]; }
  return ids.slice(0, cleanDeep(deep));
}
// how deep this browser may go: one past the deepest descent it has seen through to an ending (its Wall of Crews)
export function deepOpen(wall) {
  let best = -1; for (const e of Array.isArray(wall) ? wall : []) if (e && e.won) best = Math.max(best, cleanDeep(e.deep));
  return Math.min(MOST, best + 1);
}
