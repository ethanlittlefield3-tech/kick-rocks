// ---------- the planet a descent is on: a name, and two or three traits that change how it plays ----------
// Both come from the planet's seed, so every machine works them out the same and nothing goes over the network (a test can
// hand the traits over in the start message instead: `tr`). Three traits change how the rock is made (world.js reads
// w.traits: hollow, drowned, old); three change how it behaves (game.js: feverish, restless, hungry).
import { NASTY } from './deeper.js';
const h = (a, b) => { let x = (Math.imul(a | 0, 374761393) ^ Math.imul(b | 0, 668265263)) >>> 0; x = Math.imul(x ^ (x >>> 13), 1274126177) >>> 0; return ((x ^ (x >>> 16)) >>> 0) / 4294967296; };

export const TRAITS = {
  hollow: { name: 'Hollow', does: 'Huge caverns: more room to fall in, and more room for things to live in' },
  drowned: { name: 'Drowned', does: 'The caves are flooded: more water, deeper pools' },
  old: { name: 'Old', does: 'Older than it looks: one more recording on each middle layer' },
  feverish: { name: 'Feverish', does: 'Everything runs hot: the Rig and the tools heat up faster' },
  restless: { name: 'Restless', does: 'Quakes every few minutes shake rock loose from the roofs' },
  hungry: { name: 'Hungry', does: 'Its creatures eat loose ore, and there are more of them' },
};
export const TRAIT_IDS = Object.keys(TRAITS); // (the ones any planet may roll)
Object.assign(TRAITS, NASTY); // (and the nastier ones only a Deeper descent brings: deeper.js)
// numbers the traits change by
export const TR = {
  hollow: 0.05,           // how much lower the cave line is (more of the noise is air)
  pools: 2.6, deep: 2,    // drowned: this many times the pools, this many times as deep
  rigHeat: 1.3, heat: 1.25, // feverish: the Rig's heat, a tool's heat
  quake: [150, 210], quake0: 90, warn: 2.2, // restless: seconds between quakes (first one sooner), and the rumble before
  raid: 1.3, eat: 10,     // hungry: creatures come this much more often, and eat ore lying this close (px)
};

// two traits, or three on one planet in three
export function traitsOf(seed) {
  const ids = TRAIT_IDS.slice();
  for (let i = ids.length - 1; i > 0; i--) { const j = Math.floor(h(seed, 1300 + i) * (i + 1)); [ids[i], ids[j]] = [ids[j], ids[i]]; }
  return ids.slice(0, h(seed, 1299) < 0.34 ? 3 : 2).sort((a, b) => TRAIT_IDS.indexOf(a) - TRAIT_IDS.indexOf(b));
}
export const cleanTraits = a => Array.isArray(a) ? [...new Set(a.filter(t => typeof t === 'string' && TRAITS[t]))] : [];

// the survey's number for it, and what the crews that came before called it
const NICK = ['Old Grudge', 'Saint Thump', 'the Anvil', 'Big Mother', 'Dead Rock', 'the Molar', 'Lady Gravel', 'the Hum', 'Bad Penny', 'Long Drop', 'the Sulk', 'Mother Lode', 'the Knock', 'Grandad', 'Sore Tooth', 'the Lump'];
const SURVEY = 'BDGKMPRTVZ';
export function planetName(seed) {
  const n = NICK[Math.floor(h(seed, 1290) * NICK.length)], a = SURVEY[Math.floor(h(seed, 1291) * SURVEY.length)], b = SURVEY[Math.floor(h(seed, 1292) * SURVEY.length)];
  return { nick: n, code: `${a}${b}-${100 + Math.floor(h(seed, 1293) * 900)}` };
}
export const planetLine = (seed, traits) => { const p = planetName(seed); return `${p.code}, "${p.nick}"${traits.length ? ': ' + traits.map(t => TRAITS[t].name).join(', ') : ''}`; };
