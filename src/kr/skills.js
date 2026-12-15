// ---------- skills: three branches of four for each of the seven, bought with points, gone when the descent is ----------
// A skill belongs to a character, not to whoever is playing them: trade places and you get theirs. A branch is bought
// in order, one point a skill. Points: one to start with, two at every camp night, one for a moment of one's own.
// What a skill does is numbers: `m` multiplies a stat, `a` adds to one (or sets a flag), `tm` and `ta` do the same for
// the whole crew's numbers (the Rig's, the planet's) for as long as somebody plays that character. `act` is the one
// special move each character has, on the skill button.
// The host keeps it all (`G.run.sk`: { dutch: { p: points left, got: [ids] }, ... }) and sends it whole on every change.
import { applyRelic } from './relics.js';
import { applyMastery } from './mastery.js';

const S = (id, name, does, fx = {}) => ({ id, name, does, ...fx });
export const TREES = {
  dutch: [
    { name: 'Command', skills: [
      S('d-c1', 'Loud voice', 'Your hand counts twice in every crew vote.', { a: { vote: 1 } }),
      S('d-c2', 'Marked', 'What you hit takes a third more from everyone for 8 seconds.', { a: { mark: 1 } }),
      S('d-c3', 'Rally shout', 'SKILL: the crew near you runs and digs a quarter faster for 12 seconds.', { act: 'rally' }),
      S('d-c4', 'Second wind', 'Your rally also patches suits and fills tanks.', { a: { rally2: 1 } }),
    ] },
    { name: 'Haul', skills: [
      S('d-h1', 'Deep pockets', 'Your pack holds three more chunks.', { a: { pack: 3 } }),
      S('d-h2', 'Long arm', 'What you kick or launch flies a third further.', { m: { kick: 1.3, shot: 1.3 } }),
      S('d-h3', 'Pack mule', 'Three more chunks again.', { a: { pack: 3 } }),
      S('d-h4', 'Heavy chute', 'Every fourth chunk of ore you tip down the chute counts twice.', { a: { chute: 1 } }),
    ] },
    { name: 'Grit', skills: [
      S('d-g1', 'Thick hide', 'Your suit takes 15% less from everything.', { m: { armor: 0.85 } }),
      S('d-g2', 'Come at me', 'Creatures go for you first.', { m: { threat: 3 } }),
      S('d-g3', 'Thicker hide', 'Another 15% off.', { m: { armor: 0.85 } }),
      S('d-g4', 'Walk it off', 'Your suit mends itself, slowly, wherever you are.', { a: { regen: 0.012 } }),
    ] },
  ],
  mo: [
    { name: 'Bore', skills: [
      S('m-b1', 'Hot lens', 'Your burner burns a quarter hotter.', { m: { dig: 1.25 } }),
      S('m-b2', 'Cool hands', 'The jackhammer runs 30% cooler.', { m: { heat: 0.7 } }),
      S('m-b3', 'Long lance', 'The drill lance bores 40% deeper.', { m: { lance: 1.4 } }),
      S('m-b4', 'Overdrive', 'The jackhammer bites 40% harder, the burner burns a fifth hotter again.', { m: { jack: 1.4, dig: 1.2 } }),
    ] },
    { name: 'Rig', skills: [
      S('m-r1', 'Knows her moods', 'A jammed motor clears with one kick, whoever kicks it.', { ta: { unjam: 1 } }),
      S('m-r2', 'Feathered throttle', 'The drill makes 15% less heat.', { tm: { rigHeat: 0.85 } }),
      S('m-r3', 'Bit whisperer', 'The drill grinds 15% faster.', { tm: { rigWork: 1.15 } }),
      S('m-r4', 'Steady hand', 'At FULL the breaker trips half as often, and hard rock jams the motor half as often.', { tm: { rigTrip: 0.5, rigJam: 0.5 } }),
    ] },
    { name: 'Breaker', skills: [
      S('m-k1', 'Rattle', 'What your tools stun stays stunned half as long again.', { m: { stun: 1.5 } }),
      S('m-k2', 'Knockback', 'Your hits throw creatures nearly twice as far.', { m: { knock: 1.8 } }),
      S('m-k3', 'Quake-stomp', 'SKILL: stamp the ground. Everything alive nearby is stunned for 3 seconds.', { act: 'stomp' }),
      S('m-k4', 'Aftershock', 'The stomp reaches half as far again and cracks glass shells.', { a: { stomp2: 1 } }),
    ] },
  ],
  pip: [
    { name: 'Build', skills: [
      S('p-u1', 'Scrounger', 'Ladders and braces cost you nothing.', { a: { cost: 1 } }),
      S('p-u2', 'Fat tank', 'Your foam gun holds 20 more shots.', { a: { foam: 20 } }),
      S('p-u3', 'Scrap artist', 'Lamps cost you nothing either, and an air pod one ore less.', { a: { cost: 1 } }),
      S('p-u4', 'Foam for days', 'Another 30 shots of foam.', { a: { foam: 30 } }),
    ] },
    { name: 'Fix', skills: [
      S('p-f1', 'Quick patch', 'A breach you patch or weld mends twice as much hull.', { m: { patch: 2 } }),
      S('p-f2', 'Spare cells', 'Your plasma cutter\'s battery lasts 40% longer.', { m: { batt: 0.7 } }),
      S('p-f3', 'Fast hands', 'You patch and weld in half the time.', { m: { hold: 0.5 } }),
      S('p-f4', 'Repair drone', 'The hull mends itself, slowly, for as long as you are in the crew.', { ta: { hullFix: 0.0012 } }),
    ] },
    { name: 'Rewire', skills: [
      S('p-w1', 'Bypass', 'The air plant keeps running with the breaker tripped.', { ta: { airBrk: 1 } }),
      S('p-w2', 'Tuned loop', 'Coolant lasts a quarter longer.', { tm: { rigCool: 0.75 } }),
      S('p-w3', 'Overclock', 'SKILL, aboard: for 20 seconds the drill grinds half as fast again and makes half the heat.', { act: 'overclock' }),
      S('p-w4', 'Lean burn', 'The reactor burns a fifth less ore.', { tm: { rigBurn: 0.8 } }),
    ] },
  ],
  juno: [
    { name: 'Move', skills: [
      S('j-m1', 'Light feet', 'You run 12% faster.', { m: { speed: 1.12 } }),
      S('j-m2', 'Spring heels', 'You jump 15% higher.', { m: { jump: 1.15 } }),
      S('j-m3', 'Long line', 'Your grapple reaches 40% further.', { m: { hook: 1.4 } }),
      S('j-m4', 'Cat\'s landing', 'A fall hurts half as much, and you run faster still.', { m: { fall: 0.5, speed: 1.08 } }),
    ] },
    { name: 'Sight', skills: [
      S('j-s1', 'Bright lamp', 'Your lamp throws its light a third further.', { m: { lamp: 1.33 } }),
      S('j-s2', 'Wrist sonar', 'SKILL: a ping shows the crew everything alive through the rock, for 8 seconds.', { act: 'sonar' }),
      S('j-s3', 'Clear visor', 'Spore clouds only half blind you, and cost you half the air.', { m: { murk: 0.5 } }),
      S('j-s4', 'Deep ping', 'The sonar reaches half as far again, shows what earlier crews left, and is ready twice as soon.', { a: { sonar2: 1 } }),
    ] },
    { name: 'Trail', skills: [
      S('j-t1', 'Quiet boots', 'Everything you do is heard from 40% less far.', { m: { quiet: 0.6 } }),
      S('j-t2', 'Long hose', 'Your air line is a third longer.', { a: { hose: 140 } }),
      S('j-t3', 'Big lungs', 'Your suit tank lasts 30% longer.', { m: { air: 1.3 } }),
      S('j-t4', 'Ghost step', 'Creatures go for anyone else first.', { m: { threat: 0.35 } }),
    ] },
  ],
  doc: [
    { name: 'Patch', skills: [
      S('o-p1', 'Field patch', 'SKILL: mend the suit of everyone near you by a third.', { act: 'patch' }),
      S('o-p2', 'Steady hands', 'The field patch mends half a suit, and fills tanks.', { a: { patch2: 1 } }),
      S('o-p3', 'Triage', 'The field patch is ready in half the time.', { a: { patch3: 1 } }),
      S('o-p4', 'Not today', 'Once a layer, a crewmate near you who would have died is left standing on a fifth of a suit.', { a: { save: 1 } }),
    ] },
    { name: 'Air', skills: [
      S('o-a1', 'Big lungs', 'Your suit tank lasts 30% longer.', { m: { air: 1.3 } }),
      S('o-a2', 'Long hose', 'Your air line is a third longer.', { a: { hose: 140 } }),
      S('o-a3', 'Deep breath', 'Under water your air goes half as fast.', { m: { under: 0.5 } }),
      S('o-a4', 'Rebreather', 'Another 30% on the tank.', { m: { air: 1.3 } }),
    ] },
    { name: 'Ghostline', skills: [
      S('o-g1', 'Quick return', 'Dead, you come back to life aboard in half the time.', { m: { back: 0.5 } }),
      S('o-g2', 'Come back, all of you', 'The whole crew comes back a third sooner.', { tm: { backAll: 0.67 } }),
      S('o-g3', 'Thick hide', 'Your suit takes 15% less from everything.', { m: { armor: 0.85 } }),
      S('o-g4', 'Unfinished business', 'Once a layer you come back where you fell, not on the bridge.', { a: { rise: 1 } }),
    ] },
  ],
  boom: [
    { name: 'Charges', skills: [
      S('b-c1', 'Bandolier', 'Two more charges on your belt.', { a: { charges: 2 } }),
      S('b-c2', 'Good arm', 'You throw a charge a third further.', { m: { toss: 1.33 } }),
      S('b-c3', 'Bigger bandolier', 'Two more again.', { a: { charges: 2 } }),
      S('b-c4', 'The big one', 'SKILL: a satchel with nearly twice the blast, off the books.', { act: 'bigone' }),
    ] },
    { name: 'Fire', skills: [
      S('b-f1', 'Blast suit', 'A blast hurts you half as much.', { m: { blast: 0.5 } }),
      S('b-f2', 'Quiet fuse', 'Your blasts and kills sour the planet half as much.', { m: { sour: 0.5 } }),
      S('b-f3', 'Thick hide', 'Your suit takes 15% less from everything.', { m: { armor: 0.85 } }),
      S('b-f4', 'Shaped charge', 'Your blasts hit what is alive twice as hard.', { m: { boomDmg: 2 } }),
    ] },
    { name: 'Demolition', skills: [
      S('b-d1', 'Bigger bang', 'Your blasts are a fifth wider.', { m: { boom: 1.2 } }),
      S('b-d2', 'Bedrock breaker', 'A fifth wider again.', { m: { boom: 1.2 } }),
      S('b-d3', 'Shockwave', 'Your blasts stun what they do not kill for twice as long.', { m: { boomStun: 2 } }),
      S('b-d4', 'Demolition man', 'A quarter wider still, and one more charge.', { m: { boom: 1.25 }, a: { charges: 1 } }),
    ] },
  ],
  ada: [
    { name: 'Listen', skills: [
      S('a-l1', 'Rock ears', 'You see what is alive within a stone\'s throw, through rock and dark.', { a: { sense: 230 } }),
      S('a-l2', 'Weak points', 'Your burner burns a fifth hotter, your lance bores a fifth deeper.', { m: { dig: 1.2, lance: 1.2 } }),
      S('a-l3', 'Far ears', 'You hear twice as far through the rock.', { m: { senseR: 2 } }),
      S('a-l4', 'Hush', 'SKILL: everything alive near you forgets what it was doing and settles.', { act: 'hush' }),
    ] },
    { name: 'Stone', skills: [
      S('a-s1', 'Stone skin', 'Your suit takes 15% less from everything.', { m: { armor: 0.85 } }),
      S('a-s2', 'Sure feet', 'A fall hurts 40% less, and rubble pins you half as hard.', { m: { fall: 0.6, pin: 0.5 } }),
      S('a-s3', 'Calm', 'Creatures go for anyone else first.', { m: { threat: 0.35 } }),
      S('a-s4', 'Stone heart', 'Another 15% off, and your suit mends itself slowly.', { m: { armor: 0.85 }, a: { regen: 0.008 } }),
    ] },
    { name: 'Heart', skills: [
      S('a-h1', 'Soft touch', 'What you kill and blast sours the planet half as much.', { m: { sour: 0.5 } }),
      S('a-h2', 'It likes you', 'Quiet mends the planet\'s mood half as fast again.', { tm: { moodUp: 1.5 } }),
      S('a-h3', 'Read it', 'The hub shows you the mood as a number, and how soon the rock closes.', { a: { read: 1 } }),
      S('a-h4', 'Sway', 'The planet sends a fifth fewer creatures.', { tm: { raid: 0.8 } }),
    ] },
  ],
};
// the special moves: what they are called, and how many seconds before the next
export const ACTS = {
  rally: { name: 'Rally shout', cd: 60, r: 320, s: 12 },
  stomp: { name: 'Quake-stomp', cd: 25, r: 130, s: 3 },
  overclock: { name: 'Overclock', cd: 90, s: 20 },
  sonar: { name: 'Wrist sonar', cd: 24, r: 520, s: 8 },
  patch: { name: 'Field patch', cd: 40, r: 110 },
  bigone: { name: 'The big one', cd: 50 },
  hush: { name: 'Hush', cd: 60, r: 280, s: 8 },
};
export const START_P = 1, CAMP_P = 2, MOMENT_P = 1;

const BY_ID = {}; for (const c in TREES) TREES[c].forEach((b, bi) => b.skills.forEach((s, ti) => { BY_ID[s.id] = { ...s, c, b: bi, t: ti }; }));
export const skillById = id => BY_ID[id] || null;
export const freshSkills = () => { const o = {}; for (const c in TREES) o[c] = { p: START_P, got: [] }; return o; };
// a save file, or a message, is checked: only that character's skills, each branch in order, none twice
export function cleanSkills(x) {
  const o = freshSkills(); if (!x || typeof x !== 'object') return o;
  for (const c in TREES) {
    const v = x[c]; if (!v || typeof v !== 'object') continue;
    const p = Math.round(+v.p); o[c].p = p >= 0 && p <= 40 ? p : START_P;
    if (Array.isArray(v.got)) for (const id of v.got.slice(0, 24)) { const s = BY_ID[id]; if (s && s.c === c && !o[c].got.includes(id) && (s.t === 0 || o[c].got.includes(TREES[c][s.b].skills[s.t - 1].id))) o[c].got.push(id); }
  }
  return o;
}
// may this character buy this skill now? '' if so, else why not
export function cantBuy(sk, c, id) {
  const s = BY_ID[id], v = sk && sk[c]; if (!s || !v || s.c !== c) return 'Not yours';
  if (v.got.includes(id)) return 'Got it';
  if (s.t > 0 && !v.got.includes(TREES[c][s.b].skills[s.t - 1].id)) return 'Take the one before it first';
  if (v.p < 1) return 'No points to spend';
  return '';
}
export const givePoints = (sk, n, only) => { const o = {}; for (const c in TREES) o[c] = { p: Math.min(40, sk[c].p + (!only || only === c ? n : 0)), got: sk[c].got }; return o; };

// one character's numbers. Multipliers start at 1 and adders at 0, so `st.dig` is always safe to multiply by.
const MULS = ['dig', 'jack', 'lance', 'heat', 'batt', 'speed', 'jump', 'fall', 'pin', 'air', 'under', 'murk', 'armor', 'blast', 'kick', 'shot', 'toss', 'stun', 'knock', 'boom', 'boomDmg', 'boomStun', 'lamp', 'quiet', 'back', 'threat', 'hook', 'patch', 'hold', 'sour', 'senseR',
  'd_pick', 'k_jack', 's_jack', 'd_lance', 'd_cut', 'lanceRate', 'cutR', 'reel', 'yank', 'foamHold',
  'flareT', 'd_flare', 'podR', 's_pod', 'forkR', 'forkRate', 'd_ring', 'prodBatt', 'prodR', 'd_shock', 's_cryo', 'cryoR', 'kitT', 'kitRate']; // (the second row: what tool mastery changes, see mastery.js. d_, k_ and s_ are the harm, the throw and the stun of that kind of hit)
const ADDS = ['jumps', 'spare', 'vote', 'mark', 'rally2', 'pack', 'chute', 'regen', 'stomp2', 'cost', 'foam', 'charges', 'hose', 'sonar2', 'patch2', 'patch3', 'save', 'rise', 'sense', 'read', 'shotDmg', 'shotFree', 'foamStep', 'flares', 'pods', 'cryo', 'kits'];
const TMULS = ['rigHeat', 'rigWork', 'rigTrip', 'rigJam', 'rigCool', 'rigBurn', 'backAll', 'moodUp', 'raid'], TADDS = ['unjam', 'hullFix', 'airBrk'];
export const NONE = Object.freeze(statsOf(null, null));
// (ms: the crew's tool mastery, which changes the same numbers)
export function statsOf(c, sk, ms, rl) {
  const st = { act: '' }; for (const k of MULS) st[k] = 1; for (const k of ADDS) st[k] = 0;
  const v = c && sk && sk[c];
  if (v) for (const id of v.got) { const s = BY_ID[id]; if (!s || s.c !== c) continue; for (const k in s.m || {}) st[k] *= s.m[k]; for (const k in s.a || {}) st[k] += s.a[k]; if (s.act) st.act = s.act; }
  return applyRelic(applyMastery(st, c && ms && ms[c]), c && rl && rl[c]);
}
// the crew's numbers: what the characters somebody is playing bring to everyone
export function teamOf(chars, sk) {
  const tm = {}; for (const k of TMULS) tm[k] = 1; for (const k of TADDS) tm[k] = 0;
  for (const c of chars || []) { const v = sk && sk[c]; if (!v) continue; for (const id of v.got) { const s = BY_ID[id]; if (!s || s.c !== c) continue; for (const k in s.tm || {}) tm[k] *= s.tm[k]; for (const k in s.ta || {}) tm[k] += s.ta[k]; } }
  return tm;
}
