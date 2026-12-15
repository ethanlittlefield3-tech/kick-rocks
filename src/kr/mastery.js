// ---------- tool mastery: a tool that gets used gets better, for the rest of the descent ----------
// Like skills, mastery belongs to a character and not to a player. The host counts every use that did something
// (G.run.ms: for each of the seven, a tool's id to how many), and everyone works the rank out from the count. A rank
// is numbers and nothing else, the same numbers skills change (see statsOf in skills.js), so the host and the owner
// always agree. The counts ride in the start message and the save, where cleanMastery checks them.

const CHARS = ['dutch', 'mo', 'pip', 'juno', 'doc', 'boom', 'ada'];
// at: how many uses each rank takes. m multiplies and a adds to that character's own numbers.
export const MASTER = {
  pick: { use: 'of burning', at: [1000, 4000, 12000], mods: [
    { name: 'Hot lens', does: 'Burns rock 15% faster', m: { dig: 1.15 } },
    { name: 'Sparks', does: 'The beam does double harm to anything alive', m: { d_pick: 2 } },
    { name: 'White heat', does: 'Burns rock a fifth faster again', m: { dig: 1.2 } }] },
  jack: { use: 'hits', at: [400, 1800, 4800], mods: [
    { name: 'Knockback', does: 'What it hits is thrown twice as hard', m: { k_jack: 2 } },
    { name: 'Cold bit', does: 'Runs a quarter cooler', m: { heat: 0.75 } },
    { name: 'Rattler', does: 'Bites a quarter deeper, and stuns for half as long again', m: { jack: 1.25, s_jack: 1.5 } }] },
  charge: { use: 'thrown', at: [4, 12, 27], mods: [
    { name: 'Good arm', does: 'Thrown a quarter further', m: { toss: 1.25 } },
    { name: 'Fourth stick', does: 'One more charge on the belt', a: { charges: 1 } },
    { name: 'Packed tight', does: 'A blast 15% wider', m: { boom: 1.15 } }] },
  lance: { use: 'thrusts', at: [30, 110, 280], mods: [
    { name: 'Long bit', does: 'Bores a fifth deeper', m: { lance: 1.2 } },
    { name: 'Barbed', does: 'Double harm to whatever it runs through', m: { d_lance: 2 } },
    { name: 'Quick hands', does: 'Thrusts a quarter faster', m: { lanceRate: 0.75 } }] },
  cutter: { use: 'of cutting', at: [150, 600, 1500], mods: [
    { name: 'Fat cell', does: 'The battery lasts a third longer', m: { batt: 0.75 } },
    { name: 'Hot arc', does: 'The beam does double harm to anything alive', m: { d_cut: 2 } },
    { name: 'Wide arc', does: 'Cuts a wider hole', m: { cutR: 1.3 } }] },
  grapple: { use: 'catches', at: [12, 40, 100], mods: [
    { name: 'Long line', does: 'A fifth more rope', m: { hook: 1.2 } },
    { name: 'Fast reel', does: 'Reels in 40% faster', m: { reel: 1.4 } },
    { name: 'Iron grip', does: 'Whatever it catches comes 40% harder, and a creature stays dazed longer', m: { yank: 1.4 } }] },
  foam: { use: 'gobs', at: [60, 200, 480], mods: [
    { name: 'Big tank', does: 'Ten more gobs in the tank', a: { foam: 10 } },
    { name: 'Tar', does: 'Creatures stay stuck for 60% longer', m: { foamHold: 1.6 } },
    { name: 'Stairs', does: 'Every gob sets as a flat step', a: { foamStep: 1 } }] },
  launcher: { use: 'shots', at: [12, 40, 100], mods: [
    { name: 'Rifled', does: 'Chunks fly a fifth faster', m: { shot: 1.2 } },
    { name: 'Heavy load', does: 'Every chunk hits one harder', a: { shotDmg: 1 } },
    { name: 'Recycler', does: 'Every fourth shot costs nothing', a: { shotFree: 4 } }] },
  // the gadgets (unlocks.js)
  flare: { use: 'flares', at: [5, 16, 40], mods: [
    { name: 'Long burn', does: 'Flares burn half as long again', m: { flareT: 1.5 } },
    { name: 'Sixth flare', does: 'One more flare in the gun', a: { flares: 1 } },
    { name: 'Hot load', does: 'A flare that hits something alive burns it twice as hard', m: { d_flare: 2 } }] },
  pod: { use: 'pods', at: [4, 12, 30], mods: [
    { name: 'Fat pods', does: 'Clouds a quarter wider', m: { podR: 1.25 } },
    { name: 'Fourth pod', does: 'One more pod in the sling', a: { pods: 1 } },
    { name: 'Rank spores', does: 'Creatures in your clouds reel half as long again', m: { s_pod: 1.5 } }] },
  fork: { use: 'notes', at: [20, 70, 180], mods: [
    { name: 'Long tines', does: 'The note carries a quarter further', m: { forkR: 1.25 } },
    { name: 'Quick hands', does: 'Rings again a third sooner', m: { forkRate: 0.67 } },
    { name: 'Shatter', does: 'Double harm to anything alive', m: { d_ring: 2 } }] },
  prod: { use: 'shocks', at: [15, 50, 130], mods: [
    { name: 'Fat cell', does: 'A shock takes a third less battery', m: { prodBatt: 0.67 } },
    { name: 'Long arc', does: 'The shock runs through half as much water again', m: { prodR: 1.5 } },
    { name: 'Hot spark', does: 'Double harm to anything alive', m: { d_shock: 2 } }] },
  cryo: { use: 'of spraying', at: [60, 220, 520], mods: [
    { name: 'Big tank', does: 'Ten more in the tank', a: { cryo: 10 } },
    { name: 'Deep freeze', does: 'Creatures stay frozen 60% longer', m: { s_cryo: 1.6 } },
    { name: 'Wide nozzle', does: 'Freezes a wider patch', m: { cryoR: 1.3 } }] },
  kit: { use: 'turrets', at: [3, 9, 22], mods: [
    { name: 'Long battery', does: 'A turret lasts half as long again', m: { kitT: 1.5 } },
    { name: 'Third kit', does: 'One more turret kit', a: { kits: 1 } },
    { name: 'Hair trigger', does: 'Turrets fire a third faster', m: { kitRate: 0.67 } }] },
};
export const RANK = ['', 'I', 'II', 'III'];
// the word a tool message uses for a tool, to the tool's id
export const TOOL_OF = { jack: 'jack', lance: 'lance', cut: 'cutter', charge: 'charge', foam: 'foam', shot: 'launcher', hook: 'grapple', flare: 'flare', pod: 'pod', fork: 'fork', prod: 'prod', cryo: 'cryo', kit: 'kit' };

export const rankOf = (k, n) => { const T = MASTER[k]; let r = 0; if (T) for (const a of T.at) if (n >= a) r++; return r; };
// how far along to the next rank, 0 to 1 (1 at the top)
export const toNext = (k, n) => { const T = MASTER[k], r = rankOf(k, n); if (!T || r >= 3) return 1; const a = r ? T.at[r - 1] : 0; return (n - a) / (T.at[r] - a); };
export const freshMastery = () => { const o = {}; for (const c of CHARS) o[c] = {}; return o; };
// a save file, or a message, is checked: only the seven, only real tools, whole numbers no higher than the top rank takes
export function cleanMastery(x) {
  const o = freshMastery(); if (!x || typeof x !== 'object') return o;
  for (const c of CHARS) { const v = x[c]; if (!v || typeof v !== 'object') continue; for (const k in MASTER) { const n = Math.round(+v[k]); if (n > 0) o[c][k] = Math.min(MASTER[k].at[2], n); } }
  return o;
}
// what one character's ranks do to their numbers (st: as statsOf makes them)
export function applyMastery(st, mine) {
  if (!mine) return st;
  for (const k in MASTER) { const r = rankOf(k, mine[k] || 0); for (let i = 0; i < r; i++) { const s = MASTER[k].mods[i]; for (const q in s.m || {}) st[q] *= s.m[q]; for (const q in s.a || {}) st[q] += s.a[q]; } }
  return st;
}
