// ---------- the story the crew digs up ----------
// Three things run it. The planet's MOOD: how it takes what the crew does to it, from wrath (-1) to mercy (+1).
// The TRUTH: the recordings earlier crews left, two to a layer, kept in the log book. And the crew's VOTES.
// The host keeps the mood and what has been found; both ride down with the Rig and are in the save.

// ---- what earlier crews left behind. 0 is the Lucky Strike's own flight recorder, in the wreck ----
export const LOGS = [
  { ship: 'LUCKY STRIKE', deep: 0, what: 'Flight recorder', when: 'today', lines: ['04:11:52  Orbit is stable. Survey says dead rock: no air, no life, nothing worth the fuel.', '04:12:03  Helm is not answering.', '04:12:07  Helm is NOT answering. We are going down.', '04:12:09  That is not a fault. Something has the stick.', '04:12:31  [end of recording]'] },
  { ship: 'MERIDIAN', deep: 0, what: 'Survey tug', when: '212 years ago', lines: ['Day 1. Down hard. Hull is scrap, crew is fine, pride is not.', 'Charts said dead rock. The helm went soft at 04:11 and would not come back.', 'Day 9. There is a thumping under the camp. Regular. Like somebody knocking from below.', 'Day 30. We are going to dig down and see who is knocking.'] },
  { ship: 'FAT CHANCE', deep: 0, what: 'Ore barge', when: '180 years ago', lines: ['Good news: the ore here is the best I ever cut.', 'Bad news: the hole I cut it from was gone by morning. Grown over. Like a scab.', 'Rock does not do that. I have been cutting rock for forty years and rock does not fucking do that.', 'We are staying anyway. The pay is in the ground.'] },
  { ship: 'PENAL DIGGER 9', deep: 0, what: 'Prison hull', when: '151 years ago', lines: ['Warden says dig. So we dig.', 'Warden went down the shaft on Tuesday to see why the picks kept breaking. Did not come up.', 'Nobody says dig now. We dig anyway. You hear that beat long enough, you want to find it.', 'Left my tally on the wall. 400 days. If you are reading this the wall grew over it.'] },
  { ship: 'QUIET MERCY', deep: 1, what: 'Chapel ship', when: '127 years ago', lines: ['The Reverend says the pulse is a god and the crash was a calling.', 'We gave it the stores. Then the ship\'s cat. It took neither.', 'It does not want prayers. It does not want feeding. It wants us lower.', 'The Reverend has started down with a lamp and no rope. He was smiling.'] },
  { ship: 'OLD BASTARD', deep: 1, what: 'Drill rig', when: '98 years ago', lines: ['Built a rig out of our own hull. Ugly as sin. Drills like a dream.', 'Made the bloom layer. The spores got Hendry. He walked back into them twice.', 'Rig tip: keep her cool, keep her fed, and when the drill starts to sing, do not sing back.', 'If you find this rig, she is yours. Be kinder to her than we were.'] },
  { ship: 'MAGPIE', deep: 0, what: 'Salvage yawl', when: '77 years ago', lines: ['Came for the wrecks. Counted nine hulls in the one crater before we lost the helm ourselves.', 'Nine. Different yards, different centuries, same hole.', 'Nobody crashes in the same place nine times by accident.', 'Something is pulling ships down. And I just rang its dinner bell.'] },
  { ship: 'ASKING PRICE', deep: 1, what: 'Science vessel', when: '60 years ago', lines: ['It is one animal. All of it. The crust is scab, the crystal is nerve, the red layer is meat.', 'We thought the crashes were how it feeds. Wrong. Nothing here has ever eaten a ship.', 'It lets the wrecks lie. It lets the crews dig. It closes the holes behind them.', 'It is not hunting. It is herding. Downwards.'] },
  { ship: 'LONG WEEKEND', deep: 1, what: 'Freighter', when: '41 years ago', lines: ['The glass layer sings. Took Okoro a week to place the tune.', 'It is distress calls. Ours. The Magpie\'s. Ships I never heard of. Every mayday this rock ever heard.', 'It learned them. It plays them back up the shaft at night.', 'Either that is bait, or it is the only words it has.'] },
  { ship: 'SECOND WIND', deep: 2, what: 'Mining co-op', when: '29 years ago', lines: ['Three of us left, and we are in the red layer. The walls are warm.', 'Here is the thing nobody upstairs believed: it got easier. The deeper, the easier.', 'The things that killed us in the bloom just watch us now.', 'It wants somebody to get there. It has been wearing crews down to the stubborn ones.'] },
  { ship: 'TELL MY WIFE', deep: 2, what: 'Courier sloop', when: '12 years ago', lines: ['Alone now. I can hear it clear at this depth. It is not a drum. It skips.', 'Every eleventh beat, it stumbles. I timed it for a day.', 'Hearts do that when they are failing.', 'It did not pull us down to kill us. It pulled us down because it cannot reach the thing itself.'] },
  { ship: 'UNMARKED', deep: 2, what: 'Scratched into the wall', when: 'no date', lines: ['WHOEVER GETS THIS FAR', 'IT IS NOT ANGRY. IT IS STUCK.', 'ELEVEN GOOD BEATS AND A BAD ONE SINCE BEFORE THE MERIDIAN', 'KICK IT HARD OR DO NOT KICK IT AT ALL'] },
];
export const LOG_N = LOGS.length;
export const logTitle = i => { const L = LOGS[i]; return L ? `${L.what} · ${L.ship}` : ''; };
const h = (a, b) => { let x = (Math.imul(a | 0, 374761393) ^ Math.imul(b | 0, 668265263)) >>> 0; x = Math.imul(x ^ (x >>> 13), 1274126177) >>> 0; return ((x ^ (x >>> 16)) >>> 0) / 4294967296; };
// which recordings a layer holds, two to a layer (the same on every machine). Each crew got as far as it got (deep: 0 near
// the top, 1 the middle layers, 2 the bottom), so the eleven are put in that order, the planet's seed shuffling each
// group: the layers take them from the top down and the last layer takes the deepest two. One descent can't find them all.
// An Old planet (planet.js) shares the ones left over among its middle layers, so one descent can find them all.
export function logIds(seed, layer, layers = 4, old = false) {
  const ids = []; for (let i = 1; i < LOG_N; i++) ids.push(i);
  for (let i = ids.length - 1; i > 0; i--) { const j = Math.floor(h(seed, 700 + i) * (i + 1)); [ids[i], ids[j]] = [ids[j], ids[i]]; }
  const S = [0, 1, 2].flatMap(d => ids.filter(i => LOGS[i].deep === d)), mid = S.length - 2;
  // which of S a layer holds: two each down to the last, which holds the deepest two; past five layers the rest share what is left,
  // one or two each, so no recording turns up twice in a descent
  const slot = l => l >= layers - 1 ? [mid, mid + 2] : layers <= 5 ? [(l * 2) % mid, (l * 2) % mid + 2] : [Math.round(l * mid / (layers - 1)), Math.round((l + 1) * mid / (layers - 1))];
  const [a, b] = slot(layer), out = S.slice(a, b);
  if (old && layer > 0 && layer < layers - 1) { const used = new Set(); for (let l = 0; l < layers; l++) { const [p, q] = slot(l); for (let k = p; k < q; k++) used.add(S[k]); } const left = S.filter(i => !used.has(i)), mids = layers - 2; left.forEach((i, n) => { if (n % mids === layer - 1) out.push(i); }); }
  return out;
}
// the log book of this browser: every recording anyone in its crews has found, on any descent
const BOOK = 'kr-book';
export function readBook() { try { const a = JSON.parse(localStorage.getItem(BOOK) || '[]'); return Array.isArray(a) ? [...new Set(a.filter(i => Number.isInteger(i) && i >= 0 && i < LOG_N))] : []; } catch (e) { return []; } }
export function addToBook(ids) { const b = new Set(readBook()); let n = 0; for (const i of ids) if (Number.isInteger(i) && i >= 0 && i < LOG_N && !b.has(i)) { b.add(i); n++; } if (n) try { localStorage.setItem(BOOK, JSON.stringify([...b].sort((x, y) => x - y))); } catch (e) { } return n; }

// ---- the planet's mood ----
export const MOOD = { blast: -0.05, kill: -0.03, pop: -0.01, full: -0.0006, quiet: 0.012 }; // full: a second of the drill at FULL. quiet: every 20 s with no blast and no kill
export const clampMood = m => Math.max(-1, Math.min(1, +m || 0));
export const moodWord = m => m <= -0.6 ? 'FURIOUS' : m <= -0.25 ? 'ANGRY' : m < 0.25 ? 'WATCHING' : m < 0.6 ? 'CALM' : 'CURIOUS';
export const moodStep = m => m <= -0.6 ? 0 : m <= -0.25 ? 1 : m < 0.25 ? 2 : m < 0.6 ? 3 : 4;
// what the mood does: how long between the things the director sends, and how long between heartbeats
export const raidEvery = m => m < 0 ? 1 + m * 0.4 : 1 + m * 0.6;   // wrath: up to 40% sooner. mercy: up to 60% later
export const beatEvery = m => 1.6 + (m < 0 ? m * 0.55 : m * 0.3);  // 1.05 s in a fury, 1.9 s at peace

// how soon a hole the crew dug starts to close (seconds), and how fast (grains a second). A planet in a fury shuts the
// tunnels behind the crew in under a minute; one that has grown curious leaves them open
export const healAfter = m => [40, 90, 200, 400, Infinity][moodStep(m)];
export const healRate = m => [36, 20, 10, 5, 0][moodStep(m)];

// ---- what the crew votes on at the camp table. Each choice changes the layer below a little, and the planet remembers ----
// rig: added to what the Rig carries down (and kept between 0 and 1). mood: what the planet makes of it. calm: seconds
// of the next layer before the director sends anything. meaner: the director comes that much sooner all layer.
export const VOTES = [
  { id: 'nest', title: 'The nest', text: 'Sonar shows a nest right under the drill.', opts: [
    { name: 'Burn it out', does: 'Nothing comes for the first 4 minutes below. The planet will not forget.', calm: 240, mood: -0.25 },
    { name: 'Drill round it', does: 'It costs fuel to go round. The planet notices.', rig: { fuel: -0.15 }, mood: 0.15 }] },
  { id: 'cache', title: 'The dead crew\'s locker', text: 'A sealed locker from an older rig, welded shut, grown half into the wall.', opts: [
    { name: 'Crack it', does: '12 ore for the hopper. Whatever else is in there comes too.', rig: { ore: 12 }, meaner: 0.2, mood: -0.1 },
    { name: 'Leave it shut', does: 'Some things are left alone. The planet notices.', mood: 0.12 }] },
  { id: 'plate', title: 'One job\'s worth of plate', text: 'There is spare plate for one repair before the drop.', opts: [
    { name: 'Patch the hull', does: 'The hull gets a quarter of itself back.', rig: { hull: 0.25 } },
    { name: 'Reline the coolant', does: 'The coolant tanks go down full and the reactor topped up.', rig: { cool: 1, fuel: 0.2 } }] },
  { id: 'lamps', title: 'The way down', text: 'Two ways on from here.', opts: [
    { name: 'The wide gallery', does: 'Room to work, and everything in it can hear the drill.', meaner: 0.3, rig: { hull: 0.1, fuel: 0.1 } },
    { name: 'The narrow crack', does: 'Quiet, and it scrapes the hull on the way through.', rig: { hull: -0.1 }, calm: 120, mood: 0.08 }] },
];
export const voteFor = (seed, layer) => VOTES[(Math.floor(h(seed, 900) * VOTES.length) + layer) % VOTES.length];
export const voteById = id => VOTES.find(v => v.id === id) || null;
// what a vote left behind for the layer below, and the list of recordings found: both come over the network and out of
// save files, so they are checked field by field
const lim = (v, a, b) => Math.max(a, Math.min(b, +v || 0));
export const cleanMod = o => ({ calm: lim(o && o.calm, 0, 600), meaner: lim(o && o.meaner, 0, 1), vote: o && typeof o.vote === 'string' && voteById(o.vote) ? o.vote : '', pick: o && o.pick === 1 ? 1 : 0 });
export const cleanLogs = a => Array.isArray(a) ? [...new Set(a.filter(i => Number.isInteger(i) && i >= 0 && i < LOG_N))] : [];


// ---- calls: something comes up in the middle of a layer, and the crew has a few seconds to settle it ----
// Each choice acts at once. rig: added to the Rig's numbers. mood: what the planet makes of it. raid: whatever is
// near comes for the drill now. calm: seconds in which nothing does. idle: the choice that stands if nobody votes.
export const CALL_S = 25, CALL_AT = 0.4; // seconds to vote; how far down the layer the Rig is when it comes up
export const CALLS = [
  { id: 'vein', title: 'A fat vein', text: 'The drill is about to cut the fattest vein I have ever seen. It is warm, and it is twitching.', idle: 1, opts: [
    { name: 'Cut it', does: '10 ore in the hopper, now. It is going to feel that.', rig: { ore: 10 }, mood: -0.15, raid: 1 },
    { name: 'Steer round it', does: 'Costs fuel. The planet notices.', rig: { fuel: -0.1 }, mood: 0.1 }] },
  { id: 'hulk', title: 'The dead rig', text: 'There is an old drill rig in the rock beside us. She still has pressure in her tanks. She still has her crew in her.', idle: 1, opts: [
    { name: 'Strip her', does: 'Coolant tanks full, and a fifth of the hull back. It was their grave.', rig: { cool: 1, hull: 0.2 }, mood: -0.12 },
    { name: 'Leave her be', does: 'We go on without. The planet notices.', mood: 0.1 }] },
  { id: 'song', title: 'It is singing', text: 'The rock is playing something up the shaft at us. It is a mayday. It is one of ours.', idle: 1, opts: [
    { name: 'Answer it', does: 'Everything near us hears. So does the planet.', mood: 0.18, raid: 1 },
    { name: 'Shut the mics off', does: 'Two minutes of nothing coming. Nobody sleeps well tonight.', calm: 120, mood: -0.06 }] },
  { id: 'stray', title: 'The stowaway', text: 'Something small has got into the hopper and it is eating the ore. It is also purring.', idle: 0, opts: [
    { name: 'Keep it', does: 'It eats 4 ore. The planet likes that somebody down here is being fed.', rig: { ore: -4 }, mood: 0.15 },
    { name: 'Airlock it', does: 'The ore is safe. It was only little.', mood: -0.12 }] },
  { id: 'gas', title: 'A pocket of gas', text: 'Pocket of gas dead ahead, and the drill is making sparks. I can vent it through the Rig or we can light it and hang on.', idle: 0, opts: [
    { name: 'Vent it through', does: 'Costs a third of the air tank. Nothing blows up.', rig: { air: -0.33 } },
    { name: 'Light it', does: 'A dent in the hull, 6 ore shaken loose into the hopper, and it will feel that.', rig: { hull: -0.12, ore: 6 }, mood: -0.1, raid: 1 }] },
];
// the two votes at the heart, once it has stopped (finale.js: which one a planet's mood offers). end: the ending the choice makes
export const FIN_CALLS = [
  { id: 'fin1', fin: 1, title: 'What the kick is for', text: 'It has stopped. Before anyone kicks it, decide what the kick is for.', idle: 0, opts: [
    { name: 'Crack it', does: 'Shatter it and ride the blast home, rich. The planet goes dark.', end: 'crack' },
    { name: 'Wake it', does: 'Kick it back to life. Nobody knows what it does then.', end: 'wake' }] },
  { id: 'fin2', fin: 1, title: 'What the kick is for', text: 'It has stopped. It is not fighting you any more. Decide what the kick is for.', idle: 0, opts: [
    { name: 'Wake it', does: 'Kick it back to life, and see what it does for the crew that did.', end: 'wake' },
    { name: 'Stay and keep it', does: 'Nobody goes home. Somebody has to look after it.', end: 'keep' }] },
  // (only for a crew that has heard every earlier crew's recording: the truth)
  { id: 'fint1', fin: 1, title: 'What the kick is for', text: 'It has stopped. Every crew before you left a piece of the same story, and you have heard them all.', idle: 0, opts: [
    { name: 'Crack it', does: 'Shatter it and ride the blast home, rich. The planet goes dark.', end: 'crack' },
    { name: 'Kick it in time', does: 'Eleven good beats and a bad one, every crew wrote it down. Kick with the beat and put the bad one right.', end: 'truth' }] },
  { id: 'fint2', fin: 1, title: 'What the kick is for', text: 'It has stopped. Every crew before you left a piece of the same story, and you have heard them all.', idle: 0, opts: [
    { name: 'Wake it', does: 'Kick it back to life, and see what it does for the crew that did.', end: 'wake' },
    { name: 'Kick it in time', does: 'Eleven good beats and a bad one, every crew wrote it down. Kick with the beat and put the bad one right.', end: 'truth' }] },
  { id: 'fint3', fin: 1, title: 'What the kick is for', text: 'It has stopped. Every crew before you left a piece of the same story, and you have heard them all.', idle: 0, opts: [
    { name: 'Stay and keep it', does: 'Nobody goes home. Somebody has to look after it.', end: 'keep' },
    { name: 'Kick it in time', does: 'Eleven good beats and a bad one, every crew wrote it down. Kick with the beat and put the bad one right.', end: 'truth' }] },
];
export const callById = id => CALLS.find(c => c.id === id) || FIN_CALLS.find(c => c.id === id) || null;
export const callFor = (seed, layer) => CALLS[(Math.floor(h(seed, 950) * CALLS.length) + layer * 2) % CALLS.length];
// how a vote falls: n hands for each choice, the foreman's own (or undefined), and the choice that stands with no hands up
export const tally = (n, fore, idle = 0) => n[0] === n[1] ? (fore === 0 || fore === 1 ? fore : n[0] ? 0 : idle) : n[1] > n[0] ? 1 : 0;

// ---- the crew's diary: what happened on this descent, in the order it happened. The host writes it; camp nights quote it ----
export const DIARY_MAX = 40;
export const HOW = { eel: 'was taken by an eel', hound: 'was mauled by a magma hound', ferry: 'was taken by the Ferryman', bolt: 'was shot by an old turret', beam: 'was cut in half by the Warden\'s beam', wstomp: 'was stomped flat by the Warden', strider: 'was kicked to death by a strider', lava: 'walked into lava', burn: 'burned in the embers', fall: 'fell a long way', sand: 'was buried alive', boulder: 'was flattened by a boulder', drown: 'drowned', air: 'ran out of air', drill: 'went under the drill', eaten: 'was eaten', queen: 'was eaten by the Queen', mites: 'was nibbled to death by mites', blast: 'was blown to bits', glass: 'was cut to ribbons', left: 'was left behind at the drop', spores: 'breathed in a mushroom', spike: 'was skewered by falling glass' };
export const cleanDiary = a => Array.isArray(a) ? a.filter(e => e && typeof e === 'object' && typeof e.x === 'string').slice(-DIARY_MAX).map(e => ({ l: lim(e.l, 0, 15) | 0, d: Math.round(lim(e.d, 0, 99999)), x: e.x.slice(0, 140) })) : [];

// ---- personal moments: each of the seven has one thing of their own on a descent. When the conditions line up (the
// game decides when, on that miner's own machine) the one who plays them, and nobody else, gets the choice. What the
// rest of the crew hears about it, if anything, is that character's `own` line (crew.js) and a line in the diary.
// mood: what the planet makes of it. rig: added to the Rig's numbers at once. The choice made is kept (`flags`), for the endings.
export const MOMENTS = {
  dutch: { title: 'What the recorder said', text: ['That was your voice on the flight recorder. "Something has the stick."', 'You told the crew it was a fault in the helm. It was not a fault. For eleven seconds something else flew your ship, and it flew her better than you do.'], opts: [
    { name: 'Tell them', does: 'The crew hears it from you.', mood: 0.05, diary: 'Dutch told the crew the helm never failed: something took the stick' },
    { name: 'Say nothing', does: 'Nobody needs to know. Not yet.' }] },
  mo: { title: 'She is humming', text: ['You know every noise this drill makes. This is not one of them.', 'Three notes, over and over, under the grind. When you hum them back she changes pitch. She is answering.'], opts: [
    { name: 'Hum back', does: 'The drill runs sweet and cool for a while.', mood: 0.1, rig: { heat: -0.25 }, diary: 'Mo hummed to the drill, and the drill hummed back' },
    { name: 'Lean on her', does: 'It is a drill. Drills do not talk. 4 ore shaken into the hopper.', mood: -0.08, rig: { ore: 4 } }] },
  pip: { title: 'The name on the tag', text: ['There is a suit in the niche, what is left of one, and a tag on the collar. RASKU, T.', 'Your sister shipped out on a survey tug when you were nine. They told your mother it was lost with all hands. They never said where.'], opts: [
    { name: 'Take the tag', does: 'It goes in your pocket. It is all you are getting.', diary: 'Pip found her sister\'s tag in the rock' },
    { name: 'Bury her', does: 'Rock over the niche, and a few words. The planet notices.', mood: 0.12, diary: 'Pip buried her sister where she found her' }] },
  juno: { title: 'The map', text: ['You have been sketching the tunnels as you go, the way you always do. Laid side by side, the layers line up. They branch. They narrow. They all run down to one place.', 'You have drawn this before, in a first aid class. It is a diagram of veins.'], opts: [
    { name: 'Show the crew', does: 'They should see this.', mood: 0.05, diary: 'Juno\'s maps of the tunnels came out as a drawing of veins' },
    { name: 'Keep it', does: 'A map like this is worth money to somebody.' }] },
  doc: { title: 'Scar tissue', text: ['You watched this wall get dug out an hour ago. It has closed. Not fallen in: closed, with a ridge down the middle, pink at the edges.', 'You have stitched enough people to know a scar when you see one.'], opts: [
    { name: 'Tell the crew', does: 'They are digging through something alive. They should know.', mood: 0.05, diary: 'Doc says the rock heals the way skin does' },
    { name: 'Take a sample', does: 'One cut, to see how deep it bleeds. It will feel it.', mood: -0.08, diary: 'Doc cut a piece out of the planet to see if it bleeds. It does' }] },
  boom: { title: 'The big one', text: ['The others keep playing those recordings and going quiet. You have seen crews go soft before.', 'In your locker, under the spare socks, is the shaped charge you kept off the manifest. It would crack a moon.'], opts: [
    { name: 'Wire it under the drill', does: 'For the heart, whatever they decide. Nobody needs to know.', mood: -0.15 },
    { name: 'Hand it to the foreman', does: 'Let somebody else hold the big red button.', mood: 0.08, diary: 'Boom handed over a charge nobody knew he had' }] },
  ada: { title: 'Alone in the dark', text: ['With the lamp off and nobody talking, you can hear it properly. It is not a drum, and it is not a threat.', 'It beats, and then it waits, the way you wait after you knock. Eleven beats and a stumble. It is asking something.'], opts: [
    { name: 'Put your hand on the rock', does: 'Answer it.', mood: 0.2, diary: 'Ada sat in the dark with her hand on the rock, and the pulse slowed' },
    { name: 'Lamp on. Back to work.', does: 'It is a rock. You are tired.' }] },
};
export const cleanFlags = o => { const f = {}; if (o && typeof o === 'object') for (const k of Object.keys(MOMENTS)) if (o[k] === 0 || o[k] === 1) f[k] = o[k]; return f; };
