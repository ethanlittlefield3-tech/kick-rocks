// ---------- KICK ROCKS, phase 3: the first chapter (the Rig, the tool belt) ----------
// The Lucky Strike is wrecked on a planet that pulled it down, so the crew built a drill ship out of the pieces.
// The Rig grinds down through one layer toward the thing that's thumping down there. Up to 7 miners keep it fed,
// cool, lit and in one piece, inside and out, and when it gets there they go down and kick the heart.
//
// Host-authoritative: each player moves their own miner and sends where it is. The host owns the grains of rock
// (burning, bites, cave-ins, falling rubble, flowing water), the loose things (boulders, ore, ice, shards, creatures),
// what's in everyone's pack, what the crew has built, and the Rig's numbers.
import { CONFIG, TEST } from './kit/config.js';
import { Interp } from './kit/net.js';
import { showResults } from './kit/ui.js';
import { sfx, loadSound, libSound } from './kit/audio.js';
import { voiceOf, noteOf } from './kr/sing.js';
import { echoAt, echoTarget, stepEcho } from './kr/echo.js';
import { GADGETS, isGadget, gadgetOf, readUnlocks, addUnlock } from './kr/unlocks.js';
import { DEEP, DEEP_NAME, cleanDeep, nastyOf, deepOpen } from './kr/deeper.js';
import { ring as ringFork, freeze as freezeDisc, waterBody } from './kr/world.js';
import { W, H, TILE, CELL, CW, CH, WPX, HPX, M, MAT, hash, createWorld, step, stepChips, bite, burn, scanBurn, burnKind, BURN_UP, pack, unpack, checksum, solidPx, bodyPx, waterPx, lavaPx, matPx, setCell, fillDisc, heal, garden, cathedral, furnace, cistern, armory, NEST_SILL } from './kr/world.js';
import { createView } from './kr/render.js';
import { SP, MINER, RG, CR, pickFrame, drillFrame, TOOL_IDS, toolFrame, toolIcon, relicIcon } from './kr/art.js';
import { RELICS, RELIC_IDS, relicOf, cleanRelics, SPARE_SUIT } from './kr/relics.js';
import { createBody, stepBody, isBlocked, ROLL_T } from './kr/miner.js';
import { readWall, addToWall, bestMoment, cleanEntry, pickPast, pastLayer, pastLines } from './kr/wall.js';
import { TRAITS, TR, traitsOf, cleanTraits, planetName, planetLine } from './kr/planet.js';
import { FIN, ENDINGS, endingsFor, finCall, finCan, KNOT_AT, wallSpots, sheathCells } from './kr/finale.js';
import * as RIG from './kr/rig.js';
import { line as poopLine, clean, DEATHS } from './kr/poop.js';
import { createHub } from './kr/hub.js';
import { CRITTER, CLOUD, QUEEN, BROOD, FERRY, initCritter, stepCritter, director, hear, openSpot, ANTI, HOUND, TURRET, WARD, sees } from './kr/critters.js';
import * as BUILD from './kr/build.js';
import { TOOLS, DEFAULT_BELT, fullAmmo, createTools, CUT_REACH, HOOK_RANGE } from './kr/tools.js';
import { MEALS, TOASTS, mealOf, createCamp, banter } from './kr/camp.js';
import { biome, biomeOf, layerName } from './kr/biome.js';
import { makeSave, writeSave, readSave, clearSave, downloadSave, loadFile, describe } from './kr/save.js';
import { CREW, crewById, barkLine, barkCount, portrait } from './kr/crew.js';
import { TREES, ACTS, skillById, cleanSkills, cantBuy, givePoints, statsOf, teamOf, NONE, CAMP_P, MOMENT_P } from './kr/skills.js';
import { MASTER, RANK, TOOL_OF, rankOf, toNext, cleanMastery } from './kr/mastery.js';
import { COMBOS, COMBO_IDS, cleanCombos } from './kr/combos.js';
import { JOBS, JOB, ALL as TUT_ALL, TUT_P, cleanTut, OWN as TUT_OWN, doneN, pages as briefPages } from './kr/tutorial.js';
import { LOGS, LOG_N, logTitle, logIds, readBook, addToBook, MOOD, clampMood, moodWord, moodStep, raidEvery, beatEvery, voteFor, voteById, cleanMod, cleanLogs, CALL_S, CALL_AT, callFor, callById, tally, DIARY_MAX, HOW, cleanDiary, MOMENTS, cleanFlags, healAfter, healRate } from './kr/story.js';

export const ACTIONS = {
  jump: { keys: ['Space'], pad: 'A', touch: 'JUMP' },
  dig: { keys: ['KeyJ'], mouse: 0, pad: 'RT', touch: 'DIG' },
  swap: { keys: ['KeyR'], pad: 'RB', touch: 'TOOL' },
  build: { keys: ['KeyB'], pad: 'LB', touch: 'BUILD' },
  use: { keys: ['KeyE'], pad: 'B', touch: 'USE' },
  kick: { keys: ['KeyQ', 'KeyK'], mouse: 2, pad: 'X', touch: 'KICK' },
  roll: { keys: ['ShiftLeft', 'ShiftRight'], pad: 'L3', touch: 'ROLL' }, // the dodge roll: a blow (a creature, a spike, a boulder, a blast) misses a miner mid-roll
  lamp: { keys: ['KeyF', 'KeyL'], pad: 'Y', touch: 'LAMP' },
  skill: { keys: ['KeyG'], pad: 'LT', touch: 'SKILL' }, // the one special move a character's skills may give them
  aye: { keys: ['Digit1'], pad: 'LEFT' },   // a call put to the crew: the first choice, or the second (on a phone, tap the choice itself)
  nay: { keys: ['Digit2'], pad: 'RIGHT' },
  hub: { keys: ['Tab', 'KeyH'], pad: 'VIEW', touch: 'HUB' },
  pause: { keys: ['Escape'], pad: 'MENU' },
};
// the buttons, in one line at the bottom (moving, climbing and aiming are in POOP's briefing: the line has to fit beside the suit's bars)
export const hints = input => input.device === 'touch' ? '' : input.device === 'pad'
  ? `${input.glyph('dig')} dig · ${input.glyph('swap')} tool · ${input.glyph('build')} build · ${input.glyph('use')} use · ${input.glyph('kick')} kick · ${input.glyph('roll')} roll · ${input.glyph('jump')} jump · ${input.glyph('lamp')} lamp · ${input.glyph('hub')} hub`
  : `${input.glyph('dig')} dig · ${input.glyph('swap')} tool · ${input.glyph('build')} build · ${input.glyph('use')} use · ${input.glyph('kick')} kick · ${input.glyph('roll')} roll · ${input.glyph('jump')} jump · ${input.glyph('lamp')} lamp · ${input.glyph('hub')} hub`;

const REACH = 30, BURN_DT = 0.08, SYNC_N = 1200; // (1,200 grains is about 12 KB: the kit splits longer messages, but these stay whole)
const PACK = 8;        // chunks a miner can carry
const HOSE = 420;      // px of air line
const TANK = 80;       // seconds of air in a suit, off the line
// fights: a blow is a creature's, a spike's, a boulder's or a blast. A miner mid-roll is missed by one, and one that lands
// may crack the visor (the lamp throws less, the glass is crazed) or nick the air line (the tank empties LEAK times as fast off the line):
// a chance of WOUND_P for each whole suit the blow takes, at most 0.6. Patched aboard the Rig in PATCH_T seconds, or by Doc holding use for MEND_T
const BLOWS = new Set(['eaten', 'mites', 'glass', 'queen', 'spike', 'boulder', 'blast', 'anti', 'heave', 'eel', 'hound', 'ferry', 'bolt', 'strider', 'wstomp']);
const WOUND_P = 2.2, LEAK = 1.8, PATCH_T = 3, MEND_T = 1.5, ROLL_CD = 0.75, REWIRE_T = 2; // (REWIRE_T: seconds holding use to rewire one of the first people's machines; half that for the engineer)
// a ghost: how fast it flies, how fast the Rig pulls it home once it has let go of the stick for GHOST_IDLE seconds, how far it sees what
// the living can't, how long the medic holds use to raise one, and how much suit a raised miner gets back
const GHOST_V = 150, GHOST_HOME = 230, GHOST_IDLE = 1.5, GHOST_SEE = 300, RAISE_T = 2, RAISE_SUIT = 0.5;
const r1 = v => Math.round(v * 10) / 10;
const esc = s => String(s).replace(/[&<>"']/g, c => '&#' + c.charCodeAt(0) + ';');
// (a full storage throws: the write is lost, the rest of what was being done is not)
const keepLS = (k, v) => { try { localStorage.setItem(k, v); } catch (e) { } };
// (an old crew rides in every start message and the save without its postcards: nothing draws them there)
const noCards = e => e ? { ...e, cards: [] } : e;
const sq = n => n * RIG.SQ * CELL;
const THR = ['OFF', 'SLOW', 'FULL'];
const INTRO = /[?&]intro=1/.test(location.search); // tests skip the opening unless they ask for it
// layers in a descent, for now: the Crust, the Bloom and the Glass in the order the planet's seed picks, then the Heart's.
// The crew test runs the top and the bottom (?layers=N for any other number)
const LAYERS = +((/[?&]layers=(\d+)/.exec(location.search) || [])[1]) || (TEST ? 2 : 7);
// tests: ?draw=N draws the picture on every Nth frame only (seven software-drawn pages on four cores is most of a test machine's work)
const DRAW = TEST ? Math.max(1, +((/[?&]draw=(\d+)/.exec(location.search) || [])[1]) || 1) : 1;
// floors, px down from the hull's top: bridge, airlock, reactor and coolant, drill deck
const F1 = sq(10), F2 = sq(19), F3 = sq(28), F4 = sq(37);

export function createGame({ renderer, net, input, quality, hud, settings }) {
  const colors = CONFIG.colors;
  const view = createView(renderer, colors);
  const G = { mods: new Map(), my: NONE, tm: teamOf([], null), running: false, view, players: new Map(), ents: new Map(), parts: [], packs: new Map(), team: { hits: 0, found: false }, stats: {}, t: 0, tickT: 0, sendT: 0, snapT: 0, rigT: 0, entId: 1, aim: 0, lamp: true, suit: 1, tank: 1, dead: 0, swing: 0, kickT: 0, walkT: 0, over: false, gore: localStorage.getItem('kr-gore') !== 'mild', flash: [], menuT: 0, shake: 0, shakeOn: true, beat: 0, pulse: 0, pack: [0, 0, 0], line: null, taut: 0, holdT: 0, poopT: -9, near: null, held: 0, glints: [], belt: DEFAULT_BELT.slice(), ammo: fullAmmo(), heat: 0, hot: false, batt: 1, hook: null, rope: null, toolT: 0, beam: 0, things: new Map(), thingId: 1, bmode: -1, ghost: null, tidyT: 0, run: { seed: 0, layer: 0, layers: LAYERS, buff: '', depth: 0, mood: 0, logs: [], mod: {}, diary: [], flags: {}, tut: 0, rl: {} }, call: null, callC: null, momAsk: {}, spots: [], quietT: 0, moodSent: 0, tally: {}, carry: null, campS: null, pending: null, cast: {}, barks: [], barkAt: {}, barkT: -9, wound: { crack: 0, leak: 0 }, dodgeT: 0, rollCd: 0 };
  window.KR = G; // the console and the tests
  const hub = createHub({ say: t => clean(t, G.gore) }); G.hub = hub;
  G.checksum = () => checksum(G.w);
  // test hooks: a spot to dig at, loose things on demand, the grains' and the Rig's rules paused, the Rig's numbers set
  G.spawnEnt = (k, x, y) => spawnEnt(k, x, y).id; G.seedEels = () => seedEels(); G.seedHounds = () => seedHounds();
  // the Queen: put her in her nest, see her numbers, set them, hit her as the host's own miner, wake her
  G.spawnQueen = () => { const E = spawnQueen(); return E ? E.id : 0; }; G.queen = () => { const E = queenOf(); return E && { id: E.id, x: E.x, y: E.y, st: E.st, hp: E.hp, max: E.max, calm: E.calm, fed: E.fed, rage: E.rage, guard: E.guard, jack: E.jack, took: E.took, f: E.f }; };
  // the Broodmother: grow a garden in the world that is here (anywhere: gx is the middle in grains, gy the floor), put her in it, look at her, set her
  G.makeGarden = (gx, gy) => { const w = G.w, R = G.rig; gx = gx ?? (R.cx > CW / 2 ? 150 : CW - 150); gy = gy ?? R.cy + 20; garden(w, 77, gx, gy, (i, m) => setCell(w, i, m)); const N = w.garden; return { x: N.x, y: N.y, x0: N.x0, x1: N.x1, side: N.side, bx: N.bx, by: N.by, bulbs: N.bulbs, order: N.order }; };
  G.spawnBrood = () => { const E = spawnBrood(); return E ? E.id : 0; };
  // the Ferryman, for tests (the test descent has no Sump): makeCistern runs on every machine like makeGate; the host leaves the Rig's own box alone
  G.makeArmory = () => { const w = G.w, R = G.rig; armory(w, 141, R.cx + RIG.RW / 2, R.stopCy + NEST_SILL, net.host ? (i, m) => { const x = i % CW, y = (i / CW) | 0; if (x < R.cx - 1 || x > R.cx + RIG.RW || y < R.cy - 1 || y > R.cy + RIG.RH + RIG.BIT) setCell(w, i, m); } : () => {}); return { ...w.ward }; };
  G.spawnWard = () => { const E = spawnWard(); return E ? E.id : 0; }; G.wakeWard = angry => { const E = wardOf(); if (E) wakeWard(E, null, !!angry); };
  G.ward = () => { const E = wardOf(); return E ? { id: E.id, st: E.st, hp: E.hp, max: E.max, at: E.at, jack: E.jack, rage: E.rage, calm: E.calm, ally: E.ally | 0, want: E.want, on: E.on, x: E.x, y: E.y, fc: E.fc } : null; };
  G.wardSet = o => { const E = wardOf(); if (E) Object.assign(E, o); }; G.wardHit = (dmg, kind, by) => { const E = wardOf(); if (E) wardHit(E, by ?? null, dmg, kind); }; G.wardGone = () => { const E = wardOf(); if (E) G.ents.delete(E.id); sendBoss(); };
  G.makeCistern = () => { const w = G.w, R = G.rig; cistern(w, 131, R.cx + RIG.RW / 2, R.stopCy + NEST_SILL, net.host ? (i, m) => { const x = i % CW, y = (i / CW) | 0; if (x < R.cx - 1 || x > R.cx + RIG.RW || y < R.cy - 1 || y > R.cy + RIG.RH + RIG.BIT) setCell(w, i, m); } : () => {}); return { ...w.ferry }; };
  G.spawnFerry = () => { const E = spawnFerry(); return E ? E.id : 0; }; G.wakeFerry = angry => { const E = ferryOf(); if (E) wakeFerry(E, null, !!angry); };
  G.ferry = () => { const E = ferryOf(); return E && { id: E.id, x: E.x, y: E.y, st: E.st, hp: E.hp, max: E.max, took: E.took, calm: E.calm, rage: E.rage, vis: E.vis, bx: E.bx, q: E.q, t: E.t, pT: E.pT, sT: E.sT, coils: coilsOf().map(c => [c.x, c.y]) }; };
  G.ferrySet = o => { const E = ferryOf(); if (E) Object.assign(E, o); }; G.ferryHit = (i, dmg, kind, by = null) => { const E = i < 0 ? ferryOf() : coilsOf()[i]; if (E) stillHit(E, by, dmg, kind); }; G.ferryGone = () => { for (const E of [...G.ents.values()]) if (E.k === 'ferry' || E.k === 'coil') G.ents.delete(E.id); sendBoss(); };
  G.brood = () => { const E = broodOf(); return E && { id: E.id, x: E.x, y: E.y, st: E.st, n: E.n, max: E.max, order: E.order, bulbs: bulbsOf().map(b => ({ id: b.id, i: b.i, st: b.st, hp: b.hp, max: b.max, x: b.x, y: b.y })) }; };
  G.broodSet = o => { const E = broodOf(); if (E) Object.assign(E, o); sendBoss(); }; G.wakeBrood = angry => wakeBrood(broodOf(), null, !!angry);
  G.bulbHit = (i, dmg, kind, by) => { const b = i < 0 ? broodOf() : bulbsOf().find(b => b.i === i); if (b) broodHit(b, by ?? net.myId, dmg, kind); };
  // the Glass's last hall: grow one round the Rig's floor in the world that is here, put the Rig on the plug, drop glass from a spike (the one nearest x) or down the shaft ('hull')
  G.makeCath = () => { const w = G.w, R = G.rig; cathedral(w, 91, R.cx + RIG.RW / 2, R.stopCy + NEST_SILL, net.host ? (i, m) => { const x = i % CW, y = (i / CW) | 0; if (x < R.cx - 1 || x > R.cx + RIG.RW || y < R.cy - 1 || y > R.cy + RIG.RH + RIG.BIT) setCell(w, i, m); } : () => {}); /* (everyone needs w.cath; only the host changes grains, and they reach the others as ever. A world being made has no Rig in it yet; this one has, and the hall must not carve its decks out) */ const N = w.cath; return { x: N.x, y: N.y, x0: N.x0, x1: N.x1, spikes: N.spikes, shaft: N.shaft }; };
  G.onPlug = () => { const R = G.rig, from = R.cy; if (from !== R.stopCy) { R.cy = R.stopCy; rigMoved(from); } R.done = 0; R.drop = 0; R.thr = 0; R.jam = 0; R.plug = RIG.TUNE.plug; G.shat = null; sendRig(); };
  G.makeGate = () => { const w = G.w, R = G.rig; furnace(w, 93, R.cx + RIG.RW / 2, R.stopCy + NEST_SILL, net.host ? (i, m) => { const x = i % CW, y = (i / CW) | 0; if (x < R.cx - 1 || x > R.cx + RIG.RW || y < R.cy - 1 || y > R.cy + RIG.RH + RIG.BIT) setCell(w, i, m); } : () => {}); const N = w.gate; return { x: N.x, y: N.y, x0: N.x0, x1: N.x1, fl: N.fl, top: N.top, vents: N.vents }; }; // (like makeCath: everyone needs w.gate, only the host changes grains)
  G.startFlood = () => startFlood(); G.floodOff = () => { G.flood = null; G.outNow = false; }; G.floodState = () => G.flood && { lvl: G.flood.lvl, fl: G.w.gate.fl, open: G.flood.open, out: G.flood.out };
  G.startShatter = () => startShatter(); G.shatOff = () => { G.shat = null; G.outNow = false; };
  G.dropGlass = x => { const S = G.shat, N = G.w.cath; if (!S || !N) return null; let g; if (x === 'hull') { const q = N.shaft[1]; g = { x: q.x, y: q.y, i: -1 }; } else { let k = 0, best = 1e9; S.hung.forEach((i, j) => { const d = Math.abs(N.spikes[i].x - x); if (d < best) { best = d; k = j; } }); const i = S.hung.splice(k, 1)[0], q = N.spikes[i]; if (!q) return null; g = { x: q.x, y: q.y - 6, i }; } glint(g); return g; };
  G.shatState = () => G.shat && { hung: G.shat.hung.length, due: G.shat.due.length, down: G.shat.down, falling: [...G.ents.values()].filter(E => E.k === 'spike').length, last: G.shat.last, rigTop: G.rig.cy * CELL };
  G.queenSet = o => { const E = queenOf(); if (E) Object.assign(E, o); sendBoss(); }; G.queenHit = (dmg, kind) => queenHit(queenOf(), net.myId, dmg, kind); G.wakeQueen = angry => wakeQueen(queenOf(), null, !!angry);
  // the host makes a pocket in solid ground with a wall of regolith to its right; a miner goes there to dig
  // (tests may fill a lot of rock round a spot: never near a set piece another check will want as the planet made it)
  // (nor where a tool run from the spot would bore into water: a lance's hole that reaches a pool floods the miner. CI's miss on fe6b1d1, planet 943158280)
  const wetNear = (cx, cy) => { const m = G.w.mat; for (let y = Math.max(1, cy - 30); y < Math.min(CH - 1, cy + 24); y += 2) for (let x = Math.max(1, cx - 24); x < Math.min(CW - 1, cx + 80); x += 2) if (m[y * CW + x] === M.WATER) return true; return false; };
  const nearPiece = (x, y) => { const w = G.w; return [w.vault, w.past, w.site && { x: w.site.cx, y: w.site.cy }].some(q => q && Math.hypot(q.x - x, q.y - y) < 320); };
  G.makeSpot = (far = 0) => { // (far: at least that many px from the Rig's bridge)
    const w = G.w, okAt = i => { const m = w.mat[i]; return m === M.DIRT || m === M.ROCK || m === M.FLESH; }, rx = G.rig.cx, br = far ? bridgeSpot(3) : null;
    for (let cy = 170; cy < CH - 30; cy += 6) for (let cx = 40; cx < CW - 60; cx += 6) {
      if (cx > rx - 60 && cx < rx + RIG.RW + 30) continue; // not in the Rig's way
      if (br && Math.hypot(cx * CELL - br.x, cy * CELL - br.y) < far) continue;
      if (nearPiece(cx * CELL, cy * CELL) || wetNear(cx, cy)) continue;
      let ok = true; for (let y = cy - 14; y <= cy + 6 && ok; y += 2) for (let x = cx - 4; x <= cx + 30; x += 2) if (!okAt(y * CW + x)) { ok = false; break; }
      if (!ok) continue;
      for (let y = cy - 12; y <= cy + 4; y++) for (let x = cx; x <= cx + 26; x++) setCell(w, y * CW + x, x >= cx + 2 && x <= cx + 8 && y >= cy - 9 && y < cy ? M.AIR : M.DIRT);
      const x = (cx + 5) * CELL + 2, y = cy * CELL; return { x, y, tx: x + 14, ty: y - 13 };
    }
    return null;
  };
  G.makeEcho = (x, y, tgt = null, crew = null) => { const E = echoAt(x, y, { seed: G.run.seed, layer: G.run.layer, i: (G.echoes || []).length + 50, biome: G.w.biome, tgt, crew }); (G.echoes = G.echoes || []).push(E); return G.echoes.length - 1; }; // (tests: an echo of its own, with KR.echoOn)
  G.makePool = (far = 0) => { // (tests: a sealed room, half of it a pool of water, a rock bank to stand on beside it at the water's level)
    const w = G.w, okAt = i => { const m = w.mat[i]; return m === M.DIRT || m === M.ROCK || m === M.FLESH; }, rx = G.rig.cx, br = far ? bridgeSpot(3) : null;
    for (let cy = 190; cy < CH - 30; cy += 6) for (let cx = 40; cx < CW - 80; cx += 6) {
      if (cx > rx - 80 && cx < rx + RIG.RW + 30) continue;
      if (br && Math.hypot(cx * CELL - br.x, cy * CELL - br.y) < far) continue;
      if (nearPiece(cx * CELL, cy * CELL)) continue;
      let ok = true; for (let y = cy - 26; y <= cy + 3 && ok; y += 2) for (let x = cx - 2; x <= cx + 42; x += 2) if (!okAt(y * CW + x)) { ok = false; break; }
      if (!ok) continue;
      for (let y = cy - 24; y <= cy + 1; y++) for (let x = cx; x <= cx + 40; x++) { const inner = x >= cx + 2 && x <= cx + 38 && y >= cy - 22 && y <= cy - 1, bank = x <= cx + 11 && y >= cy - 10, pool = x >= cx + 12 && y >= cy - 10; setCell(w, y * CW + x, !inner || bank ? M.ROCK : pool ? M.WATER : M.AIR); }
      return { x: (cx + 8) * CELL, y: (cy - 10) * CELL, wx: (cx + 24) * CELL, wy: (cy - 5) * CELL, x0: cx + 12, x1: cx + 38, y0: cy - 10, y1: cy - 1 };
    }
    return null;
  };
  G.drainPool = P => { for (let y = P.y0; y <= P.y1; y++) for (let x = P.x0; x <= P.x1; x++) setCell(G.w, y * CW + x, M.AIR); };
  G.goto = (x, y) => { G.me = createBody(x, y); G.me.face = 1; G.me.face = 1; G.line = null; sendLine(); };
  G.setCell = (x, y, m) => setCell(G.w, y * CW + x, m); G.fillDisc = (x, y, r, m) => fillDisc(G.w, x, y, r, m);
  G.bite = (x, y, a = 0, power = 1) => hostDig(net.myId, { x, y, a, p: power });
  G.station = id => RIG.stationPx(G.rig, id);
  G.home = () => { const s = bridgeSpot(3); G.goto(s.x, s.y); };
  G.rigSet = o => { Object.assign(G.rig, o); sendRig(); };
  G.rigDown = () => { const R = G.rig, from = R.cy; if (from !== R.stopCy) { R.cy = R.stopCy; rigMoved(from); } R.done = 1; R.thr = 0; sendRig(); }; // the Rig at the bottom of its shaft, now
  G.todo = () => RIG.todo(G.rig).map(x => x.id);
  G.campGo = () => campGo(); G.resume = (S, setback) => resume(S, setback); G.readSave = readSave; Object.defineProperty(G, 'camp', { get: () => camp });
  // the belt: which two tools, which is in my hands (0 the burner), and firing one without the buttons
  G.setBelt = (a, b) => { G.belt = [a, b]; G.held = 0; G.hook = null; paintBelt(); };
  G.hold = n => { G.held = n; G.hook = null; paintBelt(); };
  G.openLocker = on => openLocker(on);
  G.fire = (k, a = 0, x, y) => { const B = G.me; net.send({ t: 'tool', k, x: x ?? r1(B.x), y: y ?? r1(B.y - 13), a }); };
  G.boom = (x, y, r = 40) => tools.boom(x, y, r, net.myId);
  G.noise = (x, y, r = 150) => noise(x, y, r); G.seedCrawlers = () => seedCrawlers();
  // building: what's in a miner's pack (host), and build mode without the buttons
  G.givePack = (id, p) => setPack(id, p);
  G.buildMode = n => { G.bmode = n; paintBuild(); };

  // ---------- page bits: name tags, speech bubble, death notice ----------
  const div = (cls, parent = document.body) => { const d = document.createElement('div'); d.className = cls; parent.appendChild(d); return d; };
  const tags = div('kr-tags'), deadEl = div('kr-dead'), dropEl = div('kr-drop'), capEl = div('kr-cap'), logEl = div('kr-log'), sporeEl = div('kr-spore'); sporeEl.hidden = true; deadEl.hidden = true; dropEl.hidden = true; capEl.hidden = true; logEl.hidden = true;
  // a recording playing back a line at a time: the wreck's own flight recorder (0), or one an earlier crew left in this layer
  const logLines = id => { const L = LOGS[id] || LOGS[0]; return [`${L.what.toUpperCase()} · ${L.ship}${id ? ' · ' + L.when : ''}`, ...L.lines]; };
  function openLog(L) { if (L.past) { G.logAt = L; G.logText = pastLines(G.run.past); G.logT = 0; G.logN = 0; logEl.innerHTML = ''; logEl.hidden = false; G.menuT = G.t + 0.3; if (!G.pastHeard) net.send({ t: 'past' }); return; } G.logAt = L; G.logText = logLines(L.id); G.logT = 0; G.logN = 0; logEl.innerHTML = ''; logEl.hidden = false; G.menuT = G.t + 0.3; if (!L.id && !G.logSaid) { G.logSaid = true; net.send({ t: 'say', k: 'box' }); } if (L.id >= 0 && !G.run.logs.includes(L.id)) net.send({ t: 'log', i: L.id }); }
  function closeLog() { if (logEl.hidden) return; logEl.hidden = true; G.logAt = null; G.menuT = G.t + 0.3; }
  logEl.addEventListener('click', closeLog);
  const say = text => clean(text, G.gore);
  const feed = html => hud.feed(html);
  // POOP talks to everyone (host). Chatter waits its turn; the lines that matter cut in
  const poop = (k, id, must) => { if (!must && G.t - G.poopT < 6) return; G.poopT = G.t; net.broadcast({ t: 'feed', poop: 1, text: poopLine(k, id ? nameOf(id) : '') }); };
  // pause menu: a Language and gore switch beside the kit's buttons
  const goreBtn = document.createElement('button'); const paintGore = () => { goreBtn.textContent = G.gore ? 'Gore + language: full' : 'Gore + language: mild'; };
  goreBtn.onclick = () => { G.gore = !G.gore; keepLS('kr-gore', G.gore ? 'full' : 'mild'); paintGore(); }; paintGore();
  const crewBtn = document.createElement('button'); crewBtn.textContent = 'Crew'; crewBtn.id = 'kr-crewbtn'; crewBtn.onclick = () => { const r = document.getElementById('nk-resume'); r && r.click(); if (G.running && !G.dead && !G.over) openCast(true); };
  const prow = document.querySelector('#nk-pause .nk-row'); if (prow) { prow.insertBefore(goreBtn, prow.lastChild); prow.insertBefore(crewBtn, goreBtn); const bookBtn = document.createElement('button'); bookBtn.textContent = 'Log book'; bookBtn.id = 'kr-bookbtn'; bookBtn.onclick = () => { const r = document.getElementById('nk-resume'); r && r.click(); if (G.running && !G.over) openBook(true); }; prow.insertBefore(bookBtn, goreBtn); const skBtn = document.createElement('button'); skBtn.textContent = 'Skills'; skBtn.id = 'kr-skbtn'; skBtn.onclick = () => { const r = document.getElementById('nk-resume'); r && r.click(); if (G.running && !G.over) G.openSkills(true); }; prow.insertBefore(skBtn, bookBtn); const brBtn = document.createElement('button'); brBtn.textContent = 'Briefing'; brBtn.id = 'kr-briefbtn'; brBtn.onclick = () => { const r = document.getElementById('nk-resume'); r && r.click(); if (G.running && !G.over) G.openBrief(true); }; prow.insertBefore(brBtn, skBtn); }
  { const c = document.createElement('p'); c.className = 'nk-hint'; c.textContent = 'Music: Pascal Belisle (Warped Caves by Luis Zuno). Sounds and font: Kenney.'; const pp = document.querySelector('#nk-pause .nk-panel'); if (pp) pp.appendChild(c); }

  // ---------- the belt (bottom of the screen) and the tool locker ----------
  const TIDX = Object.fromEntries(TOOL_IDS.map((id, k) => [id, k]));
  const heldId = () => G.held ? G.belt[G.held - 1] : 'pick';
  try { const b = JSON.parse(localStorage.getItem('kr-belt')); if (Array.isArray(b) && b.length === 2 && b[0] !== b[1] && b.every(id => typeof id === 'string' && Object.hasOwn(TOOLS, id) && id !== 'pick' && (!isGadget(id) || readUnlocks().includes(id)))) G.belt = b; } catch (e) { }
  G.unl = readUnlocks(); // (the gadgets this browser has won: unlocks.js)
  const beltEl = div('kr-belt'), lockerEl = div('kr-locker'); beltEl.hidden = lockerEl.hidden = true;
  const icons = {}, icon = id => { const c = icons[id] ||= toolIcon(id), n = document.createElement('canvas'); n.width = n.height = 28; n.getContext('2d').drawImage(c, 0, 0); return n; };
  function paintBelt() {
    beltEl.innerHTML = '';
    ['pick', ...G.belt].forEach((id, k) => { const d = div('kr-slot' + (k === G.held ? ' on' : ''), beltEl); d.appendChild(icon(id)); const b = document.createElement('b'); b.textContent = TOOLS[id].name; d.appendChild(b); const m = document.createElement('span'); m.dataset.id = id; d.appendChild(m); const q = document.createElement('em'); q.dataset.ms = id; d.appendChild(q); }); // (em: the tool's rank, see mastery.js)
    { const r = G.run && G.run.rl[G.cast[net.myId]]; if (r) { const d = div('kr-slot relic', beltEl); d.title = RELICS[r].does; const c = relicIcon(r); d.appendChild(c); const b = document.createElement('b'); b.textContent = RELICS[r].name; d.appendChild(b); } } /* the relic this character carries */
    if (G.my.act) { const d = div('kr-slot act', beltEl); d.innerHTML = `<em>${input.glyph('skill')}</em><b>${esc(ACTS[G.my.act].name)}</b><span data-id="act"></span>`; } // the character's special move, and how soon it is ready again
    G.beltSig = '';
  }
  // under each tool: what's left of it, how hot it is, how charged
  function paintAmmo() {
    const packN = G.pack[0] + G.pack[1] + G.pack[2], sig = `${G.ammo.charge}|${G.ammo.foam}|${G.ammo.flare}|${G.ammo.pod}|${G.ammo.cryo}|${G.ammo.kit}|${Math.ceil(Math.max(0, (G.forkT || 0) - G.t) * 4)}|${Math.round(G.heat * 20)}|${G.hot ? 1 : 0}|${Math.round(G.batt * 20)}|${packN}|${Math.ceil(Math.max(0, (G.actT || 0) - G.t))}|${['pick', ...G.belt].map(id => Math.round((rankOf(id, myUses(id)) + toNext(id, myUses(id))) * 25))}`; if (sig === G.beltSig) return; G.beltSig = sig;
    for (const q of beltEl.querySelectorAll('em[data-ms]')) { const id = q.dataset.ms, n = myUses(id), r = rankOf(id, n); q.textContent = RANK[r]; q.parentNode.style.setProperty('--ms', (r >= 3 ? 0 : Math.round(toNext(id, n) * 100)) + '%'); }
    if (G.bmode >= 0) { const em = buildEl.querySelector('em'); if (em) em.className = BUILD.canPay(G.pack, BUILD.costOf(BUILD.BUILDS[G.bmode], G.my.cost)) ? '' : 'no'; }
    for (const m of beltEl.querySelectorAll('span')) {
      const id = m.dataset.id;
      if (id === 'charge') m.textContent = 'x' + G.ammo.charge; else if (id === 'foam') m.textContent = 'x' + G.ammo.foam; else if (id === 'launcher') m.textContent = 'x' + packN;
      else if (id === 'flare' || id === 'pod' || id === 'cryo' || id === 'kit') m.textContent = 'x' + G.ammo[id];
      else if (id === 'prod') m.innerHTML = `<i class="bat"><u style="width:${Math.round(G.batt * 100)}%"></u></i>`;
      else if (id === 'fork') { const left = Math.max(0, (G.forkT || 0) - G.t); m.innerHTML = left > 0 ? `<i class="bat"><u style="width:${Math.round(100 - left / (2.2 * G.my.forkRate) * 100)}%"></u></i>` : 'READY'; }
      else if (id === 'jack') m.innerHTML = `<i class="${G.hot ? 'hot' : ''}"><u style="width:${Math.round(G.heat * 100)}%"></u></i>`;
      else if (id === 'cutter') m.innerHTML = `<i class="bat"><u style="width:${Math.round(G.batt * 100)}%"></u></i>`;
      else if (id === 'act') { const left = Math.max(0, (G.actT || 0) - G.t); m.innerHTML = left > 0 ? `<i class="bat"><u style="width:${Math.round(100 - left / (actCd() || 1) * 100)}%"></u></i>` : 'READY'; }
    }
  }
  // build mode: a line over the belt with the piece, what it costs, and the buttons
  const buildEl = div('kr-build'); buildEl.hidden = true;
  function paintBuild() {
    const k = G.bmode; buildEl.hidden = k < 0 || !G.running; G.buildSig = ''; if (k < 0) { G.ghost = null; return; }
    const d = BUILD.BUILDS[k];
    buildEl.innerHTML = `<b>BUILD</b> ${BUILD.BUILDS.map((b, i) => `<i class="${i === k ? 'on' : ''}">${b.name}</i>`).join('')}<div><em>${BUILD.costWord(BUILD.costOf(d, G.my.cost))}</em> · ${esc(d.blurb)}</div><small>${input.glyph('dig')} place · ${input.glyph('build')} next · ${input.glyph('swap')} put away</small>`;
  }
  // the locker in the airlock: pick two tools; opening it restocks what you carry
  function paintLocker() {
    if (!lockerEl.firstChild) {
      lockerEl.innerHTML = '<div class="kr-locker-in"><div class="kr-hub-h">TOOL LOCKER <small>pick two · the burner stays on you · charges, foam and battery restocked · a tool you use gets better</small></div><div class="kr-tools"></div><div class="kr-locker-f"><button class="kr-who"></button><button class="kr-close" data-default>Done</button></div></div>';
      lockerEl.querySelector('.kr-who').onclick = () => openCast(true);
      const grid = lockerEl.querySelector('.kr-tools');
      for (const id of TOOL_IDS) { const own = id === 'pick', b = document.createElement(own ? 'div' : 'button'); b.className = 'kr-tool' + (own ? ' own' : ''); b.dataset.id = id; b.appendChild(icon(id)); const t = document.createElement('div'); t.innerHTML = `<b>${TOOLS[id].name}</b><em></em><span>${esc(TOOLS[id].blurb)}</span><small></small>`; b.appendChild(t); if (!own) b.onclick = () => pickTool(id); grid.appendChild(b); }
      lockerEl.querySelector('.kr-close').onclick = () => openLocker(false);
      lockerEl.addEventListener('nk-back', () => openLocker(false));
    }
    for (const b of lockerEl.querySelectorAll('.kr-tool')) {
      const id = b.dataset.id, k = G.belt.indexOf(id), shut = isGadget(id) && !G.unl.includes(id); b.classList.toggle('on', k >= 0); b.classList.toggle('locked', shut); b.querySelector('em').textContent = id === 'pick' ? 'ALWAYS ON YOU' : shut ? `LOCKED: WIN IT FROM ${GADGETS[id].by.toUpperCase()}` : k >= 0 ? 'ON YOUR BELT' : isGadget(id) ? 'GADGET' : '';
      if (shut) { b.querySelector('small').innerHTML = ''; continue; }
      // mastery: what this character's use of it has earned, and what comes next
      const T = MASTER[id], n = myUses(id), r = rankOf(id, n), nx = T.mods[r];
      b.querySelector('small').innerHTML = (r ? `<i>${RANK[r]}</i>${T.mods.slice(0, r).map(s => esc(s.name)).join(', ')}` : '') + (nx ? `${r ? ' · ' : ''}<u>Next, ${esc(nx.name)}: ${esc(nx.does)} (${Math.floor(toNext(id, n) * 100)}%)</u>` : ' · <u>mastered</u>');
    }
    { const c = whoOf(net.myId); lockerEl.querySelector('.kr-who').textContent = `You are ${c.name}, the ${c.role.toLowerCase()} · Crew roster`; }
  }
  function gotUnlock(k) {
    const g = GADGETS[k]; if (!g) return; if (!addUnlock(k)) return; G.unl = readUnlocks();
    feed(`<span class="poop">New gadget: ${esc(TOOLS[k].name)}.</span> Won from ${esc(g.by)}. It is on the tool locker in the airlock now, for this descent and every one after`); sfx('ding', 0.6, 0.8); if (G.lockerOpen) paintLocker();
  }
  G.unlock = k => gotUnlock(k); // (tests: as if the host had said so)
  G.winGadget = k => winGadget(k); // (tests, on the host: as if this layer's guardian had been beaten; k: as if it held that one)
  function pickTool(id) { if (G.belt.includes(id)) return; if (isGadget(id) && !G.unl.includes(id)) { sfx('buzz', 0.3); return; } G.belt = [G.belt[1], id]; G.held = 0; G.hook = null; keepLS('kr-belt', JSON.stringify(G.belt)); sfx('click', 0.5); paintLocker(); paintBelt(); }
  function openLocker(on) {
    if (on === !!G.lockerOpen) return; G.lockerOpen = on; lockerEl.hidden = !on; G.menuT = G.t + 0.3;
    if (on) { G.ammo = ammoCap(); G.batt = 1; paintLocker(); input.menu(lockerEl); play('metal', 0.6, 0.8); } else { input.menu(null); sfx('click', 0.4); }
  }

  // ---------- the crew: who plays whom, the roster, and what they say out loud ----------
  // The host keeps who is who (G.cast: a miner's id to one of the seven) and sends it whole on every change. Nobody
  // shares: picking a crewmate's character trades places with them. Whoever is left over stays aboard, on the radio.
  const castEl = div('kr-cast'), barkEl = div('kr-barks'); castEl.hidden = true;
  const whoOf = id => crewById(G.cast[id]), holderOf = c => Object.keys(G.cast).find(id => G.cast[id] === c && net.players.has(id));
  // who breaks a tied vote: whoever plays Dutch, the foreman; with nobody in his boots, the host
  const foreman = () => holderOf('dutch') || net.myId;
  function paintCast() {
    if (!castEl.firstChild) {
      castEl.innerHTML = '<div class="kr-cast-in"><div class="kr-hub-h">THE CREW OF THE LUCKY STRIKE <small>pick who you are · pick a crewmate\'s and you trade places · whoever is left stays on the radio</small></div><div class="kr-cards"></div><div class="kr-locker-f"><button class="kr-close" data-default>Done</button></div></div>';
      const grid = castEl.querySelector('.kr-cards');
      for (const c of CREW) { const b = document.createElement('button'); b.className = 'kr-card'; b.dataset.id = c.id; b.style.setProperty('--c', c.col); b.innerHTML = `<img alt="" src="${portrait(c.id)}"><div><b>${esc(c.full)}</b><i>${esc(c.role)}</i><em></em><span>${esc(c.blurb)}</span><small>Starts with the ${c.belt.map(t => TOOLS[t].name.toLowerCase()).join(' and the ')}</small></div>`; b.onclick = () => pickCrew(c.id); grid.appendChild(b); }
      castEl.querySelector('.kr-close').onclick = () => openCast(false);
      castEl.addEventListener('nk-back', () => openCast(false));
    }
    for (const b of castEl.querySelectorAll('.kr-card')) { const id = holderOf(b.dataset.id), mine = id === net.myId; b.classList.toggle('on', mine); b.classList.toggle('taken', !!id && !mine); b.querySelector('em').textContent = mine ? 'YOU' : id ? nameOf(id) : 'ON THE RADIO'; }
  }
  function pickCrew(c) { if (G.cast[net.myId] === c) return; G.castAsk = c; G.castSoft = false; net.send({ t: 'pick', c }); }
  function openCast(on) {
    if (on === !!G.castOpen) return; if (on) { openLocker(false); hub.toggle(false); }
    G.castOpen = on; castEl.hidden = !on; G.menuT = G.t + 0.3;
    if (on) { paintCast(); input.menu(castEl); } else { input.menu(null); sfx('click', 0.4); }
  }
  // host: everyone in the room plays one of the seven, no two the same; a miner keeps who they were
  function castAll() {
    const taken = new Set(), next = {};
    for (const p of net.players.values()) { const c = G.cast[p.id]; if (c && CREW.some(x => x.id === c) && !taken.has(c)) { next[p.id] = c; taken.add(c); } }
    for (const p of net.players.values()) { if (next[p.id]) continue; const c = CREW.find(x => !taken.has(x.id)); if (c) { next[p.id] = c.id; taken.add(c.id); } }
    G.cast = next; net.broadcast({ t: 'cast', c: G.cast });
  }
  // host: a miner asks to be someone. Free: they are. Played by a crewmate: the two trade (a 'soft' ask, a browser's memory of last time, only takes a free one)
  function hostPick(from, m) {
    const c = CREW.find(x => x.id === m.c); if (!c || !net.players.has(from) || G.cast[from] === c.id) return;
    const holder = holderOf(c.id); if (holder && m.soft) return;
    if (holder) G.cast[holder] = G.cast[from]; G.cast[from] = c.id;
    net.broadcast({ t: 'cast', c: G.cast, by: from });
  }
  // everyone: the cast changed. A miner who asked for a character gets that role's belt; so does one who has never played before
  function gotCast(m) {
    G.cast = m.c && typeof m.c === 'object' ? m.c : {}; const now = G.cast[net.myId], was = G.iAm;
    if (now && now !== was) {
      const c = crewById(now), first = was === undefined, pref = TEST ? now : localStorage.getItem('kr-crew'), asked = G.castAsk === now && !G.castSoft, fresh = first && !pref;
      G.iAm = now;
      if (first && pref && pref !== now && CREW.some(x => x.id === pref) && !holderOf(pref)) { G.castAsk = pref; G.castSoft = true; if (net.host) hostPick(net.myId, { c: pref, soft: 1 }); else net.send({ t: 'pick', c: pref, soft: 1 }); } // who this browser played last time, if nobody has them (the host asks itself: its own message came before the game counted as running, and was dropped)
      else {
        if (asked || fresh) { G.belt = c.belt.slice(); G.held = 0; G.hook = null; paintBelt(); if (!TEST) { keepLS('kr-belt', JSON.stringify(G.belt)); keepLS('kr-crew', now); } }
        if (!TEST) feed(`You are <b style="color:${c.col}">${esc(c.full)}</b>, the ${esc(c.role.toLowerCase())}${asked ? '' : '. Change at the tool locker'}`);
        if (fresh) G.castWant = true; // a first-timer gets the roster once the opening is over
      }
    }
    if (G.castAsk && now === G.castAsk) { G.castAsk = null; G.castSoft = false; }
    if (m.by && m.by !== net.myId && net.players.has(m.by) && !TEST) feed(`<b>${esc(nameOf(m.by))}</b> is ${esc(whoOf(m.by).name)} now`);
    for (const P of G.players.values()) retag(P);
    if (G.castOpen) paintCast(); if (G.lockerOpen) paintLocker(); refreshMods();
  }
  const retag = P => { if (!P.tag) return; const c = G.cast[P.id]; P.tag.innerHTML = esc(P.name) + (c ? `<i>${esc(crewById(c).name)}</i>` : ''); };
  // ---------- the story's numbers (host): the planet's mood and the recordings found, sent whole when either changes ----------
  const sendStory = (by, i) => { G.moodSent = G.run.mood; net.broadcast({ t: 'story', mood: +G.run.mood.toFixed(3), logs: G.run.logs, flags: G.run.flags, by, i }); };
  function moodBy(d, drift) {
    if (!net.host || !d || G.over) return; const was = moodStep(G.run.mood); G.run.mood = clampMood(G.run.mood + d); if (d < 0 && !drift) G.quietT = 0;
    const now = moodStep(G.run.mood); if (now !== was) sendStory();
    // POOP and the diary speak of a turn once the mood is 0.02 clear of the step they spoke of last. A mood that hung on a line (FULL's souring against a quiet crew's 0.012 every 20 s) had them announce a turn twice every 20 s for as long as it hung there, and the diary's 40 lines were all of it
    if (was !== G.moodAt) G.moodSaid = was; /* (set from outside: a new layer, a save) */ G.moodAt = now; const said = G.moodSaid;
    if (now !== said && moodStep(G.run.mood + (now < said ? 0.02 : -0.02)) !== said) { G.moodSaid = now; poop(now < said ? 'moodDown' : 'moodUp', null, true); diary(`The planet turned ${moodWord(G.run.mood).toLowerCase()}`); }
  }
  function hostLog(from, m) {
    const i = m.i | 0, q = posOf(from), L = G.spots.find(s => s.id === i); if (!L || !q || Math.hypot(q.x - L.x, q.y - L.y) > 44 || G.run.logs.includes(i)) return;
    G.run.logs = [...G.run.logs, i]; sendStory(from, i); diary(!i ? `${nameOf(from)} played the Lucky Strike's flight recorder` : `${nameOf(from)} found what the ${LOGS[i].ship} left behind`); if (i) { poop('log', from, true); setTimeout(() => G.running && bark(from, 'log', true), 2500); }
  }
  // one of the host's own past crews: their recorder, heard once a layer (it is not one of the planet's recordings)
  function hostPast(from) {
    const P = G.pastSpot, q = posOf(from); if (!P || !q || !G.run.past || G.pastHeard || Math.hypot(q.x - P.x, q.y - P.y) > 44) return;
    const C = G.run.past.crew; net.broadcast({ t: 'pasted', by: from }); diary(`${nameOf(from)} played the recorder of an old crew: ${C.map(c => c.who || c.name).join(', ')}`.slice(0, 140)); poop('past', from, true);
  }
  function gotStory(m) {
    if (!net.host) G.run.mood = clampMood(m.mood); /* (the host keeps its own number: it took this one back, rounded to three places, and a mood drifting down through +0.25 was rounded up over the line again on every step, with a POOP line and a diary line each time) */ if (m.flags) G.run.flags = cleanFlags(m.flags); if (Array.isArray(m.logs)) { G.run.logs = cleanLogs(m.logs); addToBook(G.run.logs); }
    if (m.by && Number.isInteger(m.i) && LOGS[m.i]) { feed(`<b>${esc(nameOf(m.by))}</b> found a recording: ${esc(logTitle(m.i))} · ${G.run.logs.length} of ${LOG_N}`); sfx('ding', 0.4); }
    if (G.bookOpen) paintBook();
  }
  G.moodBy = d => moodBy(d);
  // ---------- the crew's diary (host): what happened on this descent, as it happened. Everyone gets each line; camp nights quote it ----------
  function diary(x) { if (!net.host || !G.running) return; const e = { l: G.run.layer, d: depthNow(), x: String(x).slice(0, 140) }; G.run.diary = [...G.run.diary, e].slice(-DIARY_MAX); net.broadcast({ t: 'diary', e }); }
  const BEAST = { anti: 'antibody', eater: 'rock-eater', crawler: 'glass crawler', walker: 'spore walker', mite: 'frost mite', eel: 'cave eel', hound: 'magma hound' };
  const firstKill = (by, k) => { const x = `killed the crew's first ${BEAST[k] || k}`; if (!G.run.diary.some(e => e.x.endsWith(x))) diary(`${nameOf(by)} ${x}`); };

  // ---------- a call: something comes up in the middle of a layer, and the crew has 25 s to settle it ----------
  // The host owns it: who has voted, the clock, and what the choice does. Everyone else only shows it and sends a hand.
  const callEl = div('kr-call'); callEl.hidden = true;
  const sendCall = () => net.broadcast({ t: 'call', c: G.call && { id: G.call.id, left: Math.max(0, +G.call.left.toFixed(1)), v: G.call.v, fore: G.call.fore } });
  function startCall(id) {
    if (!net.host || G.call || G.over || !G.running) return false; const C = id ? callById(id) : callFor(G.run.seed, G.run.layer); if (!C) return false;
    G.called = true; G.call = { id: C.id, left: CALL_S, v: {}, fore: foreman() }; sendCall(); return true;
  }
  function hostCall(from, m) { const c = G.call; if (!c || !net.players.has(from)) return; c.v[from] = m.i === 1 ? 1 : 0; if ([...net.players.keys()].every(id => c.v[id] != null)) endCall(); else sendCall(); }
  function endCall() {
    const c = G.call; if (!c) return; G.call = null; const C = callById(c.id), n = [0, 1].map(i => Object.entries(c.v).filter(([id, v]) => v === i && net.players.has(id)).reduce((a, [id]) => a + 1 + modOf(id).vote, 0)), pick = tally(n, c.v[c.fore], C.idle), o = C.opts[pick], R = G.rig;
    for (const [k, d] of Object.entries(o.rig || {})) R[k] = k === 'ore' ? Math.max(0, Math.round(R[k] + d)) : Math.max(k === 'hull' ? 0.05 : 0, Math.min(1, R[k] + d));
    if (o.end && G.fin) { G.fin.end = o.end; sendFin(); }
    sendRig(); if (o.mood) moodBy(o.mood); if (o.raid) { G.dir.t = 0; G.calmT = 0; } if (o.calm) G.calmT = Math.max(G.calmT || 0, o.calm);
    net.broadcast({ t: 'called', id: c.id, pick, n }); diary(n[0] + n[1] ? `Vote, ${C.title.toLowerCase()}: ${o.name} (${n[pick]} to ${n[1 - pick]})` : `${C.title}: nobody put a hand up, so it was "${o.name}"`);
  }
  function paintCall() {
    const c = G.callC, C = c && callById(c.id); callEl.hidden = !C; if (!C) return; const me = c.v[net.myId], touch = input.device === 'touch';
    callEl.innerHTML = `<div class="kr-call-h"><b>CREW VOTE</b> ${esc(C.title)}<i></i></div><p>${esc(say(C.text))}</p><div class="kr-call-o">${C.opts.map((o, i) => `<button data-i="${i}" class="${me === i ? 'on' : ''}">${touch ? '' : input.glyph(i ? 'nay' : 'aye')}<b>${esc(o.name)}</b><small>${esc(say(o.does))}</small><span>${[...net.players.values()].filter(p => c.v[p.id] === i).map(p => `<u style="background:#${p.color.toString(16).padStart(6, '0')}"${p.id === c.fore ? ' class="f"' : ''}></u>`).join('')}</span></button>`).join('')}</div>`;
    for (const b of callEl.querySelectorAll('button')) b.onclick = () => castCall(+b.dataset.i);
    G.callLeft = -1;
  }
  const castCall = i => { if (G.callC && G.callC.v[net.myId] !== i) { net.send({ t: 'hand', i }); sfx('click', 0.5); } };
  function gotCall(m) { const fresh = m.c && (!G.callC || G.callC.id !== m.c.id); G.callC = m.c ? { ...m.c, v: m.c.v || {}, at: G.t } : null; paintCall(); if (fresh) { sfx('ding', 0.5, 0.7); setTimeout(() => sfx('ding', 0.5, 0.7), 260); } }
  function gotCalled(m) {
    G.callC = null; paintCall(); const C = callById(m.id), o = C && C.opts[m.pick === 1 ? 1 : 0]; if (!o) return;
    feed(`The crew voted · ${esc(C.title)}: <b>${esc(o.name)}</b>${Array.isArray(m.n) ? ` · ${m.n[m.pick] | 0} to ${m.n[1 - m.pick] | 0}` : ''}<br><small>${esc(say(o.does))}</small>`); sfx('ding', 0.4);
  }
  G.startCall = id => startCall(id); G.endCall = () => endCall();

  // ---------- personal moments: one for each of the seven, put to whoever plays them and to nobody else ----------
  // A miner's own machine notices when its character's moment has come (WHEN, below) and asks; the host says yes once a
  // descent for each character, and does what the choice says. The rest of the crew only hears what that character says of it.
  const momEl = div('kr-cast kr-moment'); momEl.hidden = true;
  function hostMoment(from) {
    const who = G.cast[from]; if (!who || !MOMENTS[who] || G.run.flags[who] != null || G.over || G.t - (G.momAsk[who] || -999) < 20) return;
    G.momAsk[who] = G.t; if (from === net.myId) openMoment(who); else net.sendTo(from, { t: 'moment', who });
  }
  function hostChose(from, m) {
    const who = G.cast[from], M = MOMENTS[who]; if (!M || G.run.flags[who] != null || G.momAsk[who] == null) return;
    const i = m.i === 1 ? 1 : 0, o = M.opts[i], R = G.rig; G.run.flags = { ...G.run.flags, [who]: i };
    for (const [k, d] of Object.entries(o.rig || {})) R[k] = k === 'ore' ? Math.max(0, Math.round(R[k] + d)) : Math.max(k === 'hull' ? 0.05 : 0, Math.min(1, R[k] + d));
    if (o.rig) sendRig(); if (o.mood) moodBy(o.mood); sendStory(); if (o.diary) diary(o.diary); bark(from, 'own', true, i);
    G.run.sk = givePoints(G.run.sk, MOMENT_P, who); net.broadcast({ t: 'sk', sk: G.run.sk, why: 1 }); // (and it is worth a skill point)
  }
  function openMoment(who) {
    const M = MOMENTS[who], c = crewById(who); if (!M || G.momOpen || G.dead || G.over) return; openLocker(false); openCast(false); openBook(false); hub.toggle(false);
    G.momOpen = who; momEl.hidden = false; G.menuT = G.t + 0.3; sfx('ding', 0.4, 0.6);
    momEl.innerHTML = `<div class="kr-cast-in"><div class="kr-mom-h"><img src="${portrait(who)}" alt=""><div><b>${esc(c.name)}</b><small>${esc(M.title)} · only you can see this</small></div></div>${M.text.map(t => `<p>${esc(say(t))}</p>`).join('')}<div class="kr-cv-o">${M.opts.map((o, i) => `<button data-i="${i}"${i ? '' : ' data-default'}><b>${esc(o.name)}</b><small>${esc(say(o.does))}</small></button>`).join('')}</div><div class="kr-locker-f"><button class="kr-later">Not now</button></div></div>`;
    for (const b of momEl.querySelectorAll('[data-i]')) b.onclick = () => { net.send({ t: 'chose', i: +b.dataset.i }); closeMoment(); };
    momEl.querySelector('.kr-later').onclick = () => closeMoment(); input.menu(momEl);
  }
  function closeMoment() { if (!G.momOpen) return; G.momOpen = null; momEl.hidden = true; momEl.innerHTML = ''; G.menuT = G.t + 0.3; G.momWait = G.t + 60; G.momHold = 0; input.menu(null); }
  momEl.addEventListener('nk-back', () => closeMoment());
  G.askMoment = () => net.send({ t: 'moment' });

  // ---------- skills: what each of the seven has learned this descent (see skills.js) ----------
  // The host keeps the points and the skills and sends them whole on every change. Everyone works the numbers out from
  // them: G.my (mine), modOf(id) (that miner's) and G.tm (what the characters being played bring the whole crew).
  const skEl = div('kr-cast kr-skills'); skEl.hidden = true;
  const modOf = id => G.mods.get(id) || NONE;
  const ammoCap = () => { const a = fullAmmo(); a.charge += G.my.charges; a.foam += G.my.foam; a.flare += G.my.flares; a.pod += G.my.pods; a.cryo += G.my.cryo; a.kit += G.my.kits; return a; };
  function refreshMods() {
    const sk = G.run ? G.run.sk : null, ms = G.run ? G.run.ms : null, rl = G.run ? G.run.rl : null;
    G.mods = new Map(); for (const id in G.cast) G.mods.set(id, statsOf(G.cast[id], sk, ms, rl));
    const tr = G.run ? G.run.traits || [] : []; if (tr.includes('feverish')) for (const o of G.mods.values()) o.heat *= TR.heat; // (the planet's traits: planet.js)
    for (const o of G.mods.values()) { if (tr.includes('starving')) o.air *= DEEP.air; if (tr.includes('dark')) o.lamp *= DEEP.lamp; } // (a Deeper descent's nastier ones: deeper.js)
    G.my = modOf(net.myId); G.tm = teamOf(Object.keys(G.cast).filter(id => net.players.has(id)).map(id => G.cast[id]), sk);
    if (tr.includes('feverish')) G.tm.rigHeat *= TR.rigHeat; if (tr.includes('hungry')) G.tm.raid *= TR.raid; if (tr.includes('swarming')) G.tm.raid *= DEEP.swarm; G.tm.raid *= DEEP.raid[(G.run && G.run.deep) || 0]; if (G.bio && G.bio.heat) { G.tm.rigHeat *= G.bio.heat; for (const o of G.mods.values()) o.heat *= 1 + (G.bio.heat - 1) / 2; } // (a hot layer: the Kiln)
    // a bigger belt fills up as it is learned
    if (G.ammo) { const cap = ammoCap(), was = G.cap || cap; for (const k in cap) if (cap[k] > was[k]) G.ammo[k] += cap[k] - was[k]; else if (G.ammo[k] > cap[k]) G.ammo[k] = cap[k]; G.cap = cap; G.beltSig = ''; }
    const tb = document.querySelector('#nk-touch [data-act="skill"]'); if (tb) { tb.hidden = !G.my.act; if (G.my.act) tb.textContent = ACTS[G.my.act].name.toUpperCase(); } // (on a phone the button is only there once there is a move to make, and it is named for the move)
    if (G.skOpen) paintSkills(); if (camp.open) camp.repaint(); if (G.running && G.bmode >= 0) paintBuild(); if (G.running) paintBelt();
  }
  const sendSkills = (by, id) => net.broadcast({ t: 'sk', sk: G.run.sk, by, id });
  // ---------- the team tutorial (src/kr/tutorial.js): POOP's briefing, and the first shift's list ----------
  // The host keeps the list (G.run.tut, a bit for each job) and counts what the crew does toward it: only on the first
  // layer, and in tests only once a test asks (KR.tutOn). Done in full, every one of the seven gets a skill point.
  const shiftEl = div('kr-shift'); shiftEl.hidden = true; { const st = document.querySelector('.kr-strip'); if (st) st.appendChild(shiftEl); }
  function tutDo(k, by, n = 1) {
    if (!net.host || G.over || G.run.layer || (TEST && !G.tutOn)) return; const i = JOB[k]; if (i == null || G.run.tut >> i & 1) return;
    G.tutC = G.tutC || {}; G.tutC[k] = (G.tutC[k] || 0) + n; if (G.tutC[k] < JOBS[i].n) return;
    G.run.tut |= 1 << i; const all = G.run.tut === TUT_ALL;
    net.broadcast({ t: 'tut', v: G.run.tut, i, by });
    if (all) { G.run.sk = givePoints(G.run.sk, TUT_P); sendSkills(); poop('shiftDone', by, true); diary('The crew got through POOP\'s first shift list'); }
  }
  function gotTut(m) {
    G.run.tut = cleanTut(m.v); paintShift();
    if (m.i >= 0 && JOBS[m.i] && !TEST) { sfx('click', 0.5); if (G.run.tut === TUT_ALL) feed(`<b>First shift done.</b> Everyone gets ${TUT_P === 1 ? 'a skill point' : TUT_P + ' skill points'}`); else if (m.by && net.players.has(m.by)) feed(`First shift · <b>${esc(nameOf(m.by))}</b>: ${JOBS[m.i].text(a => input.glyph(a))}`); }
    if (G.run.tut === TUT_ALL) G.shiftGone = G.t + 8;
  }
  // the list in the corner, under the wrist screen: on the first layer until it has been done a little while
  const SHIFT_N = 3; // jobs shown at once on the first shift's list
  function paintShift() {
    const on = G.running && !G.run.layer && !(G.run.tut === TUT_ALL && G.t > (G.shiftGone || 0)) && !G.shiftOff;
    if (!on) { shiftEl.hidden = true; return; }
    const reading = (G.reading || []).filter(id => id !== net.myId && net.players.has(id)).map(nameOf);
    const key = G.run.tut + '|' + input.device + '|' + reading.join(','); shiftEl.hidden = false; if (shiftEl._k === key) return; shiftEl._k = key;
    const g = a => input.glyph(a);
    // (only the next few jobs: a long list is a wall of text, and the count says how far the crew has got)
    shiftEl.innerHTML = `<p class="h">FIRST SHIFT <small>${doneN(G.run.tut)}/${JOBS.length} · anyone can do any job</small></p>` + JOBS.map((J, i) => [J, i]).filter(([, i]) => !(G.run.tut >> i & 1)).slice(0, SHIFT_N).map(([J]) => `<p><i>&#9675;</i> ${J.text(g)}</p>`).join('') + (reading.length ? `<p class="r">Reading the briefing: ${reading.map(esc).join(', ')}</p>` : '');
  }
  G.tutDo = tutDo; // (test hook: the host's count)

  // the briefing: pages POOP reads to a miner. It opens by itself after the opening, once for a browser that has not seen it
  const briefEl = div('kr-cast kr-brief'); briefEl.hidden = true;
  function paintBrief() {
    const P = briefPages(a => input.glyph(a), input.device), n = Math.max(0, Math.min(P.length - 1, G.briefP | 0)), pg = P[n];
    briefEl.innerHTML = `<div class="kr-cast-in"><div class="kr-hub-h">POOP'S BRIEFING <small>${n + 1} of ${P.length}</small></div><h3>${pg.h}</h3>${pg.p.map(t => `<p>${t}</p>`).join('')}<div class="kr-brief-d">${P.map((_, i) => `<i class="${i === n ? 'on' : ''}"></i>`).join('')}</div><div class="kr-locker-f"><button class="kr-skip">Skip</button>${n ? '<button class="kr-back">Back</button>' : ''}<button class="kr-close kr-next" data-default>${n === P.length - 1 ? 'Got it' : 'Next'}</button></div></div>`;
    briefEl.querySelector('.kr-next').onclick = () => { if (n >= P.length - 1) openBrief(false); else { G.briefP = n + 1; sfx('click', 0.4); paintBrief(); input.menu(briefEl); } };
    const bk = briefEl.querySelector('.kr-back'); if (bk) bk.onclick = () => { G.briefP = n - 1; sfx('click', 0.4); paintBrief(); input.menu(briefEl); };
    briefEl.querySelector('.kr-skip').onclick = () => openBrief(false);
  }
  briefEl.addEventListener('nk-back', () => openBrief(false));
  function openBrief(on) {
    if (on === !!G.briefOpen) return; if (on) { openLocker(false); openCast(false); openBook(false); hub.toggle(false); }
    G.briefOpen = on; briefEl.hidden = !on; G.menuT = G.t + 0.3;
    if (on) { G.briefP = 0; G.briefDev = input.device; paintBrief(); input.menu(briefEl); } else { input.menu(null); sfx('click', 0.4); if (!TEST) keepLS('kr-brief', '1'); }
    if (G.running) net.send({ t: 'brief', on: on ? 1 : 0 });
  }
  // host: who is reading it, for everyone's list
  function hostBrief(from, m) { const R = new Set((G.reading || []).filter(id => net.players.has(id))); if (m.on) R.add(from); else R.delete(from); G.reading = [...R]; net.broadcast({ t: 'reading', ids: G.reading }); }
  G.openBrief = openBrief;
  G.spawnRelic = (r, x, y) => { const E = spawnEnt('relic', x, y); E.rl = r; return E.id; }; // (test hooks)

  // ---------- relics (src/kr/relics.js): one strange power each, held by a character for the rest of the descent ----------
  const nearRelic = () => { if (G.over || G.dead || !G.me) return null; const B = G.me; let best = null, bd = 1e9; for (const E of G.ents.values()) if (E.k === 'relic' && Math.abs(B.x - E.x) < 18 && Math.abs(B.y - 10 - E.y) < 22) { const d = Math.abs(B.x - E.x); if (d < bd) { bd = d; best = E; } } if (best && !net.host) best.rl = RELIC_IDS[best.f | 0]; return best; }; // (the nearest, when two lie together)
  // host: a miner takes a relic. Their character holds it from now on; one they held before is left where this one lay
  function hostRelic(from, m) {
    const E = G.ents.get(m.id), s = posOf(from), c = G.cast[from]; if (!E || E.k !== 'relic' || !RELICS[E.rl] || !s || !c || G.over) return;
    if (Math.hypot(E.x - s.x, E.y - (s.y - 10)) > 40) return;
    const old = G.run.rl[c], r = E.rl; G.ents.delete(E.id);
    if (old && old !== r) { const N = spawnEnt('relic', E.x, E.y - 2); N.rl = old; }
    G.run.rl = cleanRelics({ ...G.run.rl, [c]: r });
    net.broadcast({ t: 'rl', rl: G.run.rl, by: from, r, old: old || '' });
    poop('relic', from, true); diary(`${nameOf(from)} took the ${RELICS[r].name} from an old vault`);
  }
  function gotRelics(m) {
    G.run.rl = cleanRelics(m.rl); refreshMods();
    const R = RELICS[m.r]; if (!R || !m.by) return; sfx('ding', 0.5);
    if (m.by === net.myId) feed(`<b>${esc(R.name)}</b>: ${esc(R.does.toLowerCase())}. Yours for the descent${RELICS[m.old] ? ` (you left the ${esc(RELICS[m.old].name)})` : ''}`);
    else if (net.players.has(m.by)) feed(`<b>${esc(nameOf(m.by))}</b> took the <b>${esc(R.name)}</b>: ${esc(R.does.toLowerCase())}`);
  }
  // on the plinth it bobs and glows its colour, and now and then gives off a mote
  function drawRelic(E) {
    const i = Math.max(0, net.host ? RELIC_IDS.indexOf(E.rl) : E.f | 0), R = RELICS[RELIC_IDS[i]], bob = Math.sin(G.t * 2.2 + E.id) * 1.5;
    view.sprite(E.x - 5, E.y - 7 + bob, SP.relic[i]);
    const c = R ? [1, 3, 5].map(k => parseInt(R.col[0].slice(k, k + 2), 16) / 255) : [1, 1, 1];
    view.light(E.x, E.y - 3, 4 + Math.sin(G.t * 3) * 0.6, c, 0.55);
    if (Math.random() < 0.05) part(E.x + (Math.random() - 0.5) * 8, E.y - 2, (Math.random() - 0.5) * 8, -14 - Math.random() * 10, c, { t: 0.9, g: -6, gl: true });
  }

  // host: a miner spends a point of the character they are playing
  function hostSkill(from, m) {
    const c = G.cast[from]; if (!c || !net.players.has(from) || cantBuy(G.run.sk, c, m.id)) return;
    const v = G.run.sk[c]; G.run.sk = { ...G.run.sk, [c]: { p: v.p - 1, got: [...v.got, m.id] } }; sendSkills(from, m.id); tutDo('skill', from);
    if (G.campS && G.carry) keepSave(''); // (bought at the camp table: the save on the table has it)
  }
  function gotSkills(m) {
    G.run.sk = cleanSkills(m.sk); refreshMods(); const s = m.id && skillById(m.id);
    if (s && m.by === net.myId) { sfx('ding', 0.5); feed(`Learned <b>${esc(s.name)}</b>: ${esc(s.does)}`); }
    else if (s && m.by && net.players.has(m.by) && !TEST) feed(`<b>${esc(nameOf(m.by))}</b> learned ${esc(s.name)}`);
    else if (!m.by && m.why && G.run.sk[G.iAm] && G.run.sk[G.iAm].p > 0 && !TEST) feed(`<b>A skill point.</b> Pause, then Skills`);
  }
  // ---------- team combos: two different miners' work meeting in one place (see combos.js) ----------
  // host: has one happened? True only when a and b are two different miners of the crew, and only then does the caller give the bonus
  function combo(k, a, b, x, y) {
    if (!COMBOS[k] || a == null || b == null || a === b || !net.players.has(a) || !net.players.has(b) || G.over) return false;
    const n = (G.run.combos[k] || 0) + 1; G.run.combos = { ...G.run.combos, [k]: n };
    net.broadcast({ t: 'combo', k, a, b, x: r1(x), y: r1(y), n });
    if (n === 1) { diary(`${whoOf(a).name} and ${whoOf(b).name} pulled off a ${COMBOS[k].name.toLowerCase()}.`); poop('combo', b, true); }
    return true;
  }
  // host: a creature stuck in one miner's foam and hurt by another's anything is a sitting duck: double harm while the foam holds
  const duckMul = (E, by) => { if (!(E.foam > 0) || E.foamBy == null || by == null || E.foamBy === by) return 1; if (!E.duck) E.duck = combo('duck', E.foamBy, by, E.x, E.y) ? 1 : -1; return E.duck === 1 ? 2 : 1; };
  // everyone: the callout where it happened, and a line in the feed for the two who did it (and for all, the first time)
  const popEl = div('kr-pops'); G.pops = [];
  function gotCombo(m) {
    const C = COMBOS[m.k]; if (!C || !isFinite(m.x) || !isFinite(m.y)) return; G.run.combos = cleanCombos({ ...G.run.combos, [m.k]: m.n });
    const mine = m.a === net.myId || m.b === net.myId, el = div('kr-pop', popEl); el.textContent = C.name.toUpperCase() + '!'; G.pops.push({ el, x: m.x, y: m.y - 22, t: 1.6 });
    ring(m.x, m.y, 60, [1, 0.85, 0.3], 26); dingAt(m.x, m.y, mine ? 0.9 : 0.5, 1.35); if (mine) input.rumble(0.6, 0.6, 180);
    if (mine || m.n === 1) feed(`<b>COMBO: ${esc(C.name)}.</b> ${esc(nameOf(m.a))} + ${esc(nameOf(m.b))}${m.n === 1 ? ` · ${esc(C.bonus)}` : ''}`);
    if (G.bookOpen) paintBook();
  }
  // a boulder somebody kicked or swung, still at speed, hits whatever is alive in its way (one that only fell on something is no attack)
  function boulderHits(E) {
    // (fast at the start of the frame or at its end: on a slow frame a boulder can pass a creature and hit the wall behind it, and the wall
    // has slowed or stopped it before this looks along where it went)
    const was = E.fast; E.fast = Math.abs(E.vx) + Math.abs(E.vy) > 170;
    if (!was && !E.fast) { if (!E.vx && !E.vy) { E.kicked = null; E.swing = 0; } return; }
    const mul = E.swing ? 2 : 1, Q = queenOf();
    if (Q && Math.hypot(Math.max(0, Math.abs(E.x - Q.x) - 27), E.y - Q.y) < Q.r + E.r + 3) { queenHit(Q, E.kicked, 4 * mul, 'rock'); E.kicked = null; E.swing = 0; E.fast = false; E.vx *= -0.3; E.vy = -90; return; }
    for (const o of [...G.ents.values()]) {
      if (!CRITTER[o.k] || o.k === 'queen' || (o.rockT || 0) > G.t || segDist(o.x, o.y, E.lx ?? E.x, E.ly ?? E.y, E.x, E.y) > o.r + E.r + 2) continue; // (along the whole of the frame's flight: a slow frame is longer than a rock-eater is wide)
      o.rockT = G.t + 0.5; const by = E.kicked;
      if (o.shell > 0) crack(o, by); // (a boulder is heavy enough for a glass shell)
      else { o.hp -= 4 * mul * duckMul(o, by); if (o.hp < 1e-6) killCritter(o, by, 'rock'); else { o.vx = E.vx * 0.5; o.vy = -120; if (o.k === 'eater' || o.k === 'crawler') { o.st = 2; o.t = 1.5; } net.broadcast({ t: 'fx', k: 'hitc', x: r1(o.x), y: r1(o.y), c: o.k }); } }
      E.vx *= 0.6; // it ploughs on, slower
    }
  }

  // ---------- tool mastery: a tool that is used gets better, for that character, for the rest of the descent (see mastery.js) ----------
  // host: a use that did something. The count goes to everyone at once when it makes a rank, and now and then besides (so the belt can show how far along it is)
  function useTool(from, k, n = 1) {
    tutDo(k === 'pick' ? 'burn' : 'tool', from, k === 'pick' ? n : 1);
    const c = G.cast[from], T = MASTER[k], v = c && G.run.ms[c]; if (!T || !v || G.over || (TEST && !G.msOn)) return; // (in tests nothing is counted until a test asks: KR.msOn)
    const was = v[k] || 0; if (was >= T.at[2]) return;
    v[k] = Math.min(T.at[2], was + n); G.msDirty = true;
    const r = rankOf(k, v[k]); if (r > rankOf(k, was)) { sendMastery(from, k, r); if (r === 3) { diary(`${whoOf(from).name} mastered the ${TOOLS[k].name.toLowerCase()}.`); poop('master', from, true); } }
  }
  function sendMastery(by, k, r) { G.msDirty = false; G.msT = G.t + 6; net.broadcast({ t: 'ms', ms: G.run.ms, by, k, r }); }
  function gotMastery(m) {
    G.run.ms = cleanMastery(m.ms); refreshMods(); const T = MASTER[m.k], s = T && m.r >= 1 && m.r <= 3 && T.mods[m.r - 1]; if (G.lockerOpen) paintLocker();
    if (s && m.by === net.myId) { sfx('ding', 0.5); feed(`<b>${esc(TOOLS[m.k].name)} ${RANK[m.r]}: ${esc(s.name)}.</b> ${esc(s.does)}`); }
    else if (s && m.by && net.players.has(m.by) && !TEST) feed(`<b>${esc(nameOf(m.by))}</b>: ${esc(TOOLS[m.k].name.toLowerCase())} ${RANK[m.r]}`);
  }
  const myUses = id => { const v = G.run && G.run.ms[G.cast[net.myId]]; return v ? v[id] || 0 : 0; };
  G.masterTo = (k, r, c) => { const v = G.run.ms[c || G.cast[net.myId]]; if (!v || !MASTER[k]) return; v[k] = r > 0 ? MASTER[k].at[r - 1] : 0; sendMastery(null, k, 0); }; // (test hook, host)
  G.useTool = useTool;
  function paintSkills() {
    const c = G.cast[net.myId], C = crewById(c), v = G.run.sk[c], T = TREES[c]; if (!C || !v || !T) return;
    if (skEl.dataset.c !== c) { // built once for whoever I am: the buttons stay, so a controller's focus does too
      skEl.dataset.c = c;
      skEl.innerHTML = `<div class="kr-cast-in"><div class="kr-mom-h"><img alt="" src="${portrait(c)}"><div><b>${esc(C.full)} <i style="color:${C.col}">${esc(C.role)}</i></b><small class="kr-sk-p"></small></div></div><div class="kr-sk-g">${T.map(b => `<div class="kr-sk-b"><h4>${esc(b.name)}</h4>${b.skills.map(k => `<button class="kr-sk" data-id="${k.id}"><b>${esc(k.name)}</b><em></em><small>${esc(k.does)}</small></button>`).join('')}</div>`).join('')}</div><div class="kr-locker-f"><span class="kr-sk-why"></span><button class="kr-close" data-default>Done</button></div></div>`;
      for (const b of skEl.querySelectorAll('.kr-sk')) b.onclick = () => { const why = cantBuy(G.run.sk, G.cast[net.myId], b.dataset.id); if (why) { sfx('buzz', 0.3); skEl.querySelector('.kr-sk-why').textContent = why === 'Got it' ? '' : why; } else { skEl.querySelector('.kr-sk-why').textContent = ''; net.send({ t: 'skill', id: b.dataset.id }); } };
      skEl.querySelector('.kr-close').onclick = () => openSkills(false);
    }
    skEl.querySelector('.kr-sk-p').innerHTML = `${v.p ? `<b class="kr-sk-n">${v.p}</b> point${v.p === 1 ? '' : 's'} to spend` : 'No points to spend'} · a branch is learned top to bottom · two more points at every camp night · it all goes when the descent does${G.my.act ? ` · ${input.glyph('skill')} ${esc(ACTS[G.my.act].name)}` : ''}`;
    for (const b of skEl.querySelectorAll('.kr-sk')) { const got = v.got.includes(b.dataset.id), can = !got && !cantBuy(G.run.sk, c, b.dataset.id); b.classList.toggle('got', got); b.classList.toggle('can', can); b.querySelector('em').textContent = got ? 'LEARNED' : can ? '1 POINT' : ''; }
  }
  function openSkills(on) {
    if (on === !!G.skOpen) return; if (on) { openLocker(false); openCast(false); openBook(false); hub.toggle(false); }
    G.skOpen = on; skEl.hidden = !on; G.menuT = G.t + 0.3;
    if (on) { paintSkills(); input.menu(skEl); } else if (camp.open) camp.focus(); else { input.menu(null); sfx('click', 0.4); }
  }
  skEl.addEventListener('nk-back', () => openSkills(false));
  G.openSkills = openSkills; G.buySkill = id => net.send({ t: 'skill', id }); G.givePoints = (n, c) => { G.run.sk = givePoints(G.run.sk, n, c); sendSkills(); }; // (test hooks)

  // ---------- the special moves: one a character, once its skill is learned, on the skill button ----------
  // The miner's machine checks the clock and asks ({ t: 'act' }); the host checks again, does what the move does to the
  // world and tells everyone ({ t: 'act', ... }), and each machine does what it does to its own miner.
  const actCd = (sk = G.my) => { const A = ACTS[sk.act]; return !A ? 0 : A.cd * (sk.act === 'patch' && sk.patch3 ? 0.5 : sk.act === 'sonar' && sk.sonar2 ? 0.5 : 1); };
  function useAct() {
    const a = G.my.act, B = G.me; if (!a || G.dead || G.over) return;
    if (G.t < G.actT) { sfx('buzz', 0.3); feed(`${ACTS[a].name}: ready in ${Math.ceil(G.actT - G.t)} s`); return; }
    if (a === 'stomp' && !B.ground) { sfx('buzz', 0.3); return; }
    if (a === 'overclock' && !RIG.insideRig(G.rig, B.x, B.y - 13)) { sfx('buzz', 0.3); feed('Overclock: only from aboard the Rig'); return; }
    G.actT = G.t + actCd(); net.send({ t: 'act', a, g: Math.round(G.aim * 100) / 100 });
  }
  function hostAct(from, m) {
    const sk = modOf(from), a = sk.act, A = ACTS[a], s = posOf(from); if (G.over || !A || m.a !== a || !s || G.t < (G.actAt[from + a] || 0)) return;
    const x = s.x, y = s.y - 13, R = G.rig, out = { t: 'act', a, by: from, x: r1(x), y: r1(y) };
    const near = r => [...G.players.keys()].filter(id => { const q = posOf(id); return q && Math.hypot(q.x - x, q.y - 13 - y) < r; });
    const alive = r => [...G.ents.values()].filter(E => CRITTER[E.k] && Math.hypot(E.x - x, E.y - y) < r);
    switch (a) {
      case 'rally': out.ids = near(A.r); for (const id of out.ids) G.rally[id] = G.t + A.s; out.heal = sk.rally2 ? 1 : 0; noise(x, y, 240); break;
      case 'stomp': { // everything alive nearby is knocked silly; with Aftershock, glass shells crack
        const r = A.r * (sk.stomp2 ? 1.5 : 1); out.r = r; let n = 0;
        for (const E of alive(r)) { n++; if (E.k === 'queen') { queenHit(E, from, 0, 'stomp'); continue; } if (E.shell > 0) { if (sk.stomp2) crack(E, from); else { E.st = 2; E.t = A.s; E.vy = -110; } } else if (E.k === 'eater' || E.k === 'crawler') { E.st = 2; E.t = A.s * sk.stun; E.stunBy = from; E.stunT = G.t + E.t; E.vy = -110; } else if (E.k !== 'walker' || E.st === 0) { E.t = A.s * sk.stun; E.vy = -100; } }
        out.n = n; noise(x, y, 300); break;
      }
      case 'overclock': if (!RIG.insideRig(R, s.x, s.y - 13) || R.dead) return; G.ocT = G.t + A.s; out.s = A.s; break;
      case 'sonar': out.r = A.r * (sk.sonar2 ? 1.5 : 1); out.s = A.s; out.deep = sk.sonar2 ? 1 : 0; break;
      case 'patch': out.ids = near(A.r); out.amt = sk.patch2 ? 0.5 : 0.34; out.air = sk.patch2 ? 1 : 0; break;
      case 'bigone': { // a satchel: thrown like a charge, a longer fuse, nearly twice the hole
        if (!isFinite(m.g)) return; const ax = Math.cos(m.g), ay = Math.sin(m.g); let d = 0; while (d + 3 <= 10 && !solidPx(G.w, x + ax * (d + 3), y + ay * (d + 3))) d += 3;
        const E = spawnEnt('charge', x + ax * d, y + ay * d, ax * 250 * sk.toss, ay * 250 * sk.toss - 70); E.fuse = 3.2; E.by = from; E.big = 1; break;
      }
      case 'hush': { // whatever was hunting forgets why; whatever was chewing lets go
        let n = 0;
        for (const E of alive(A.r)) { n++; if (E.k === 'queen') { if (E.st === 1 || E.st === 2) { E.st = 1; E.rest = Math.min(3, A.s); } continue; } if (E.k === 'crawler') { E.alert = 0; if (E.st === 1 || E.st === 3) { E.st = 3; E.t = 0.4; } } else if (E.k === 'eater') { E.st = 2; E.t = A.s; } else if (E.k !== 'walker' || E.st === 0) E.t = A.s; else { E.st = 0; E.t = A.s; } }
        out.n = n; out.r = A.r; if (n) moodBy(0.02); break;
      }
    }
    G.actAt[from + a] = G.t + actCd(sk) * 0.9; net.broadcast(out);
  }
  const ring = (x, y, r, c, n = 44) => { for (let k = 0; k < n; k++) { const q = k / n * Math.PI * 2, v = r * 1.6; part(x + Math.cos(q) * 6, y + Math.sin(q) * 6, Math.cos(q) * v, Math.sin(q) * v, c, { t: 0.55, g: 0, gl: true }); } };
  const dingAt = (x, y, gain, rate) => { const d = Math.hypot(x - G.me.x, y - G.me.y); if (d < 520) sfx('ding', gain * (1 - d / 520), rate); };
  function gotAct(m) {
    const A = ACTS[m.a]; if (!A) return; const mine = Array.isArray(m.ids) && m.ids.includes(net.myId), who = net.players.has(m.by) ? `<b>${esc(nameOf(m.by))}</b>` : 'Somebody';
    switch (m.a) {
      case 'rally': ring(m.x, m.y, A.r, [1, 0.75, 0.3]); dingAt(m.x, m.y, 0.6, 0.7); if (mine) { G.rallyT = G.t + A.s; if (m.heal && !G.dead) { G.suit = Math.min(1, G.suit + 0.15); G.tank = 1; } } feed(`${who} rallies the crew${mine ? ': a quarter faster for 12 seconds' : ''}`); break;
      case 'stomp': ring(m.x, m.y + 12, m.r, [0.85, 0.8, 0.7], 30); playAt('punch', m.x, m.y, 0.9, 0.5); if (Math.hypot(G.me.x - m.x, G.me.y - m.y) < 320) G.shake = Math.max(G.shake, 0.9); if (m.by === net.myId) input.rumble(1, 0.8, 220); break;
      case 'overclock': play('field', 0.6, 1.8); feed(`${who} overclocked the drill: ${m.s} seconds`); break;
      case 'sonar': G.sonar = { x: m.x, y: m.y, r: m.r, until: G.t + m.s, deep: !!m.deep, by: m.by }; ring(m.x, m.y, m.r * 0.6, [0.3, 1, 0.9], 60); dingAt(m.x, m.y, 0.5, 1.9); break;
      case 'patch': ring(m.x, m.y, A.r, [0.5, 1, 0.6], 30); playAt('field', m.x, m.y, 0.5, 1.4); if (mine && !G.dead) { G.suit = Math.min(1, G.suit + m.amt); if (m.air) G.tank = 1; if (G.wound.crack || G.wound.leak) mended(m.by !== net.myId ? nameOf(m.by) : ''); else if (m.by !== net.myId) feed(`${who} patched your suit`); } break;
      case 'bigone': playAt('soft', m.x, m.y, 0.6, 0.9); break;
      case 'hush': ring(m.x, m.y, m.r * 0.7, [0.7, 0.5, 1], 50); playAt('field', m.x, m.y, 0.4, 0.6); break;
    }
    if (m.by === net.myId) G.actT = G.t + actCd(); // (the host said yes: the clock starts from now)
  }
  G.useAct = useAct; // (test hook)

  // ---------- the rock heals (host): the holes the crew made close over, sooner and faster the angrier the planet is ----------
  // Nothing grows back on top of a miner, a loose thing, something the crew built (so a lamp or a ladder keeps a tunnel open) or the Rig.
  function healTick(all, at) { // (all, at: a test closing everything within at.r of a spot, however lately it was dug)
    const m = G.run.mood, n = all ? 4000 : Math.round(healRate(m) * (G.run.traits.includes('spiteful') ? DEEP.heal : 1)); if (!n) return 0;
    const rp = RIG.rigPx(G.rig), pts = []; for (const P of G.players.values()) { const q = posOf(P.id); if (q) pts.push(q.x, q.y - 13); }
    const clear = (x, y) => {
      if (at && Math.hypot(x - at.x, y - at.y) > at.r) return false;
      if (x > rp.x - 24 && x < rp.x + rp.w + 24 && y > rp.y - 24 && y < rp.y + rp.h + 40) return false;
      for (let k = 0; k < pts.length; k += 2) if (Math.abs(pts[k] - x) < 44 && Math.abs(pts[k + 1] - y) < 44) return false;
      for (const T of G.things.values()) if (Math.abs(T.x - x) < 28 && Math.abs(T.y - y) < 44) return false;
      for (const E of G.ents.values()) if (Math.abs(E.x - x) < 12 && Math.abs(E.y - y) < 12) return false;
      return true;
    };
    const got = heal(G.w, n, all ? Infinity : G.t - healAfter(m), clear); if (got.n) net.broadcast({ t: 'fx', k: 'heal', x: r1(got.x), y: r1(got.y) }, { fast: true });
    return got.n;
  }
  G.healNow = (x, y, r) => healTick(true, x == null ? null : { x, y, r });

  // ---------- the log book: every recording this browser's crews have found ----------
  const bookEl = div('kr-cast kr-book'); bookEl.hidden = true;
  function paintBook(sel = G.bookSel) {
    const have = new Set([...readBook(), ...G.run.logs]); if (sel == null || !have.has(sel)) sel = [...have].sort((a, b) => a - b)[0]; G.bookSel = sel; const tab = G.bookTab === 'diary' ? 'diary' : G.bookTab === 'combos' ? 'combos' : 'rec';
    const text = sel == null ? '<p class="h">Nothing yet.</p><p>Earlier crews left recordings down here, two to a layer. Find one and play it back.</p>' : logLines(sel).map((t, k) => `<p${k ? '' : ' class="h"'}>${esc(say(t))}</p>`).join('');
    const recs = `<div class="kr-book-b"><div class="kr-book-l">${LOGS.map((L, i) => have.has(i) ? `<button data-i="${i}" class="${i === sel ? 'on' : ''}">${esc(L.ship)}<small>${esc(L.when)}</small></button>` : '<button disabled>· · ·<small>not found</small></button>').join('')}</div><div class="kr-book-t">${text}</div></div>`;
    const D = G.run.diary, days = `<div class="kr-book-t kr-diary">${D.length ? D.map((e, k) => `${!k || D[k - 1].l !== e.l ? `<p class="h">${esc(layerName(G.run.seed, e.l, G.run.layers))}</p>` : ''}<p><small>${e.d} m</small> ${esc(say(e.x))}</p>`).join('') : '<p class="h">Nothing worth writing down yet.</p><p>The diary keeps what happens on this descent: who died and how, what was found, how the votes went.</p>'}</div>`;
    const done = COMBO_IDS.filter(k => G.run.combos[k]).length, team = `<div class="kr-book-t kr-combos">${COMBO_IDS.map(k => { const C = COMBOS[k], n = G.run.combos[k] || 0; return `<p class="h">${esc(C.name)} <small class="${n ? 'on' : ''}">${n ? `done ${n} time${n > 1 ? 's' : ''}` : 'not yet'}</small></p><p>${esc(C.how)} <i>${esc(C.bonus)}.</i></p>`; }).join('')}</div>`;
    bookEl.innerHTML = `<div class="kr-cast-in"><div class="kr-hub-h">LOG BOOK <small>${tab === 'rec' ? `${have.size} of ${LOG_N} recordings · found on any descent, by any crew you were in` : tab === 'combos' ? `${done} of ${COMBO_IDS.length} done on this descent · each takes two of you` : 'this descent, as it happened'}</small></div><div class="kr-tabs"><button data-tab="rec" class="${tab === 'rec' ? 'on' : ''}">Recordings</button><button data-tab="diary" class="${tab === 'diary' ? 'on' : ''}">Crew diary</button><button data-tab="combos" class="${tab === 'combos' ? 'on' : ''}">Combos</button></div>${tab === 'rec' ? recs : tab === 'combos' ? team : days}<div class="kr-locker-f"><button class="kr-close" data-default>Done</button></div></div>`;
    for (const b of bookEl.querySelectorAll('[data-i]')) b.onclick = () => { paintBook(+b.dataset.i); input.menu(bookEl); };
    for (const b of bookEl.querySelectorAll('[data-tab]')) b.onclick = () => { G.bookTab = b.dataset.tab; paintBook(); input.menu(bookEl); };
    bookEl.querySelector('.kr-close').onclick = () => openBook(false); if (tab === 'diary') { const d = bookEl.querySelector('.kr-diary'); d.scrollTop = d.scrollHeight; }
  }
  bookEl.addEventListener('nk-back', () => openBook(false));
  function openBook(on) {
    if (on === !!G.bookOpen) return; if (on) { openLocker(false); openCast(false); hub.toggle(false); }
    G.bookOpen = on; bookEl.hidden = !on; G.menuT = G.t + 0.3;
    if (on) { paintBook(); input.menu(bookEl); } else { input.menu(null); sfx('click', 0.4); }
  }
  G.openBook = on => openBook(on);

  // host: one of the crew says something. Each has to draw breath between lines, and most things only get a remark some of the time
  const BARK_P = { ore: 0.18, haul: 0.6, kill: 0.5, hurt: 0.45, mate: 0.8, blast: 0.5, fix: 0.7 }, BARK_OWN = { hurt: 1, back: 1, spores: 1 };
  function bark(id, k, must, pick) {
    if (!net.host || !net.players.has(id)) return false;
    const c = G.cast[id]; if (!c || !barkCount(c, k)) return false;
    if (!must && (G.t - (G.barkAt[id] || -99) < 7 || G.t - G.barkT < 1.5 || Math.random() > (BARK_P[k] ?? 1))) return false;
    G.barkAt[id] = G.t; G.barkT = G.t; net.broadcast({ t: 'bark', id, c, k, i: pick != null ? pick : Math.floor(Math.random() * barkCount(c, k)) }); return true;
  }
  // host: somebody nobody is playing, on the radio from the Rig
  function radio(k, want) {
    const free = CREW.filter(c => !holderOf(c.id) && barkCount(c.id, k)); if (!free.length) return false;
    const c = (want && free.find(x => x.id === want)) || free[Math.floor(Math.random() * free.length)];
    net.broadcast({ t: 'bark', c: c.id, k, i: Math.floor(Math.random() * barkCount(c.id, k)) }); return true;
  }
  // host: one of the miners near a spot says it (the one whose line it most is, if they are there)
  function barkNear(x, y, r, k, fav, must) {
    const near = []; for (const P of G.players.values()) { const q = posOf(P.id); if (q && Math.hypot(q.x - x, q.y - y) < r) near.push(P.id); }
    if (!near.length) return false; const f = near.find(id => G.cast[id] === fav);
    return bark(f || near[Math.floor(Math.random() * near.length)], k, must || !!f);
  }
  // everyone: a bubble over the miner who said it; the radio goes in the feed
  function gotBark(m) {
    const c = crewById(m.c), text = say(barkLine(c.id, String(m.k), m.i)); if (!text) return;
    G.lastBark = { id: m.id || '', c: c.id, k: m.k, text };
    if (!m.id) { feed(`<b style="color:${c.col}">${esc(c.name)}</b> <small>on the radio:</small> ${esc(text)}`); return; }
    for (let k = G.barks.length - 1; k >= 0; k--) if (G.barks[k].id === m.id) { G.barks[k].el.remove(); G.barks.splice(k, 1); }
    const el = div('kr-bark', barkEl); el.textContent = text; el.style.borderColor = c.col; el.hidden = true; G.barks.push({ el, id: m.id, t: 2.4 + text.length * 0.045 });
  }
  G.bark = (id, k) => bark(id, k, true); G.radio = (k, who) => radio(k, who); G.openCast = on => openCast(on); G.pickCrew = c => pickCrew(c);

  // ---------- sounds ----------
  const SND = { mine: 5, punch: 2, soft: 2, glass: 2, metal: 1, metalH: 1, step: 4, bell: 1, pop: 1, poop: 2, boom: 1, slime: 1, field: 1, burn: 2 };
  if (!TEST) {
    const F = { mine: k => `impactMining_00${k}`, punch: k => `impactPunch_heavy_00${k}`, soft: k => `impactSoft_heavy_00${k}`, glass: k => `impactGlass_light_00${k}`, metal: () => 'impactMetal_light_000', metalH: () => 'impactMetal_heavy_000', step: k => `footstep_concrete_00${k}`, bell: () => 'impactBell_heavy_000', pop: () => 'impactGeneric_light_000', poop: k => ['computerNoise_000', 'computerNoise_002'][k], boom: () => 'lowFrequency_explosion_000', slime: () => 'slime_000', field: () => 'forceField_000', burn: k => `burner_00${k}` };
    for (const [k, n] of Object.entries(SND)) for (let i = 0; i < n; i++) loadSound(k + i, `assets/sounds/${F[k](i)}.ogg`).catch(() => { });
    // the menus and the crew's little news: soft recorded sounds in place of the kit's synthesized beeps (a sound file under the same name wins)
    for (const [k, f] of Object.entries({ click: 'tick_002', ding: 'confirmation_002', buzz: 'drop_002', ping: 'pluck_001' })) libSound(k, `kenney-interface/${f}.ogg`).catch(() => { });
  }
  const play = (k, gain = 1, rate = 1) => sfx(k + Math.floor(Math.random() * (SND[k] || 1)), gain, rate * (0.92 + Math.random() * 0.16));
  const playAt = (k, x, y, gain = 1, rate = 1) => { const B = G.me; if (!B) return; const d = Math.hypot(x - B.x, y - B.y); if (d < 420) play(k, gain * (1 - d / 420), rate); };
  const earShot = (x, y) => { const B = G.me; return B ? Math.max(0, 1 - Math.hypot(x - B.x, y - B.y) / 420) : 0; }; // (how loud something there is here, 0 to 1)
  const HIT_SND = { soft: 'soft', rock: 'mine', glass: 'glass', metal: 'metal', flesh: 'slime' };
  const music = TEST ? null : Object.assign(new Audio('assets/music/warped-caves-loop.ogg'), { loop: true });
  const startMusic = () => { if (!music || !G.running) return; music.volume = 0.22 * (G.volume ?? 0.8); music.play().catch(() => { }); };
  for (const ev of ['pointerdown', 'keydown']) addEventListener(ev, () => { if (music && music.paused && G.running) startMusic(); });

  // ---------- the mouse: aiming in a 2D game wants the cursor, not pointer lock ----------
  const mouse = { x: innerWidth / 2, y: innerHeight / 2, seen: false };
  renderer.domElement.addEventListener('mousemove', e => { mouse.x = e.clientX; mouse.y = e.clientY; mouse.seen = true; });

  // ---------- players ----------
  const rowOf = color => Math.max(0, colors.indexOf(color));
  const newStats = () => ({ ore: 0, dug: 0, kicks: 0, deaths: 0, fixes: 0, kills: 0, built: 0 });
  function addPlayer(p) {
    const P = { id: p.id, name: p.name, color: p.color, row: rowOf(p.color), interp: new Interp(110), s: null, tag: null, last: null, line: null };
    if (p.id !== net.myId) { P.tag = div('', tags); P.tag.style.color = '#' + p.color.toString(16).padStart(6, '0'); retag(P); }
    G.players.set(p.id, P); G.stats[p.id] ||= newStats(); return P;
  }
  function dropPlayer(id) { const P = G.players.get(id); if (!P) return; P.tag && P.tag.remove(); G.gone = { id, name: P.name }; /* (for the line that says who left: the roster drops them before that line is written) */ G.players.delete(id); }
  const syncRoster = () => { for (const p of net.players.values()) { const P = G.players.get(p.id); if (!P) addPlayer(p); else if (P.color !== p.color) { P.color = p.color; P.row = rowOf(p.color); } } for (const id of [...G.players.keys()]) if (!net.players.has(id)) dropPlayer(id); };
  const nameOf = id => (net.players.get(id) || G.players.get(id) || {}).name || 'Someone';
  // where the host thinks a miner is (null when they're down)
  const posOf = id => { if (id === net.myId) return G.dead ? null : G.me; const P = G.players.get(id); return P && P.last && !P.last.d ? P.last : null; };

  // ---------- loose things (host simulates; everyone else draws them from snapshots) ----------
  const KIND = { boulder: { r: 7, spr: SP.boulder }, ore: { r: 4, spr: SP.ore, slot: 0 }, shard: { r: 4, spr: SP.shard, slot: 2 }, ice: { r: 4, spr: SP.ice, slot: 1 }, eater: { r: CRITTER.eater.r, frames: CR.eater }, mite: { r: CRITTER.mite.r, frames: CR.mite }, crawler: { r: CRITTER.crawler.r, frames: CR.crawler, bare: CR.crawlerBare }, walker: { r: CRITTER.walker.r, frames: CR.walker }, anti: { r: CRITTER.anti.r, frames: CR.anti }, eel: { r: CRITTER.eel.r, frames: CR.eel }, queen: { r: CRITTER.queen.r, frames: CR.queen }, spore: { r: CLOUD.r }, charge: { r: 4, spr: SP.charge[0] }, foam: { r: 3, spr: SP.foam }, brood: { r: 22, frames: CR.brood }, bulb: { r: 9, frames: CR.bulb } };
  KIND.spike = { r: 4, spr: SP.spike }; KIND.flare = { r: 3 }; KIND.pod = { r: 3 }; // (a fired flare, a lobbed spore pod: the gadgets)
  KIND.turret = { r: CRITTER.turret.r, frames: CR.turret }; KIND.strider = { r: CRITTER.strider.r, frames: CR.strider }; KIND.bolt = { r: 2 }; // the first people's machines, and a turret's bolt
  KIND.hound = { r: CRITTER.hound.r, frames: CR.hound }; KIND.ember = { r: 3 }; // a magma hound, and the embers it leaves where it runs
  KIND.relic = { r: 4, spr: SP.relic[0] }; // a relic on its plinth (relics.js), or where someone left it for another // glass falling from the Glass's last hall (stepSpike)
  const onTop = [], iced = []; // antibodies hanging on a miner, drawn after the miners; creatures in ice, drawn over with it
  KIND.knot = { r: 8, frames: CR.knot }; KIND.heart = { r: 36 }; // the heart's final fight: a nerve knot on the chamber wall, and the heart itself as a thing to hit
  KIND.ward = { r: 22, frames: CR.ward }; KIND.ferry = { r: 13, frames: CR.ferry }; KIND.coil = { r: 11, frames: CR.coil }; // the Ferryman's head, and the coils of its body round the hull (both still: the host puts them where they go)
  const STILL = { brood: 1, bulb: 1, knot: 1, heart: 1, ferry: 1, coil: 1, ward: 1 }; // rooted: nothing moves them, and only stillHit hurts them
  function spawnEnt(k, x, y, vx = 0, vy = 0) { const E = { id: G.entId++, k, x, y, vx, vy, r: KIND[k].r, age: 0 }; if (CRITTER[k]) { initCritter(E, G.rig); const hm = G.run ? DEEP.hp[G.run.deep || 0] * ((G.run.traits || []).includes('savage') ? DEEP.savage : 1) : 1; if (hm !== 1 && E.hp > 0) E.hp *= hm; } G.ents.set(E.id, E); return E; } // (a Deeper descent's creatures are tougher)
  function stepEnt(E, dt) {
    // in steps of 3 px at most. A frame's flight can be longer than a deck or a hull is thick (two grains), and a thing that only looked at
    // where the frame would end went clean through it: a chunk dropped aboard fell through the deck now and then, a boulder at full tilt
    // most times, and a crawler could leap in through the hull
    E.age += dt; const n = Math.max(1, Math.ceil((Math.max(Math.abs(E.vx), Math.abs(E.vy)) + 700 * dt) * dt / 3));
    for (let k = 0; k < n; k++) moveEnt(E, dt / n);
    if (solidPx(G.w, E.x, E.y) && matPx(G.w, E.x, E.y) !== M.METAL) E.y -= CELL; // buried by rubble: work up to the top
  }
  function moveEnt(E, dt) {
    const w = G.w, r = E.r;
    const wet = waterPx(w, E.x, E.y) > 6;
    E.vy = Math.min(E.vy + (wet ? 220 : 700) * dt, wet ? 90 : 600); if (wet) E.vx *= 1 - 2 * dt;
    const nx = E.x + E.vx * dt, side = Math.sign(E.vx) || 1;
    if (solidPx(w, nx + side * r, E.y - 1) || solidPx(w, nx + side * r, E.y - r + 1)) {
      if (E.k === 'boulder' && Math.abs(E.vx) > 150) smash(nx + side * (r + 2), E.y - 1, side, 0, Math.abs(E.vx) / 110);
      E.vx *= -0.35;
    } else E.x = nx;
    const ny = E.y + E.vy * dt;
    if (E.vy > 0 && (solidPx(w, E.x - r + 1, ny + r) || solidPx(w, E.x + r - 1, ny + r))) {
      E.y = Math.floor((ny + r) / CELL) * CELL - r - 0.01;
      if (E.k === 'boulder' && E.vy > 330) smash(E.x, E.y + r + 3, 0, 1, E.vy / 240);
      E.vy = E.vy > 90 ? -E.vy * 0.28 : 0; E.vx *= 1 - (E.k === 'boulder' ? 1.2 : 5) * dt;
    } else if (E.vy < 0 && solidPx(w, E.x, ny - r)) E.vy = 0; else E.y = ny;
    if (Math.abs(E.vx) < 2) E.vx = 0;
  }
  // ---------- creatures (host) ----------
  const critCtx = {
    get w() { return G.w; }, get R() { return G.rig; }, get ents() { return G.ents; }, get crew() { return net.players.size; }, get crit() { return G.bio.crit; }, get mood() { return G.run.mood; }, bodies: [],
    latched: id => { let n = 0; for (const E of G.ents.values()) if (E.k === 'anti' && E.st === 2 && E.on === id) n++; return n; }, latch: () => sendLatch(),
    burst: (E, by) => burst(E, by), swell: E => net.broadcast({ t: 'fx', k: 'swell', x: r1(E.x), y: r1(E.y) }),
    fall: stepEnt, spawn: (k, x, y) => spawnEnt(k, x, y), remove: E => G.ents.delete(E.id), die: (E, how) => killCritter(E, null, how || 'dry'), ember: (x, y) => { spawnEnt('ember', x, y).life = HOUND.ember; },
    say: k => poop(k, null, !G.said[k] && (G.said[k] = true)),
    hurt: (id, a, why, kx) => net.sendTo(id, kx ? { t: 'hurt', a, why, kx } : { t: 'hurt', a, why }),
    fx: m => net.broadcast({ t: 'fx', ...m }), wakeQueen: (E, id) => wakeQueen(E, id), crush: E => queenHit(E, null, 3, 'roof'), slam: (E, dir) => queenSlam(E, dir),
    leap: E => net.broadcast({ t: 'fx', k: 'leap', x: r1(E.x), y: r1(E.y) }),
    inRig: (x, y) => RIG.insideRig(G.rig, x, y), bolt: (E, a) => fireBolt(E, a), strike: (T, dmg) => machineHit(T, dmg),
    // an eater on the hull bites: a new hole where it sits, or more damage through the one it already made
    chew(E) {
      const R = G.rig, p = RIG.rigPx(R), y = E.y - p.y; let b = R.breaches.find(b => b[1] === E.side && Math.abs(b[2] - y) < 30);
      if (b) RIG.gnaw(R); else { b = RIG.breach(R, E.side, y); poop('breach', null, true); }
      net.broadcast({ t: 'fx', k: 'chew', x: r1(E.x - (E.k === 'queen' ? E.side * 38 : 0)), y: r1(E.y), s: E.side, q: E.k === 'queen' ? 1 : 0 }); sendRig();
    },
  };
  const segDist = (px, py, ax, ay, bx, by) => { const dx = bx - ax, dy = by - ay, t = Math.max(0, Math.min(1, ((px - ax) * dx + (py - ay) * dy) / (dx * dx + dy * dy || 1))); return Math.hypot(px - ax - dx * t, py - ay - dy * t); };
  // the hull stops a burner or a boot, except where something has chewed a hole in it
  const hullBlocks = (ax, ay, bx, by) => {
    const R = G.rig, n = Math.ceil(Math.hypot(bx - ax, by - ay) / 3);
    for (let k = 1; k < n; k++) { const x = ax + (bx - ax) * k / n, y = ay + (by - ay) * k / n, m = matPx(G.w, x, y); if (m === M.BED) return true; if (m !== M.METAL) continue; if (!R.breaches.some(b => { const q = RIG.breachPx(R, b); return Math.abs(q.y - y) < 14 && Math.abs(q.x - x) < 22; })) return true; }
    return false;
  };
  // a spore walker goes off: a cloud where it stood, a slap for anyone right on top of it. Whoever set it off gets the kill
  function burst(E, by) {
    if (!G.ents.has(E.id)) return; G.ents.delete(E.id);
    const S = spawnEnt('spore', E.x, E.y - 8); S.life = CLOUD.life;
    net.broadcast({ t: 'fx', k: 'puff', x: r1(E.x), y: r1(E.y) }); noise(E.x, E.y, 120);
    for (const P of G.players.values()) { const q = posOf(P.id); if (q && Math.hypot(q.x - E.x, q.y - 13 - E.y) < 34) net.sendTo(P.id, { t: 'hurt', a: 0.1, why: 'spores' }); }
    if (by != null) { const st = G.stats[by]; st && st.kills++; moodBy(MOOD.pop * modOf(by).sour); }
    if (!G.said.spores) { G.said.spores = true; poop('spores', by, true); }
  }
  // fire is the one thing that clears a cloud
  function burnCloud(E) { if (!G.ents.has(E.id)) return; G.ents.delete(E.id); net.broadcast({ t: 'fx', k: 'burn', x: r1(E.x), y: r1(E.y), r: E.r }); }
  // antibodies latched on: each miner is told how many are hanging on them (it slows them), when that changes
  function sendLatch() {
    const n = {}; for (const E of G.ents.values()) if (E.k === 'anti' && E.st === 2 && E.on != null) n[E.on] = (n[E.on] || 0) + 1;
    const was = G.latchN || (G.latchN = {}); for (const id of new Set([...Object.keys(was), ...Object.keys(n)])) if ((was[id] | 0) !== (n[id] | 0)) { was[id] = n[id] | 0; if (G.players.has(id)) net.sendTo(id, { t: 'latched', n: n[id] | 0 }); }
  }
  // a miner rolled or kicked: whatever is hanging on them is thrown off
  function hostShake(from) {
    let k = 0; for (const E of G.ents.values()) if (E.k === 'anti' && E.st === 2 && E.on === from) { k++; E.st = 3; E.t = 0.6; E.on = null; E.vx = (Math.random() < 0.5 ? -1 : 1) * (120 + Math.random() * 60); E.vy = -150; net.broadcast({ t: 'fx', k: 'hitc', x: r1(E.x), y: r1(E.y), c: 'anti' }); }
    if (k) sendLatch();
  }
  function killCritter(E, by, how) {
    if (E.k === 'walker' && how !== 'cut' && how !== 'boom') return burst(E, by); // and the one thing that kills a walker clean
    G.ents.delete(E.id); net.broadcast({ t: 'fx', k: 'splat', x: r1(E.x), y: r1(E.y), c: E.k }); if (E.k === 'anti') sendLatch();
    if (E.k === 'eater') { for (let n = 0; n < 2; n++) spawnEnt('ore', E.x, E.y, (Math.random() - 0.5) * 120, -80 - Math.random() * 80); } else if (E.k === 'anti') { /* (nothing: it was only ever the planet) */ } else if (E.k === 'hound') { if (how !== 'quench' && how !== 'lava') spawnEnt('ore', E.x, E.y, 0, -90); } else if (E.k === 'crawler') spawnEnt('shard', E.x, E.y, (Math.random() - 0.5) * 120, -90 - Math.random() * 60); else if (E.k === 'turret' || E.k === 'strider') { for (let n = 0; n < 2; n++) spawnEnt('ore', E.x, E.y, (Math.random() - 0.5) * 120, -80 - Math.random() * 80); } else if (Math.random() < 0.35) spawnEnt('ice', E.x, E.y, (Math.random() - 0.5) * 80, -80);
    if (by != null) { const st = G.stats[by]; st && st.kills++; poop('kill', by); bark(by, 'kill'); moodBy(MOOD.kill * modOf(by).sour); firstKill(by, E.k); }
  }
  // what a kind of hit does to an ordinary creature, on top of its own numbers (the guardians and rooted things take the hit as it is).
  // The burner is a digging tool first: it still fights, at about half the jackhammer's rate, so the weapons on the rack are worth carrying.
  // The tuning fork's ring and the arc prod's shock are mostly a stun, but they should sting too
  const VS = { pick: 0.55, ring: 2.5, shock: 1.6 };
  // a burner's beam along a line, or a boot: what it does to any creature in the way
  function hitCritters(by, ax, ay, bx, by2, reach, dmg, vx, vy, stun, kind) {
    let n = 0;
    for (const E of G.ents.values()) {
      if (E.k === 'spore') { if (kind === 'cut' && segDist(E.x, E.y, ax, ay, bx, by2) < E.r * 0.85) burnCloud(E); continue; }
      if (STILL[E.k]) { if ((E.k === 'coil' && E.nx != null ? coilDist(E, ax, ay, bx, by2) : segDist(E.x, E.y, ax, ay, bx, by2)) > E.r + reach) continue; n++; stillHit(E, by, dmg * (modOf(by)['d_' + kind] || 1), kind); continue; }
      if (E.k === 'queen') { if (Math.min(segDist(E.x - 27, E.y, ax, ay, bx, by2), segDist(E.x - 9, E.y - 6, ax, ay, bx, by2), segDist(E.x + 9, E.y - 6, ax, ay, bx, by2), segDist(E.x + 27, E.y, ax, ay, bx, by2)) > E.r + reach || hullBlocks(ax, ay, E.x + Math.max(-27, Math.min(27, ax - E.x)), E.y)) continue; n++; } // (80 px of her: anywhere along it)
      else if (!CRITTER[E.k] || segDist(E.x, E.y, ax, ay, bx, by2) > E.r + reach || hullBlocks(ax, ay, E.x, E.y)) continue; else n++;
      if (E.k === 'queen') { const sk = modOf(by); queenHit(E, by, dmg * (sk['d_' + kind] || 1) * (E.mark > G.t ? 1.33 : 1), kind); if (sk.mark) E.mark = G.t + 8; continue; }
      if (E.ally) { n--; continue; } // (a machine the crew rewired: their tools pass it by)
      if (E.shell > 0) { shellHit(E, by, kind, ax, ay); continue; }
      const sk = modOf(by); let km = sk.knock * (sk['k_' + kind] || 1), cm = duckMul(E, by);
      // (combos: a boot into something a crewmate has just stunned; a lance into something a crewmate's sonar is showing)
      if (E.k === 'hound' && E.foam > 0 && (kind === 'kick' || kind === 'jack')) { duckMul(E, by); killCritter(E, by, 'shatter'); continue; } // (foam froze it solid: a boot or a jackhammer breaks it)
      if (E.k === 'hound' && (kind === 'pick' || kind === 'cut' || kind === 'boom' || kind === 'lance')) cm *= HOUND.fire; // (it is mostly fire)
      if (kind === 'kick' && E.st === 2 && E.stunBy != null && G.t < E.stunT && combo('tee', E.stunBy, by, E.x, E.y)) { cm *= 3; km *= 2; E.stunBy = null; }
      const S = G.sonar; if (kind === 'lance' && S && S.until > G.t && S.by != null && Math.hypot(E.x - S.x, E.y - S.y) < S.r) { if (E.pingT !== S.until) { E.pingT = S.until; E.pingOk = combo('called', S.by, by, E.x, E.y); } if (E.pingOk) cm *= 2; }
      E.hp -= dmg * (VS[kind] || 1) * (sk['d_' + kind] || 1) * (E.mark > G.t ? 1.33 : 1) * cm; if (sk.mark) E.mark = G.t + 8; if (E.hp < 1e-6) { killCritter(E, by, kind); continue; } // (five hits of 0.4 leave 2e-16 of a crawler, which is no crawler)
      if (E.k === 'anti') { if (E.st === 2) { E.st = 3; E.t = 0.5; E.on = null; sendLatch(); } for (const A of G.ents.values()) if (A.k === 'anti' && Math.hypot(A.x - E.x, A.y - E.y) < 220) A.mad = ANTI.mad; }
      E.vx = vx * km; E.vy = vy * (0.5 + km * 0.5); if (E.k === 'eater' || E.k === 'crawler' || ((E.k === 'turret' || E.k === 'strider') && E.st !== 0)) { E.st = 2; E.t = stun * sk.stun * (sk['s_' + kind] || 1); E.stunBy = kind === 'kick' ? null : by; E.stunT = G.t + E.t; } if (E.k === 'turret') { E.vx = 0; E.vy = 0; } else if (E.k === 'strider' && E.st === 0) E.st = 1; // (a machine wakes when it is hit, and a jackhammer or a boot stuns it like anything else: then it can be rewired) // (stunBy, stunT: who set it up for a boot, and until when)
      net.broadcast({ t: 'fx', k: 'hitc', x: r1(E.x), y: r1(E.y), c: E.k });
    }
    return n;
  }
  // a glass crawler's shell turns everything but a jackhammer (and takes a few goes of that). Either way it now knows where you are
  function shellHit(E, by, kind, ax, ay) {
    E.hx = ax; E.hy = ay; E.alert = 7; if (E.st === 0 || E.st === 3) { E.st = 3; E.t = Math.min(E.t > 0 ? E.t : 1, 0.3); } E.clinks = (E.clinks || 0) + 1;
    if (kind === 'jack' && --E.shell <= 0) return crack(E, by);
    net.broadcast({ t: 'fx', k: 'clink', x: r1(E.x), y: r1(E.y), j: kind === 'jack' ? 1 : 0 });
    if (kind !== 'jack' && by != null && !G.said.clink) { G.said.clink = true; poop('clink', by, true); }
  }
  // ---------- the gadgets (unlocks.js, src/kr/tools.js): what the host does with one ----------
  // GAD: a flare's burn (s) and how often it calls the crawlers (s, how far); a pod's throw; the fork's reach (px) and cone
  // (cos of half its angle); the prod's water (grains) and its shock out of water (px); the cryo spray's reach and disc (px),
  // and how much frost a spray puts on a creature (1 freezes it) and for how long (s); a kit turret's life (s)
  const GAD = { flareT: 40, flareCall: 2, flareR: 300, fork: 74, forkCos: 0.8, prod: 900, prodNear: 34, cryo: 44, cryoR: 7, frost: 0.3, iceT: 4, kitT: 60 };
  const plain = E => CRITTER[E.k] && E.k !== 'queen' && !E.ally; // (what a gadget's sour air, cold and shock work on directly)
  function hostGadget(from, m, cx, cy, ax, ay, sk, muzzle) {
    const w = G.w, s = posOf(from); if (!s) return;
    switch (m.k) {
      case 'flare': { let n = 0; for (const E of G.ents.values()) if (E.k === 'flare') n++; if (n >= 14) return; const E = spawnEnt('flare', ...muzzle(10), ax * 330, ay * 330 - 60); E.by = from; E.life = GAD.flareT * sk.flareT; E.callT = 0.5; net.broadcast({ t: 'fx', k: 'flareOut', x: r1(E.x), y: r1(E.y) }); return true; }
      case 'pod': { let n = 0; for (const E of G.ents.values()) if (E.k === 'pod') n++; if (n >= 8) return; const E = spawnEnt('pod', ...muzzle(10), ax * 250, ay * 250 - 90); E.by = from; return true; }
      case 'fork': { // a ring along the aim: crystal in the cone shatters, glass crawlers lose their shells, anything alive in it rings
        const reach = GAD.fork * sk.forkR, n = ringFork(w, cx, cy, ax, ay, reach, GAD.forkCos); let hit = 0;
        for (let k = 0; k < Math.floor(n / 14); k++) spawnEnt('shard', cx + ax * reach * 0.5 + (Math.random() - 0.5) * 20, cy + ay * reach * 0.5, (Math.random() - 0.5) * 80, -80);
        for (const E of [...G.ents.values()]) { if (!CRITTER[E.k] && !STILL[E.k]) continue; const dx = E.x - cx, dy = E.y - cy, d = Math.hypot(dx, dy); if (d > reach + (E.r || 6) || (d > 8 && (dx * ax + dy * ay) / d < GAD.forkCos - 0.1)) continue; if (E.k === 'crawler' && E.shell > 0) crack(E, from); hit += hitCritters(from, E.x, E.y, E.x, E.y, 1, 0.3, ax * 60, -50, 1.4, 'ring'); }
        net.broadcast({ t: 'fx', k: 'ring', x: r1(cx), y: r1(cy), a: Math.round(Math.atan2(ay, ax) * 100) / 100, r: Math.round(reach), n });
        return n > 0 || hit > 0;
      }
      case 'prod': { // a shock: into the water in front (all of it that touches, and everything that swims in it), or into what is right there
        const fx0 = cx + ax * 14, fy0 = cy + ay * 14, body = waterBody(w, fx0, fy0, Math.round(GAD.prod * sk.prodR)), pts = []; let hit = 0;
        if (body.size) { for (const E of [...G.ents.values()]) { if (!CRITTER[E.k] && !STILL[E.k]) continue; const i = Math.floor(E.y / CELL) * CW + Math.floor(E.x / CELL); if (!body.has(i) && !body.has(i + CW) && !body.has(i - CW)) continue; const n = hitCritters(from, E.x, E.y, E.x, E.y, 1, 0.5, 0, -40, 2, 'shock'); if (n) { hit += n; if (pts.length < 8) pts.push([r1(E.x), r1(E.y)]); } } }
        else { const ex = cx + ax * GAD.prodNear, ey = cy + ay * GAD.prodNear; hit = hitCritters(from, cx, cy, ex, ey, 6, 0.35, ax * 90, -60, 1.6, 'shock'); pts.push([r1(ex), r1(ey)]); }
        net.broadcast({ t: 'fx', k: 'arc', x: r1(fx0), y: r1(fy0), w: body.size, p: pts });
        return hit > 0 || body.size > 0;
      }
      case 'cryo': { // a cold spray: the first water, lava or creature along the aim freezes
        let d0 = GAD.cryo; for (let d = 4; d <= GAD.cryo; d += 2) { const x = cx + ax * d, y = cy + ay * d, i = Math.floor(y / CELL) * CW + Math.floor(x / CELL), mm = w.mat[i]; if (solidPx(w, x, y) || mm === M.WATER || mm === M.LAVA) { d0 = d; break; } }
        const hx = cx + ax * d0, hy = cy + ay * d0, n = freezeDisc(w, hx, hy, GAD.cryoR * sk.cryoR); let hit = 0;
        for (const E of [...G.ents.values()]) {
          if (!CRITTER[E.k] || segDist(E.x, E.y, cx, cy, hx, hy) > E.r + 6 + GAD.cryoR * (sk.cryoR - 1)) continue; hit++; // (anything along the spray, up to where it stopped)
          if (E.k === 'queen') { if (G.t > (E.foamAt || 0) && E.st !== 3) { E.foam = 1.2; E.foamAt = G.t + 6; E.vx = 0; } continue; }
          if (E.k === 'hound') { E.frost = (E.frost || 0) + GAD.frost * 1.5; if (E.frost >= 1) killCritter(E, from, 'quench'); continue; } // (a hound is all heat: the cold puts it out)
          E.frost = (E.frost || 0) + GAD.frost; if (E.frost >= 1 && !(E.foam > 0)) { E.frost = 0; E.foam = GAD.iceT * sk.s_cryo; E.ice = 1; E.foamBy = from; E.duck = 0; E.vx = 0; E.vy = 0; if (E.on != null) { E.on = null; E.st = 1; ctxLatch(); } net.broadcast({ t: 'fx', k: 'frozen', x: r1(E.x), y: r1(E.y) }); }
        }
        if (n || hit) net.broadcast({ t: 'fx', k: 'frost', x: r1(hx), y: r1(hy), n });
        return n > 0 || hit > 0;
      }
      case 'kit': { // a turret of the Works' make, set down at the boots: one a miner (a new one folds the old one up)
        for (const E of [...G.ents.values()]) if (E.k === 'turret' && E.kit === from) { G.ents.delete(E.id); net.broadcast({ t: 'fx', k: 'fold', x: r1(E.x), y: r1(E.y) }); }
        const x = s.x + (Math.cos(m.a) < 0 ? -10 : 10), E = spawnEnt('turret', x, s.y - 6); E.up = 0; E.st = 1; E.ally = 1; E.kit = from; E.life = GAD.kitT * sk.kitT; E.every = TURRET.every * sk.kitRate; E.ft = TURRET.aim; E.hp = 4;
        net.broadcast({ t: 'fx', k: 'kitDown', x: r1(E.x), y: r1(E.y) });
        return true;
      }
    }
  }
  const ctxLatch = () => sendLatch();
  // a flare: it flies (in 3 px steps), sticks to rock, burns, and calls the crawlers to it while it burns. One that hits
  // something alive on the way burns it and drops
  function stepFlare(E, dt) {
    const w = G.w; if ((E.life -= dt) <= 0) { G.ents.delete(E.id); return; }
    if ((E.callT -= dt) <= 0) { E.callT = GAD.flareCall; noise(E.x, E.y, GAD.flareR); }
    if (E.stuck) { if (![[0, 4], [0, -4], [4, 0], [-4, 0]].some(([dx, dy]) => solidPx(w, E.x + dx, E.y + dy))) E.stuck = 0; return; }
    E.vy = Math.min(E.vy + 420 * dt, 500); const dx = E.vx * dt, dy = E.vy * dt, n = Math.max(1, Math.ceil(Math.hypot(dx, dy) / 3));
    for (let k = 0; k < n; k++) {
      const nx = E.x + dx / n, ny = E.y + dy / n;
      if (solidPx(w, nx, ny)) { E.stuck = 1; E.vx = E.vy = 0; return; }
      if (!E.burnt) for (const o of G.ents.values()) if ((CRITTER[o.k] || STILL[o.k]) && Math.hypot(o.x - nx, o.y - ny) < (o.r || 6) + 3) { E.burnt = 1; hitCritters(E.by, o.x, o.y, o.x, o.y, 1, 0.4, E.vx * 0.2, -60, 0.6, 'flare'); E.vx *= -0.2; E.vy = -40; return; }
      E.x = nx; E.y = ny;
    }
  }
  // a spore pod: thrown like a charge; the first thing it touches bursts it into a cloud of the crew's own
  function stepPod(E, dt) {
    const w = G.w; E.vy = Math.min(E.vy + 600 * dt, 600); const dx = E.vx * dt, dy = E.vy * dt, n = Math.max(1, Math.ceil(Math.hypot(dx, dy) / 3)); let burst = (E.age = (E.age || 0) + dt) > 4;
    for (let k = 0; k < n && !burst; k++) { const nx = E.x + dx / n, ny = E.y + dy / n; if (solidPx(w, nx, ny) || [...G.ents.values()].some(o => CRITTER[o.k] && Math.hypot(o.x - nx, o.y - ny) < o.r + 3)) burst = true; else { E.x = nx; E.y = ny; } }
    if (!burst) return;
    G.ents.delete(E.id); const C = spawnEnt('spore', E.x, E.y - 6); C.life = CLOUD.life * 0.75 * modOf(E.by).podR; C.by = E.by;
    net.broadcast({ t: 'fx', k: 'puff', x: r1(E.x), y: r1(E.y) }); noise(E.x, E.y, 120);
  }
  // the crew's own clouds: creatures in one reel (the ones that can be stunned are) and sicken; spore walkers like it there
  function hostSour(dt) {
    for (const C of G.ents.values()) {
      if (C.k !== 'spore' || C.by == null) continue; const sk = modOf(C.by);
      for (const E of [...G.ents.values()]) {
        if (!plain(E) || E.k === 'walker' || Math.hypot(E.x - C.x, (E.y - C.y) / 0.8) > CLOUD.r) continue;
        if ((E.k === 'eater' || E.k === 'crawler' || E.k === 'turret' || E.k === 'strider') && E.st !== 2) { E.st = 2; E.t = 1.2 * sk.s_pod; E.stunBy = C.by; E.stunT = G.t + E.t; }
        E.hp -= 0.15 * dt; if (E.hp < 1e-6) killCritter(E, C.by, 'pod');
      }
    }
    for (const E of G.ents.values()) if (E.kit != null && E.k === 'turret' && (E.life -= dt) <= 0) { G.ents.delete(E.id); net.broadcast({ t: 'fx', k: 'fold', x: r1(E.x), y: r1(E.y) }); } // (a kit turret's battery runs out)
  }
  // a guardian or a disaster beaten or got past: its gadget, for everyone in the crew, kept by every browser (once a layer)
  function winGadget(k = gadgetOf(G.w.biome)) {
    if (!net.host || !GADGETS[k]) return; if (G.won?.w !== G.w) G.won = { w: G.w, ks: new Set() }; if (G.won.ks.has(k)) return; G.won.ks.add(k);
    net.broadcast({ t: 'unlock', k });
  }
  function crack(E, by) {
    E.shell = 0; E.st = 2; E.t = 1.6; E.stunBy = by; E.stunT = G.t + 1.6; E.vy = -130; E.vx = (Math.random() - 0.5) * 140; E.y -= 2;
    spawnEnt('shard', E.x, E.y - 4, (Math.random() - 0.5) * 120, -120); net.broadcast({ t: 'fx', k: 'shatter', x: r1(E.x), y: r1(E.y) });
    if (by != null && !G.said.shatter) { G.said.shatter = true; poop('shatter', by, true); }
  }
  // ---------- the Queen (host): the first layer's guardian. Her own rules are stepQueen in critters.js; what the crew does to her is here ----------
  const queenOf = () => { for (const E of G.ents.values()) if (E.k === 'queen') return E; return null; };
  function spawnQueen() { const N = G.w.nest; if (!net.host || !N || queenOf()) return null; const E = spawnEnt('queen', N.qx, N.qy); E.hp = E.max = QUEEN.hp(net.players.size); return E; }
  const sendBoss = () => { const E = queenOf(), Bm = E ? null : broodOf(), Fy = E || Bm ? null : ferryOf(), Wd = E || Bm || Fy ? null : wardOf(); G.bossT = 0; if (Wd) { net.broadcast({ t: 'boss', id: Wd.id, k: 'ward', st: Wd.st, hp: +Math.max(0, Wd.hp / Wd.max).toFixed(3), calm: Wd.calm ? 1 : 0, rage: Wd.rage, want: Wd.want | 0, on: Wd.on | 0, ally: Wd.ally | 0 }); return; } if (Fy) { net.broadcast({ t: 'boss', id: Fy.id, k: 'ferry', st: Fy.st, hp: +Math.max(0, Fy.hp / Fy.max).toFixed(3), calm: Fy.calm ? 1 : 0, want: FERRY.toll(net.players.size), rage: Fy.rage, spent: Fy.took >= FERRY.coils * Fy.max - 1e-6 ? 1 : 0, paid: Fy.paid ? 1 : 0 }); return; } if (Bm) { const o = bulbsOf().find(b => b.st === 1 || b.st === 3); net.broadcast({ t: 'boss', id: Bm.id, k: 'brood', st: Bm.st, n: Bm.n, max: Bm.max, hp: o ? +Math.max(0, o.hp / o.max).toFixed(3) : 0, calm: Bm.st === 6 ? 1 : 0 }); return; } net.broadcast(E ? { t: 'boss', id: E.id, st: E.st, hp: +Math.max(0, E.hp / E.max).toFixed(3), calm: E.calm ? 1 : 0, fed: E.fed, want: QUEEN.feed(net.players.size), rage: E.rage } : { t: 'boss' }); };
  // she wakes when the hull settles in her nest, when somebody walks into her, or when she is hit (then she is angry whatever the planet's mood).
  // A planet the crew has been kind to has a Queen who only wants feeding
  function wakeQueen(E, by, angry) {
    if (E.st !== 0) return; const w = G.w;
    E.calm = !angry && moodStep(G.run.mood) >= 3 ? 1 : 0; E.st = E.calm ? 6 : 1; E.lt = 2.5; E.rest = 1.1; // (a moment while she gets up: time to run)
    net.broadcast({ t: 'fx', k: 'qwake', x: r1(E.x), y: r1(E.y), c: E.calm }); noise(E.x, E.y, 420);
    if (!E.woke) { E.woke = 1; poop(E.calm ? 'queenCalm' : 'queen', by, true); diary(E.calm ? 'The Queen woke up hungry, and went for nobody' : 'The Queen woke up'); if (!TEST) setTimeout(() => G.running && G.w === w && !G.over && (by != null ? bark(by, 'queen', true) : barkNear(E.x, E.y, 520, 'queen', null, true)), 2400); }
    sendBoss();
  }
  // anything the crew does to her. kind: pick (the burner), jack, lance, cut, kick, shot; and the heavy ones: boom, roof (rock coming
  // down on her), rock (a boulder at speed), stomp. Her plates turn everything that is not heavy. On her back nothing is turned
  function queenHit(E, by, dmg, kind) {
    if (!G.ents.has(E.id) || E.st === 7 || G.over) return;
    if (E.st === 0) wakeQueen(E, by, true);
    else if (E.calm) { E.calm = 0; if (E.st === 6) E.st = 1; E.lt = 1.2; moodBy(-0.1); poop('queenMad', by, true); diary(`${by != null ? nameOf(by) : 'Somebody'} hurt the Queen while she sat and begged`); sendBoss(); }
    const heavy = kind === 'boom' || kind === 'roof' || kind === 'rock' || kind === 'stomp', back = E.st === 3, tell = G.t - (E.fxT || 0) > 0.12; if (tell) E.fxT = G.t;
    if (!back && !heavy) { // turned. A jackhammer kept on her plates tips her over
      if (kind === 'jack') { E.jack++; E.jackT = G.t; }
      if (tell) net.broadcast({ t: 'fx', k: 'qclink', x: r1(E.x), y: r1(E.y), j: kind === 'jack' ? 1 : 0 });
      if (kind === 'jack' && E.guard <= 0 && E.jack >= QUEEN.jack) flipQueen(E, by);
      else if (by != null && kind !== 'jack' && !G.said.plates) { G.said.plates = true; poop('plates', by, true); }
      return;
    }
    if (!back) dmg *= 0.5; // through the plates
    else dmg = Math.min(dmg, Math.max(0, QUEEN.most * E.max - E.took));
    if (dmg > 0) {
      E.hp -= dmg; if (back) E.took += dmg; if (tell) net.broadcast({ t: 'fx', k: 'qhit', x: r1(E.x), y: r1(E.y), b: back ? 1 : 0 });
      if (E.hp < 1e-6) return killQueen(E, by, kind);
      const rage = E.hp < E.max / 3 ? 2 : E.hp < E.max * 2 / 3 ? 1 : 0; if (rage > E.rage) { E.rage = rage; brood(E); }
      if (back && E.took >= QUEEN.most * E.max - 1e-6) E.t = Math.min(E.t, 0.3); // she has had enough of that: up she gets
      G.bossT = Math.max(G.bossT || 0, 0.8); // (the bar hears about it within a fifth of a second)
    }
    if (!back && E.guard <= 0) flipQueen(E, by);
  }
  function flipQueen(E, by) {
    if (E.st === 3 || E.st === 7 || !G.ents.has(E.id)) return;
    E.st = 3; E.t = QUEEN.stun * (by != null ? Math.min(1.5, modOf(by).stun) : 1); E.took = 0; E.jack = 0; E.vx = 0; E.vy = -150; E.y -= 1;
    net.broadcast({ t: 'fx', k: 'qflip', x: r1(E.x), y: r1(E.y) }); noise(E.x, E.y, 300);
    if (!G.said.flip) { G.said.flip = true; poop('flip', by, true); }
    sendBoss();
  }
  // at two thirds of her health and again at one third she screams, and rock-eaters come out from under her
  function brood(E) {
    const n = 1 + (net.players.size >= 3 ? 1 : 0) + (net.players.size >= 6 ? 1 : 0);
    for (let k = 0; k < n; k++) { const s = k % 2 ? -1 : 1, B = spawnEnt('eater', E.x + s * (22 + k * 10), E.y - 8); B.vx = s * (70 + Math.random() * 70); B.vy = -170; B.st = 2; B.t = 0.9; }
    net.broadcast({ t: 'fx', k: 'qroar', x: r1(E.x), y: r1(E.y) }); noise(E.x, E.y, 460); shakeRoof(E.x, 5 + E.rage * 3);
    if (!G.said.brood) { G.said.brood = true; poop('brood', null, true); }
  }
  // grit and gravel out of the roof of the nest, around x
  function shakeRoof(x, n) {
    const w = G.w; let did = 0;
    for (let k = 0; k < n * 4 && did < n; k++) {
      const q = queenOf(), px = x + (Math.random() - 0.5) * 260, cx = Math.floor(px / CELL); let cy = Math.floor(((q ? q.y : 0) - 20) / CELL); if (cx < 2 || cx > CW - 3 || cy < 4 || (q && Math.abs(px - q.x) < 48)) continue;
      let up = 0; while (up < 40 && w.mat[cy * CW + cx] === M.AIR) { cy--; up++; } if (up < 3 || up >= 40) continue;
      const i = cy * CW + cx, m = w.mat[i]; if (m !== M.ROCK && m !== M.DIRT && m !== M.SOIL && m !== M.GRAVEL) continue;
      setCell(w, i, M.GRAVEL); if (w.mat[i - 1] === M.ROCK) setCell(w, i - 1, M.GRAVEL); did++;
    }
  }
  // her lunge ran into something that did not move. It rattles the roof and, if she has not just got up, lays her out; the hull takes a dent
  function queenSlam(E, dir) {
    const R = G.rig, hull = matPx(G.w, E.x + dir * (E.r + 3), E.y) === M.METAL || matPx(G.w, E.x + dir * (E.r + 3), E.y - E.r + 3) === M.METAL;
    net.broadcast({ t: 'fx', k: 'qslam', x: r1(E.x + dir * E.r), y: r1(E.y), h: hull ? 1 : 0 }); noise(E.x, E.y, 420); shakeRoof(E.x + dir * 20, 6);
    if (hull && !R.dead) { R.hull = Math.max(0, R.hull - 0.03); sendRig(); }
    if (E.guard <= 0) { flipQueen(E, null); if (!G.said.slam) { G.said.slam = true; poop('slam', null, true); } }
  }
  function killQueen(E, by, kind) {
    winGadget();
    G.ents.delete(E.id); const n = net.players.size, w = G.w;
    net.broadcast({ t: 'fx', k: 'qdie', x: r1(E.x), y: r1(E.y) }); noise(E.x, E.y, 460);
    for (let k = 0; k < 8 + n * 2; k++) spawnEnt(k % 4 === 3 ? 'shard' : 'ore', E.x + (Math.random() - 0.5) * 30, E.y - 6, (Math.random() - 0.5) * 260, -120 - Math.random() * 200);
    if (by != null) { const st = G.stats[by]; st && st.kills++; }
    moodBy(-0.12); poop(kind === 'kick' ? 'queenKick' : 'queenDead', by, true);
    diary(by != null ? `${nameOf(by)} killed the Queen${kind === 'kick' ? ' with a boot' : kind === 'boom' ? ' with a charge' : ''}` : kind === 'roof' ? 'The roof came down on the Queen and killed her' : 'The Queen died');
    G.run.sk = givePoints(G.run.sk, 1); net.broadcast({ t: 'sk', sk: G.run.sk, why: 1 }); // a skill point for every one of the seven
    if (!TEST) setTimeout(() => G.running && G.w === w && !G.over && (by != null ? bark(by, 'queenDead', true) : radio('queenDead')), 2600);
    sendBoss();
  }
  // a kind planet's Queen sits by the door and takes ore out of a miner's hand. Enough of it and she goes back into the rock
  function feedQueen(from) {
    const E = queenOf(), s = posOf(from), p = packOf(from); if (!E || !s || !E.calm || E.st !== 6 || Math.abs(s.x - E.x) > 86 || Math.abs(s.y - 13 - E.y) > 50 || !p[0]) return false;
    const want = QUEEN.feed(net.players.size), n = Math.max(0, Math.min(p[0], want - E.fed)); if (n <= 0 && E.fed < want) return false; // (she wants less when a miner leaves: if she has had it already, the next ore offered is not taken and she lets go)
    E.fed += n; setPack(from, [p[0] - n, p[1], p[2]]); net.broadcast({ t: 'fx', k: 'qfeed', x: r1(E.x), y: r1(E.y), n });
    if (E.fed >= want) {
      E.st = 7; E.t = 7; moodBy(0.12); poop('queenFed', from, true); winGadget(); diary(`${nameOf(from)} fed the Queen, and she let the Rig go`);
      G.run.sk = givePoints(G.run.sk, 1); net.broadcast({ t: 'sk', sk: G.run.sk, why: 1 });
      const w = G.w; if (!TEST) setTimeout(() => G.running && G.w === w && !G.over && bark(from, 'queenFed', true), 2600);
    } else if (!G.said.queenMore) { G.said.queenMore = true; poop('queenMore', from, true); }
    sendBoss(); return true;
  }
  // every frame: is she holding the Rig, the jackhammer's count wearing off, and the bar's numbers a few times a second
  function hostQueen(dt) {
    const E = queenOf(), R = G.rig, Bm = hostBrood(dt), Fy = hostFerry(dt), Wd = hostWard(dt), land = R.done && !R.last, held = E && E.st !== 7 && land ? (E.calm ? 2 : 1) : Bm && Bm.st !== 7 && land ? (Bm.st === 6 ? 4 : 3) : Fy && Fy.st !== 7 && Fy.st !== 0 && land ? (Fy.st === 6 ? 6 : 5) : Wd && Wd.st >= 1 && Wd.st <= 4 && land ? (Wd.st === 4 || Wd.calm ? 8 : 7) : 0; // (R.held: 1 the Queen, 2 she wants feeding, 3 the Broodmother, 4 she wants pruning, 5 the Ferryman, 6 it wants its fare, 7 the Warden, 8 it wants its test passed)
    if (held !== R.held) { R.held = held; if (held && R.drop > 0) R.drop = 0; sendRig(); }
    if (!E && Bm) { if ((G.bossT = (G.bossT || 0) + dt) > 1 || Bm.st !== G.bossSt) { G.bossSt = Bm.st; sendBoss(); } return; }
    if (!E && Fy) { if ((G.bossT = (G.bossT || 0) + dt) > 1 || Fy.st !== G.bossSt) { G.bossSt = Fy.st; sendBoss(); } return; }
    if (!E && Wd) { if ((G.bossT = (G.bossT || 0) + dt) > 1 || Wd.st !== G.bossSt) { G.bossSt = Wd.st; sendBoss(); } return; }
    if (!E) { if (G.bossSt != null) { G.bossSt = null; sendBoss(); } return; } // (gone: the bar goes too)
    if (E.st === 0 && !G.said.nest) for (const [id, bx, by] of critCtx.bodies) if (id != null && Math.abs(bx - E.x) < 230 && Math.abs(by - E.y) < 90) { G.said.nest = true; poop('nest', id, true); break; }
    if (E.jack > 0 && G.t - (E.jackT || 0) > 0.7) E.jack = Math.max(0, E.jack - dt * 6);
    if ((G.bossT = (G.bossT || 0) + dt) > 1 || E.st !== G.bossSt) { G.bossSt = E.st; sendBoss(); }
  }
  // ---------- the Broodmother (host): the Bloom's guardian. Rooted in her garden (w.garden), she cannot be hurt: her four roots
  // come up as four bulbs, she feeds from one at a time, and only that one is open. Fire burns an open bulb through (the burner,
  // the cutter, a blast); a shut one answers fire with spores in the face. While any root is whole she spits clouds at the crew and
  // drops walkers, and the lever is locked. With the last one gone she wilts, and any blow puts her down. A planet the crew has
  // been kind to has a Broodmother with one rotten root who only wants it cut out: burn that one and nothing else ----------
  const broodOf = () => { for (const E of G.ents.values()) if (E.k === 'brood') return E; return null; };
  const bulbsOf = () => [...G.ents.values()].filter(E => E.k === 'bulb').sort((a, b) => a.i - b.i);
  const stillBits = E => E.k === 'brood' ? E.st | (E.f ? 16 : 0) | (E.spitT > G.t ? 32 : 0) : E.k === 'ferry' ? E.st | (E.fc ? 8 : 0) | (E.open ? 16 : 0) | (E.hot > G.t ? 32 : 0) | (Math.round(E.q * 15) << 6) | (E.dead ? 1024 : 0) : E.k === 'coil' ? E.i | (E.hot > G.t ? 32 : 0) : E.k === 'ward' ? E.st | (E.fc ? 8 : 0) | ((E.at | 0) << 4) | (E.rage ? 128 : 0) | (E.hot > G.t ? 256 : 0) | (E.ally ? 512 : 0) : E.st | (E.hot > G.t ? 4 : 0);
  function spawnBrood() {
    const N = G.w.garden; if (!net.host || !N || broodOf()) return null;
    for (const b of bulbsOf()) G.ents.delete(b.id); // (the burnt roots of one that was here before)
    const E = spawnEnt('brood', N.bx, N.by - 26); Object.assign(E, { st: 0, n: 0, max: N.bulbs.length, f: N.side < 0 ? 0 : 1, order: N.order.slice(), pt: 3, wt: 6, next: 0, spitT: 0 });
    N.bulbs.forEach((b, i) => { const B = spawnEnt('bulb', b.x, b.y); B.i = i; B.st = 0; B.hp = B.max = BROOD.hp(net.players.size); B.wt = 0; B.hot = 0; });
    return E;
  }
  // she wakes when the Rig lands, when a miner comes close, or when she or a root is touched (then she is angry whatever the planet's mood)
  function wakeBrood(E, by, angry) {
    if (!(E.st === 0 || (angry && E.st === 6))) return; const was = E.st, w = G.w;
    E.st = !angry && moodStep(G.run.mood) >= 3 ? 6 : 1; E.pt = 3; E.wt = 7; E.next = 0;
    const B = bulbsOf(), first = B.find(b => b.i === E.order[E.n]); for (const b of B) if (b.st !== 2) b.st = 0; if (first) first.st = E.st === 6 ? 3 : 1;
    net.broadcast({ t: 'fx', k: 'bwake', x: r1(E.x), y: r1(E.y), c: E.st === 6 ? 1 : 0 }); noise(E.x, E.y, 420);
    if (was === 6) poop('broodMad', by, true);
    else if (!E.woke) { E.woke = 1; poop(E.st === 6 ? 'broodCalm' : 'broodUp', by, true); diary(E.st === 6 ? 'The Broodmother woke up, and only asked for something' : 'The Broodmother woke up'); if (!TEST) setTimeout(() => G.running && G.w === w && !G.over && (by != null ? bark(by, 'brood', true) : barkNear(E.x, E.y, 620, 'brood', null, true)), 2400); }
    sendBoss();
  }
  // anything the crew does to her or to a bulb. kind: pick (the burner), cut, boom are fire; everything else is not
  function broodHit(E, by, dmg, kind) {
    const Q = broodOf(); if (!Q || G.over || !net.host) return; const fire = kind === 'pick' || kind === 'cut' || kind === 'boom';
    const thunk = (o, k) => { if (G.t > (o.ct || 0)) { o.ct = G.t + 0.45; net.broadcast({ t: 'fx', k: 'bthunk', x: r1(o.x), y: r1(o.y) }); if (k && !G.said[k]) { G.said[k] = true; poop(k, by, true); } } };
    if (E.k === 'brood') {
      if (Q.st === 0 || Q.st === 6) return wakeBrood(Q, by, true);   // hurt her while she sleeps or waits, and it is a fight
      if (Q.st === 2) return killBrood(Q, by, kind);                 // wilted: any blow at all
      if (Q.st === 1) thunk(Q, 'broodBark');                         // rooted and whole: nothing gets through her
      return;
    }
    if (E.st === 2 || Q.st === 2 || Q.st === 7) return;              // burnt out, or it is over
    if (Q.st === 0) wakeBrood(Q, by, true);                          // touching a root wakes her
    if (E.st === 0) {                                                // shut: fire gets spores back
      if (!fire) return thunk(E);
      if (Q.st === 6) return wakeBrood(Q, by, true);                 // a healthy root burnt on a kind planet
      if (G.t > E.wt) { E.wt = G.t + BROOD.wrong; const S = spawnEnt('spore', E.x, E.y - 4); S.life = 9; net.broadcast({ t: 'fx', k: 'puff', x: r1(E.x), y: r1(E.y + 8) }); if (!G.said.wrongRoot) { G.said.wrongRoot = true; poop('wrongRoot', by, true); } }
      return;
    }
    if (!fire) return thunk(E, 'rootFire');                          // open, but only fire burns it
    E.hp -= dmg; E.hot = G.t + 0.35;
    if (E.hp <= 1e-6) cutRoot(Q, E, by);
  }
  function cutRoot(Q, E, by) {
    E.st = 2; E.hp = 0; Q.n++; const n = net.players.size;
    net.broadcast({ t: 'fx', k: 'rootcut', x: r1(E.x), y: r1(E.y), q: [r1(Q.x), r1(Q.y)] }); noise(E.x, E.y, 460);
    if (Q.st === 6) return pruneBrood(Q, by);
    diary(`${by != null ? nameOf(by) : 'The crew'} burnt through ${['the first', 'a second', 'a third', 'the last'][Math.min(3, Q.n - 1)]} of the Broodmother's roots`);
    if (Q.n >= Q.max) { Q.st = 2; Q.t = BROOD.wilt; poop('wilt', by, true); }
    else { Q.next = G.t + 2.2; Q.pt = Math.min(Q.pt, 1.2); for (let k = 0; k < (n > 3 ? 2 : 1); k++) dropWalker(Q); if (!G.said.rootCut) { G.said.rootCut = true; poop('rootCut', by, true); } }
    sendBoss();
  }
  const paidBrood = () => { winGadget(); G.run.sk = givePoints(G.run.sk, 1); net.broadcast({ t: 'sk', sk: G.run.sk, why: 1 }); }; // a skill point for every one of the seven, as the Queen pays
  function pruneBrood(Q, by) {
    Q.st = 7; for (const b of bulbsOf()) if (b.st !== 2) b.st = 0;
    net.broadcast({ t: 'fx', k: 'bprune', x: r1(Q.x), y: r1(Q.y) }); moodBy(0.12); poop('pruned', by, true);
    diary(`${by != null ? nameOf(by) : 'The crew'} cut the rot out of the Broodmother, and she let the Rig go`); paidBrood();
    const w = G.w; if (!TEST) setTimeout(() => G.running && G.w === w && !G.over && (by != null ? bark(by, 'broodFed', true) : radio('broodFed')), 2600);
    sendBoss();
  }
  function killBrood(Q, by, kind) {
    G.ents.delete(Q.id); const n = net.players.size, w = G.w;
    for (const E of [...G.ents.values()]) { if (E.k === 'spore' && Math.hypot(E.x - Q.x, E.y - Q.y) < 1200) burnCloud(E); else if (E.k === 'bulb') E.st = 2; } // her spores die with her
    net.broadcast({ t: 'fx', k: 'bdie', x: r1(Q.x), y: r1(Q.y) }); noise(Q.x, Q.y, 460);
    for (let k = 0; k < 8 + n * 2; k++) spawnEnt(k % 4 === 3 ? 'shard' : 'ore', Q.x + (Math.random() - 0.5) * 40, Q.y - 6, (Math.random() - 0.5) * 260, -120 - Math.random() * 200);
    if (by != null) { const st = G.stats[by]; st && st.kills++; }
    moodBy(-0.12); poop(kind === 'kick' ? 'broodKick' : by == null ? 'broodDry' : 'broodDead', by, true);
    diary(by != null ? `${nameOf(by)} put the Broodmother down${kind === 'kick' ? ' with a boot' : kind === 'boom' ? ' with a charge' : ''}` : 'The Broodmother dried out and died'); paidBrood();
    if (!TEST) setTimeout(() => G.running && G.w === w && !G.over && (by != null ? bark(by, 'broodDead', true) : radio('broodDead')), 2600);
    sendBoss();
  }
  // a walker out of her skirt, on the side she faces, while there are not too many about
  function dropWalker(Q) {
    let n = 0; for (const E of G.ents.values()) if (E.k === 'walker' && Math.hypot(E.x - Q.x, E.y - Q.y) < 900) n++; if (n >= BROOD.most(net.players.size)) return;
    const d = Q.f ? -1 : 1, E = spawnEnt('walker', Q.x + d * (30 + Math.random() * 16), Q.y + 12); net.broadcast({ t: 'fx', k: 'bthunk', x: r1(E.x), y: r1(E.y) });
  }
  // a cloud of spores where one of the crew is standing (aboard or not: it gets in through the vents), while there are not too many
  function spit(Q) {
    let n = 0; for (const E of G.ents.values()) if (E.k === 'spore' && Math.hypot(E.x - Q.x, E.y - Q.y) < 1200) n++; if (n >= BROOD.clouds(net.players.size)) return;
    const near = critCtx.bodies.filter(([id, bx, by]) => id != null && Math.hypot(bx - Q.x, by - Q.y) < 900 && !deadNow(id)); if (!near.length) return;
    const [, bx, by] = near[Math.floor(Math.random() * near.length)], S = spawnEnt('spore', bx + (Math.random() - 0.5) * 50, by - 16 - Math.random() * 16); S.life = BROOD.cloud;
    Q.spitT = G.t + 0.7; net.broadcast({ t: 'fx', k: 'bspit', x: r1(Q.x), y: r1(Q.y), q: [r1(S.x), r1(S.y)] });
  }
  const deadNow = id => id === net.myId ? G.dead > 0 : !!((G.players.get(id) || {}).last || {}).d;
  // her clocks; answers her, for the lever and the bar (hostQueen)
  function hostBrood(dt) {
    const E = broodOf(); if (!E) return E;
    // (the next root opens a breath after one is cut, whatever else is going on: it is what the crew did, not something she does to them)
    if (E.st === 1 && E.next && G.t > E.next) { E.next = 0; const b = bulbsOf().find(b => b.i === E.order[E.n]); if (b) { b.st = 1; net.broadcast({ t: 'fx', k: 'rootopen', x: r1(b.x), y: r1(b.y) }); } sendBoss(); }
    if (G.simOff) return E;
    if (E.st === 0) {
      if (G.rig.done) wakeBrood(E, null);
      else for (const [id, bx, by] of critCtx.bodies) if (id != null && Math.abs(bx - E.x) < 170 && Math.abs(by - E.y) < 110) { wakeBrood(E, id); break; }
      if (E.st === 0 && !G.said.garden) for (const [id, bx, by] of critCtx.bodies) if (id != null && Math.abs(bx - E.x) < 420 && Math.abs(by - E.y) < 160) { G.said.garden = true; poop('garden', id, true); break; }
    } else if (E.st === 1) {
      if ((E.pt -= dt) <= 0) { E.pt = E.n >= 2 ? BROOD.puffRage : BROOD.puff; spit(E); }
      if ((E.wt -= dt) <= 0) { E.wt = BROOD.walk; dropWalker(E); }
    } else if (E.st === 2 && (E.t -= dt) <= 0) killBrood(E, null, 'dry');
    return E;
  }
  // ---------- the Glass's last hall (host): no guardian. Once the drill is on the plug under the hall (R.plug, rig.js) the hall comes
  // apart: glass glints on the roof, then falls, on the hull down the Rig's own shaft or on whoever is out in the hall. Foam or a
  // brace over a miner catches it. When the drill is through, the floor goes, the drop counts down by itself, and the rest of the
  // roof comes down while it does ----------
  function startShatter() {
    const N = G.w.cath; if (!net.host || !N || G.shat) return;
    G.shat = { next: 2.5, due: [], hung: N.spikes.map((q, i) => i), down: 0, downT: 0 };
    net.broadcast({ t: 'fx', k: 'hall', x: r1(N.x), y: r1(N.y - 120) }); noise(N.x, N.y - 40, 600);
    poop('plug', null, true); diary('The Rig reached the bottom of the Glass, and the hall started coming apart');
    const w = G.w; if (!TEST) setTimeout(() => G.running && G.w === w && !G.over && barkNear(N.x, N.y, 700, 'shatter', null, true), 2200);
  }
  // pick where the next glass comes from: down the shaft onto the hull, or a spike over somebody out in the hall, or any spike left
  function glassAt() {
    const N = G.w.cath, S = G.shat; if (!N) return null;
    if (Math.random() < RIG.SHAT.shaft || !S.hung.length) { const q = N.shaft[Math.floor(Math.random() * N.shaft.length)]; return { x: q.x + (Math.random() - 0.5) * 8, y: q.y, i: -1 }; }
    const out = critCtx.bodies.filter(([id, bx, by]) => id != null && bx > N.x0 && bx < N.x1 && by > N.y - 300 && by <= N.y + 8 && !deadNow(id));
    let k = Math.floor(Math.random() * S.hung.length);
    if (out.length && Math.random() < 0.7) { const [, bx] = out[Math.floor(Math.random() * out.length)]; let best = 1e9; S.hung.forEach((i, j) => { const d = Math.abs(N.spikes[i].x - bx); if (d < best) { best = d; k = j; } }); }
    const i = S.hung.splice(k, 1)[0], q = N.spikes[i]; return { x: q.x, y: q.y - 6, i };
  }
  function glint(g) { G.shat.due.push({ ...g, at: G.t + RIG.SHAT.glint }); net.broadcast({ t: 'fx', k: 'glint', x: r1(g.x), y: r1(g.y) }); }
  // a glint's time is up: the spike's grains leave the roof and it falls
  function letFall(g) {
    const N = G.w.cath, w = G.w;
    if (g.i >= 0) { const q = N.spikes[g.i], cx = Math.floor(q.x / CELL); for (let j = 0; j < q.len; j++) for (let d = -1; d <= 1; d++) { const i = (q.top + j) * CW + cx + d; if (w.mat[i] === M.CRYST) setCell(w, i, M.AIR); } }
    const E = spawnEnt('spike', g.x, g.y); E.vy = 30; E.hit = {}; E.y0 = g.y;
  }
  // every frame (host): the glints, and what is falling
  function hostShatter(dt) {
    const S = G.shat, R = G.rig; if (!S || G.over) return;
    for (const g of S.due.slice()) if (G.t >= g.at) { S.due.splice(S.due.indexOf(g), 1); letFall(g); }
    if (G.simOff || R.drop < 0) return;
    if (S.down) { if ((S.downT -= dt) <= 0 && R.drop > 0) { S.downT = RIG.SHAT.down * (0.6 + Math.random() * 0.8); const g = glassAt(); if (g) glint(g); } return; } // (the floor has gone: the roof follows)
    if (R.plug <= 0 || R.done) return;
    if ((S.next -= dt) <= 0) { S.next = RIG.SHAT.every(1 - R.plug / RIG.TUNE.plug, net.players.size, G.run.mood); const g = glassAt(); if (g) glint(g); }
  }
  // a falling spike (host): straight down in steps of 3 px; it breaks on the first miner or grain it meets
  function stepSpike(E, dt) {
    E.vy = Math.min(700, E.vy + 900 * dt); const n = Math.max(1, Math.ceil(E.vy * dt / 3)), w = G.w, R = G.rig;
    for (let k = 0; k < n; k++) {
      E.y += E.vy * dt / n; const tip = E.y + 10;
      for (const [id, bx, by] of critCtx.bodies) if (id != null && !E.hit[id] && Math.abs(bx - E.x) < 8 && tip > by - 24 && E.y - 10 < by && !deadNow(id)) { E.hit[id] = 1; net.sendTo(id, { t: 'hurt', a: RIG.SHAT.hurt, why: 'spike' }); return spikeBreak(E, 'miner', id); }
      if (tip >= HPX - 8) return spikeBreak(E, 'rock');
      if (!solidPx(w, E.x, tip)) continue;
      const m = matPx(w, E.x, tip); if (MAT[m].fall) continue; // (it goes through loose sand and gravel: a drift on the Rig's roof shields nothing)
      if (m === M.METAL) { R.hull = Math.max(0, R.hull - RIG.SHAT.hull); if (Math.random() < RIG.SHAT.breach) { const b = RIG.breach(R, E.x < (R.cx + RIG.RW / 2) * CELL ? -1 : 1, 30 + Math.random() * (RIG.RH * CELL - 80)); if (b) poop('breach', null); } sendRig(); return spikeBreak(E, 'hull'); }
      return spikeBreak(E, m === M.FOAM || m === M.BRACE ? 'caught' : 'rock');
    }
  }
  function spikeBreak(E, on, id) {
    G.ents.delete(E.id); net.broadcast({ t: 'fx', k: 'spike', x: r1(E.x), y: r1(E.y + 10), on }); noise(E.x, E.y, 260);
    if (G.shat) G.shat.last = { on, x: Math.round(E.x), y: Math.round(E.y + 10), m: matPx(G.w, E.x, E.y + 10), who: id ? nameOf(id) : '', from: Math.round(E.y0 || 0) }; /* (the tests print where the last one broke) */
    if (on === 'rock' && Math.random() < RIG.SHAT.shard) spawnEnt('shard', E.x, E.y, (Math.random() - 0.5) * 100, -90);
    if (on === 'caught' && !G.said.caught) { G.said.caught = true; poop('glassCaught', null, true); }
    if (on === 'hull' && !G.said.glassHull) { G.said.glassHull = true; poop('glassHull', null, true); }
    G.stats.glass = (G.stats.glass || 0) + 1;
  }
  // through the plug (host): the floor goes and the drop counts down by itself
  function drilledOut() {
    winGadget();
    const R = G.rig, N = G.w.cath || G.w.gate, gate = !!G.w.gate; R.drop = RIG.DROP_T; G.lever = null; if (G.shat) { G.shat.down = 1; G.shat.downT = 1.2; } if (G.flood) G.flood.out = 1;
    net.broadcast({ t: 'fx', k: gate ? 'forgeDown' : 'hallDown', x: r1(N ? N.x : R.cx * CELL), y: r1(N ? N.y - 100 : R.cy * CELL) }); poop(gate ? 'gateOut' : 'out', null, true);
    diary(`The Rig drilled out of the ${gate ? 'Kiln' : 'Glass'} with the hull at ${Math.round(R.hull * 100)}%`);
  }
  // ---------- the Furnace Gate (host): no guardian. Once the drill is on the gate (R.plug, rig.js) magma comes up through the vents in
  // the chamber floor and fills it from the bottom, a row at a time (faster with every vent open, faster still once the drill is through
  // and the floor goes). Whoever is out on the floor has to get up and aboard; a hull sunk in it heats; foam on a vent sets it and slows
  // the rise. The Rig's own box is never filled ----------
  function startFlood() {
    const N = G.w.gate; if (!net.host || !N || G.flood) return;
    G.flood = { lvl: N.fl, acc: -RIG.FLOOD.wait * RIG.FLOOD.rise, spit: 1.5, out: 0, open: N.vents.length, chk: 0 };
    net.broadcast({ t: 'fx', k: 'forge', x: r1(N.x), y: r1(N.y - 40) }); noise(N.x, N.y - 40, 600);
    poop('gate', null, true); diary('The Rig reached the bottom of the Kiln, and the magma started coming up');
    const w = G.w; if (!TEST) setTimeout(() => G.running && G.w === w && !G.over && barkNear(N.x, N.y, 700, 'gate', null, true), 2200);
  }
  const ventOpen = v => { const x = Math.floor(v.x / CELL), fl = G.w.gate.fl; for (let d = 0; d < 6; d++) if (G.w.mat[(fl + d) * CW + x + (d & 1)] === M.LAVA) return true; return false; };
  function hostFlood(dt) {
    const F = G.flood, N = G.w.gate, R = G.rig, w = G.w; if (!F || !N || G.over || G.simOff || R.drop < 0) return;
    if ((F.chk -= dt) <= 0) { F.chk = 1; const was = F.open; F.open = N.vents.filter(ventOpen).length; if (F.open < was && !G.said.ventShut) { G.said.ventShut = true; poop('ventShut', null, true); } }
    const top = N.fl - RIG.FLOOD.top, share = N.vents.length ? 0.25 + 0.75 * F.open / N.vents.length : 1;
    F.acc += dt * (F.out ? RIG.FLOOD.riseOut : RIG.FLOOD.rise * share);
    const cx0 = Math.ceil(N.x0 / CELL), cx1 = Math.floor(N.x1 / CELL) - 1;
    while (F.acc >= 1 && F.lvl > top) {
      F.acc -= 1; F.lvl--; const y = F.lvl;
      for (let x = cx0; x <= cx1; x++) { if (x >= R.cx - 1 && x <= R.cx + RIG.RW && y >= R.cy - 1 && y <= R.cy + RIG.RH + RIG.BIT) continue; const i = y * CW + x; if (w.mat[i] === M.AIR) setCell(w, i, M.LAVA); }
      if (N.fl - F.lvl === 6 && !G.said.gateRise) { G.said.gateRise = true; poop('gateRise', null, true); }
    }
    if (F.lvl <= top) F.acc = Math.min(F.acc, 1);
    if ((F.spit -= dt) <= 0) { F.spit = RIG.FLOOD.spit * (0.5 + Math.random()); const open = N.vents.filter(ventOpen), v = open[Math.floor(Math.random() * open.length)]; if (v) net.broadcast({ t: 'fx', k: 'vent', x: r1(v.x), y: r1(Math.min(v.y, F.lvl * CELL)) }); }
    if (!R.done && !R.scram) { const sunk = Math.max(0, Math.min(1, (N.fl - F.lvl) / RIG.FLOOD.top)); if (sunk > 0) R.heat = Math.min(1, R.heat + RIG.FLOOD.hull * sunk * dt); } // (a hull sunk in magma runs hot: the coolant has work to do. Not while it is shut down: the magma then heated it faster than a shut-down Rig cools, so a scram with the tank low never ended, and the layer could be neither finished nor lost)
  }
  // ---------- the Ferryman (host): the Sump's guardian. It sleeps at the bottom of one of the cistern's pools (w.ferry) and comes up
  // round the hull when the Rig lands: up the side nearest its pool, over the roof and down the other side, its head out past that
  // side. While it holds the Rig the lever is locked and the hull is squeezed. Its head snaps at whoever is outside near it, and every
  // so often it knocks on the hull and bites its way in: the head comes in through the breach for a few seconds and bites whoever is
  // in there. The coils can be hurt from outside, but only so far (FERRY.coils): the rest has to come off its head, and its head
  // hurts most when it is in the Rig. A planet the crew has been kind to has a Ferryman that only wants its fare: ore from the hopper,
  // paid at the drop lever. Its head is a still thing `ferry` (r 13), its coils still things `coil`, all of them put where they go
  // by the host every frame; everyone draws the body through the coils ----------
  const ferryOf = () => { for (const E of G.ents.values()) if (E.k === 'ferry') return E; return null; };
  const coilsOf = () => [...G.ents.values()].filter(E => E.k === 'coil').sort((a, b) => (a.i ?? (a.f & 31)) - (b.i ?? (b.f & 31)));
  const FERRY_N = 12; // coils
  // how near a tool's stroke comes to a coil: a coil is the length of body from it to the next one (E.nx, E.ny), not only its middle
  const coilDist = (E, ax, ay, bx, by) => { let d = 1e9; for (let k = 0; k <= 4; k++) { const u = k / 4; d = Math.min(d, segDist(ax + (bx - ax) * u, ay + (by - ay) * u, E.x, E.y, E.nx, E.ny)); } return d; };
  // the way its body lies round the hull, from where it sleeps to where its neck ends (px); its head rests past the end
  function ferryPath() {
    const N = G.w.ferry, R = G.rig, h = N.side, X0 = R.cx * CELL, X1 = (R.cx + RIG.RW) * CELL, Y0 = R.cy * CELL, fl = N.fl * CELL, mid = (X0 + X1) / 2;
    const near = h < 0 ? X0 - 12 : X1 + 12, far = h < 0 ? X1 + 12 : X0 - 12;
    const pts = [[N.hx, N.hy], [near + h * 60, fl + 30], [near + h * 18, fl + 2], [near, fl - 60], [near, Y0 + 14], [near - h * 22, Y0 - 12], [mid, Y0 - 18], [far + h * 22, Y0 - 12], [far, Y0 + 14], [far, Y0 + 64]];
    return { pts, rest: [far - h * 36, Y0 + 96], side: -h }; // (side: the hull's side the head is on, as a breach counts it)
  }
  const along = (pts, u) => { let L = 0; for (let k = 1; k < pts.length; k++) L += Math.hypot(pts[k][0] - pts[k - 1][0], pts[k][1] - pts[k - 1][1]); let d = Math.max(0, Math.min(1, u)) * L; for (let k = 1; k < pts.length; k++) { const a = pts[k - 1], b = pts[k], l = Math.hypot(b[0] - a[0], b[1] - a[1]); if (d <= l || k === pts.length - 1) { const f = l ? Math.min(1, d / l) : 0; return [a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f]; } d -= l; } return pts[pts.length - 1]; };
  function spawnFerry() {
    const N = G.w.ferry; if (!net.host || !N || ferryOf()) return null;
    for (const c of coilsOf()) G.ents.delete(c.id);
    const E = spawnEnt('ferry', N.hx, N.hy); Object.assign(E, { st: 0, hp: FERRY.hp(net.players.size), took: 0, rage: 0, calm: 0, t: 0, q: 0, sT: 2, pT: 6, nT: 0, vis: 0, bx: -1, open: 0, fc: N.side > 0 ? 1 : 0, sq: 0 }); E.max = E.hp;
    return E;
  }
  // it wakes when the Rig lands over its pool, or when it is hurt as it lies there (then it is angry whatever the planet's mood)
  function wakeFerry(E, by, angry) {
    if (!(E.st === 0 || (angry && E.st === 6))) return; const w = G.w;
    if (E.st === 6) { E.calm = 0; E.st = 2; E.sT = 1; E.pT = FERRY.punch * 0.5; moodBy(-0.1); poop('ferryMad', by, true); diary(`${by != null ? nameOf(by) : 'Somebody'} hurt the Ferryman while it waited for its fare`); sendBoss(); return; }
    E.calm = !angry && moodStep(G.run.mood) >= 3 ? 1 : 0; E.st = 1; E.t = FERRY.rise; E.q = 0;
    const P = ferryPath(); let prev = null; for (let k = 0; k < FERRY_N; k++) { const [x, y] = along(P.pts, (k + 0.5) / FERRY_N), C = spawnEnt('coil', x, y); C.i = k; if (prev) { prev.nx = x; prev.ny = y; } prev = C; } prev.nx = P.pts[P.pts.length - 1][0]; prev.ny = P.pts[P.pts.length - 1][1];
    net.broadcast({ t: 'fx', k: 'fwake', x: r1(G.w.ferry.hx), y: r1(G.w.ferry.pools[0].lvl), c: E.calm }); noise(E.x, E.y, 600);
    if (!E.woke) { E.woke = 1; poop(E.calm ? 'ferryCalm' : 'ferry', by, true); diary(E.calm ? 'The Ferryman came up out of the water, and only asked for its fare' : 'The Ferryman came up out of the water and wrapped itself round the Rig'); if (!TEST) setTimeout(() => G.running && G.w === w && !G.over && (by != null ? bark(by, 'ferry', true) : barkNear(E.x, E.y, 800, 'ferry', null, true)), 2600); }
    sendBoss();
  }
  // anything that hurts it, on its head or a coil. Fire does less on its wet hide; past a point the coils take nothing more
  function ferryHit(E, by, dmg, kind) {
    const F = ferryOf(), R = G.rig; if (!F || G.over || !net.host || F.st === 7) return;
    if (F.st === 0) { if (R.cy >= R.stopCy) wakeFerry(F, by, true); return; }
    if (F.st === 6) wakeFerry(F, by, true);
    if (F.st === 1) return; // (coming up out of the water: nothing gets a hold of it yet)
    if (kind === 'boom' || kind === 'shot') { if (F.boomT === G.t) return; F.boomT = G.t; } // (one blast is one blow, however many coils it reaches)
    const fire = kind === 'pick' || kind === 'cut' || kind === 'boom', tell = G.t - (E.fxT || 0) > 0.12; if (tell) E.fxT = G.t;
    if (E.k === 'coil') {
      dmg = Math.min(dmg * (fire ? FERRY.fire : 1), Math.max(0, FERRY.coils * F.max - F.took));
      if (dmg <= 1e-6) { if (tell) net.broadcast({ t: 'fx', k: 'fclink', x: r1(E.x), y: r1(E.y) }); if (by != null && !G.said.ferryCoils) { G.said.ferryCoils = true; poop('ferryCoils', by, true); sendBoss(); } return; }
      F.took += dmg; E.hot = G.t + 0.15;
    } else { dmg *= F.st === 4 ? FERRY.inside : FERRY.head; F.vis += dmg; F.hot = G.t + 0.15; }
    F.hp -= dmg; if (tell) net.broadcast({ t: 'fx', k: 'fhit', x: r1(E.x), y: r1(E.y), h: E.k === 'ferry' ? 1 : 0 });
    if (F.hp <= 1e-6) return killFerry(F, by, kind);
    if (!F.rage && F.hp < F.max / 2) { F.rage = 1; net.broadcast({ t: 'fx', k: 'froar', x: r1(F.x), y: r1(F.y) }); noise(F.x, F.y, 600); poop('ferryRage', by, true); }
    if (F.st === 4 && F.vis >= FERRY.flinch * F.max) { ferryOut(F); if (!G.said.ferryFlinch) { G.said.ferryFlinch = true; poop('ferryFlinch', by, true); } }
    G.bossT = Math.max(G.bossT || 0, 0.8);
  }
  function ferryOut(E) { E.st = 2; E.open = 0; E.pT = FERRY.punch * (E.rage ? FERRY.rage : 1); E.sT = 1.5; E.bx = -1; const b = E.x; net.broadcast({ t: 'fx', k: 'fout', x: r1(b), y: r1(E.y) }); sendBoss(); }
  function killFerry(E, by, kind) {
    winGadget();
    const n = net.players.size, w = G.w, inside = E.st === 4; E.st = 7; E.t = 4; E.dead = 1; E.open = 1; E.bx = -1;
    net.broadcast({ t: 'fx', k: 'fdie', x: r1(E.x), y: r1(E.y) }); noise(E.x, E.y, 600);
    for (let k = 0; k < 8 + n * 2; k++) spawnEnt(k % 4 === 3 ? 'shard' : 'ore', E.x + (Math.random() - 0.5) * 30, E.y - 6, (Math.random() - 0.5) * 260, -120 - Math.random() * 200);
    if (by != null) { const st = G.stats[by]; st && st.kills++; }
    moodBy(-0.12); poop('ferryDead', by, true);
    diary(by != null ? `${nameOf(by)} killed the Ferryman${inside || kind === 'kick' ? ' with its head in the Rig' : ''}` : 'The Ferryman died');
    G.run.sk = givePoints(G.run.sk, 1); net.broadcast({ t: 'sk', sk: G.run.sk, why: 1 }); // a skill point for every one of the seven
    if (!TEST) setTimeout(() => G.running && G.w === w && !G.over && (by != null ? bark(by, 'ferryDead', true) : radio('ferryDead')), 2600);
    sendBoss();
  }
  // a kind planet's Ferryman: the drop lever pays its fare out of the hopper, and it lets go
  function payToll(from) {
    const E = ferryOf(), R = G.rig, want = FERRY.toll(net.players.size); if (!E || E.st !== 6) return false;
    if (R.ore < want) { poop('ferryBroke', from, true); return false; }
    R.ore -= want; E.st = 7; E.t = 4; E.paid = 1; E.open = 0; moodBy(0.12); winGadget(); poop('ferryPaid', from, true); diary(`${nameOf(from)} paid the Ferryman its fare, ${want} ore, and it let the Rig go`);
    net.broadcast({ t: 'fx', k: 'fpaid', x: r1(E.x), y: r1(E.y) });
    G.run.sk = givePoints(G.run.sk, 1); net.broadcast({ t: 'sk', sk: G.run.sk, why: 1 });
    const w = G.w; if (!TEST) setTimeout(() => G.running && G.w === w && !G.over && bark(from, 'ferryPaid', true), 2600);
    sendRig(); sendBoss(); return true;
  }
  // every frame: where its head is, what it is doing, the squeeze
  function hostFerry(dt) {
    const E = ferryOf(), R = G.rig; if (!E || G.over || G.simOff) return E;
    if (E.st === 0) { if (R.done && !R.last && R.cy >= R.stopCy) wakeFerry(E, null, false); return E; }
    const P = ferryPath(), path = [...P.pts, P.rest], rest = P.rest, S = P.side, put = (x, y) => { E.x = x; E.y = y; };
    if (E.st === 7) { // going: back down into its pool
      E.t -= dt; E.q = Math.max(0, E.t / 4); put(...along(path, E.q));
      if (E.t <= 0) { for (const c of coilsOf()) G.ents.delete(c.id); G.ents.delete(E.id); sendBoss(); }
      return E;
    }
    if (E.st === 1) { E.t -= dt; E.q = Math.min(1, 1 - E.t / FERRY.rise); put(...along(path, E.q)); E.fc = S > 0 ? 1 : 0; if (E.t <= 0) { E.q = 1; E.st = E.calm ? 6 : 2; E.sT = 2.5; E.pT = FERRY.punch * 0.6; sendBoss(); } return E; }
    const sway = [Math.sin(G.t * 1.3) * 4, Math.sin(G.t * 0.9) * 6], hold = E.st >= 2 && E.st <= 5;
    if (hold && R.hull > FERRY.floor) { R.hull = Math.max(FERRY.floor, R.hull - FERRY.squeeze * (E.rage ? 1.3 : 1) * dt); if ((E.sq += dt) > 1) { E.sq = 0; sendRig(); } }
    if (E.st === 6) { put(rest[0] + sway[0], rest[1] + sway[1]); E.fc = S > 0 ? 1 : 0; return E; }
    if (E.st === 2) {
      put(rest[0] + sway[0], rest[1] + sway[1]); E.fc = S > 0 ? 1 : 0; E.open = 0;
      if ((E.pT -= dt) <= 0) { // a knock on the hull, then its teeth through it, where somebody is inside if anybody is
        const ins = critCtx.bodies.filter(([id, bx, by]) => id != null && RIG.insideRig(R, bx, by - 13)), pick = ins[Math.floor(Math.random() * ins.length)];
        E.ky = pick ? pick[2] - 13 - R.cy * CELL : 60 + Math.random() * (RIG.RH * CELL - 140); E.st = 3; E.t = FERRY.knock; E.kn = 0;
        if (!G.said.ferryKnock) { G.said.ferryKnock = true; poop('ferryKnock', null, true); }
        return E;
      }
      if ((E.sT -= dt) <= 0) { // a snap at whoever is outside within reach
        let best = null, bd = FERRY.reach; for (const [id, bx, by] of critCtx.bodies) { if (id == null || RIG.insideRig(R, bx, by - 13)) continue; const d = Math.hypot(bx - rest[0], by - 13 - rest[1]); if (d < bd) { bd = d; best = [bx, by - 13]; } }
        if (best) { E.st = 5; E.ph = 0; E.t = FERRY.wind; E.tgt = best; E.fc = best[0] < rest[0] ? 1 : 0; net.broadcast({ t: 'fx', k: 'fhiss', x: r1(E.x), y: r1(E.y) }); } else E.sT = 0.5;
      }
      return E;
    }
    if (E.st === 5) {
      const T = E.tgt; E.t -= dt; E.open = E.ph >= 0 ? 1 : 0;
      if (E.ph === 0) { const k = 1 - E.t / FERRY.wind; put(rest[0] - (T[0] - rest[0]) * 0.12 * k, rest[1] - (T[1] - rest[1]) * 0.12 * k); if (E.t <= 0) { E.ph = 1; E.t = 0.22; } }
      else if (E.ph === 1) { const k = 1 - Math.max(0, E.t) / 0.22; put(rest[0] + (T[0] - rest[0]) * k, rest[1] + (T[1] - rest[1]) * k); if (E.t <= 0) { E.ph = 2; E.t = 0.5; for (const [id, bx, by] of critCtx.bodies) if (id != null && Math.hypot(bx - E.x, by - 13 - E.y) < 20) { critCtx.hurt(id, FERRY.bite, 'ferry', (E.fc ? -1 : 1) * 220); net.broadcast({ t: 'fx', k: 'fbite', x: r1(E.x), y: r1(E.y) }); break; } } }
      else { const k = Math.max(0, E.t) / 0.5; put(rest[0] + (T[0] - rest[0]) * k, rest[1] + (T[1] - rest[1]) * k); if (E.t <= 0) { E.st = 2; E.open = 0; E.sT = FERRY.strike * (E.rage ? FERRY.rage : 1); } }
      return E;
    }
    const wallX = S < 0 ? R.cx * CELL : (R.cx + RIG.RW) * CELL, y = R.cy * CELL + Math.max(24, Math.min(RIG.RH * CELL - 40, E.ky || 100));
    if (E.st === 3) { // the knock: it draws back and slams the hull, twice, then bites through
      E.t -= dt; const k = (FERRY.knock - E.t) / FERRY.knock, beat = (k * 2) % 1; put(wallX + S * (18 + 26 * Math.sin(beat * Math.PI)), y); E.fc = S > 0 ? 1 : 0;
      if (Math.floor(k * 2) > E.kn - 1 && E.kn < 2 && beat > 0.85) { E.kn++; net.broadcast({ t: 'fx', k: 'fknock', x: r1(wallX), y: r1(y) }); noise(wallX, y, 300); }
      if (E.t <= 0) {
        let b = RIG.breach(R, S, y - R.cy * CELL); if (!b) b = R.breaches.filter(q => q[1] === S).sort((p, q) => Math.abs(p[2] - (y - R.cy * CELL)) - Math.abs(q[2] - (y - R.cy * CELL)))[0];
        if (!b) { E.st = 2; E.pT = FERRY.punch; return E; }
        E.st = 4; E.bx = b[0]; E.t = FERRY.inT; E.vis = 0; E.nT = 0.9; E.open = 1; const q = RIG.breachPx(R, b); put(q.x, q.y);
        net.broadcast({ t: 'fx', k: 'fpunch', x: r1(wallX), y: r1(q.y) }); noise(q.x, q.y, 500); poop(G.said.ferryIn ? 'ferryIn2' : 'ferryIn', null, !G.said.ferryIn); G.said.ferryIn = true; sendRig(); sendBoss();
      }
      return E;
    }
    if (E.st === 4) { // in through the hull: it bites whoever is near the breach, until its time is up or it has had enough
      const b = R.breaches.find(q => q[0] === E.bx);
      if (!b) { E.hp -= FERRY.flinch * E.max * 0.5; poop('ferryPinch', null, true); if (E.hp <= 1e-6) return killFerry(E, null, 'pinch'), E; ferryOut(E); return E; } // (patched shut round its neck)
      const q = RIG.breachPx(R, b); put(q.x - S * (6 + Math.sin(G.t * 5) * 3), q.y + Math.sin(G.t * 3.7) * 4); E.fc = S > 0 ? 1 : 0;
      if ((E.nT -= dt) <= 0) { E.nT = FERRY.every; for (const [id, bx, by] of critCtx.bodies) if (id != null && Math.hypot(bx - E.x, by - 13 - E.y) < 38) { critCtx.hurt(id, FERRY.nip, 'ferry', -S * 160); net.broadcast({ t: 'fx', k: 'fbite', x: r1(E.x), y: r1(E.y) }); break; } }
      if ((E.t -= dt) <= 0) ferryOut(E);
      return E;
    }
    return E;
  }
  // ---------- the Warden (host): the Works' guardian, the first people's last machine. It stands at one end of its hall (w.ward)
  // and clamps the Rig as it lands. Standing, its armour lets little through: a jackhammer kept on it, or blasts, put it on its
  // knees for a while with the hatch on its back open, and then anything hurts it, and the engineer can rewire its core (it lets the
  // Rig go and fights for the crew). It walks its end of the hall, fires volleys of bolts, sweeps a beam a ducked miner passes under,
  // stomps whoever is close, and lets striders out of its bays. A planet the crew has been kind to has a Warden that only tests them:
  // a miner on every lit plate in the floor at once. A still thing `ward` (r 22, its middle WARD.mid px over the floor) that the host
  // walks (`hold` stops it choosing anything, for tests); st 0 asleep, 1 getting up, 2 fighting, 3 on its knees, 4 testing, 5 rewired or passed, 6 a wreck. at: 0 none, 1 a volley,
  // 2 the beam's warning, 3 the beam, 4 winding up a stomp ----------
  const wardOf = () => { for (const E of G.ents.values()) if (E.k === 'ward') return E; return null; };
  const wardBeamY = () => G.w.ward.y - WARD.beamY;
  // where the beam ends: the first solid grain along it from its belly, the same sum on every machine
  const beamEnd = (E, d) => { const y = wardBeamY(); let x = E.x + d * 30; for (let k = 0; k < 120 && !solidPx(G.w, x, y); k++) x += d * 4; return x; };
  function spawnWard() {
    const N = G.w.ward; if (!net.host || !N || wardOf()) return null;
    const E = spawnEnt('ward', N.hx, N.hy - WARD.mid); Object.assign(E, { st: 0, hp: WARD.hp(net.players.size), rage: 0, calm: 0, t: 0, at: 0, aT: 0, nT: 3, bT: WARD.bay * 0.5, jack: 0, fc: N.side < 0 ? 0 : 1, want: 0, on: 0, pT: 0, k2: 0, hitSet: [] }); E.max = E.hp;
    return E;
  }
  // it gets up when the Rig lands in its hall, or when it is hurt as it stands there (then it fights, whatever the planet's mood)
  function wakeWard(E, by, angry) {
    if (!(E.st === 0 || (angry && E.st === 4))) return; const w = G.w;
    if (E.st === 4) { E.calm = 0; E.st = 2; E.nT = 1; E.want = 0; diary(`${by != null ? nameOf(by) : 'Somebody'} shot at the Warden while it tested the crew`); poop('wardMad', by, true); sendBoss(); return; }
    E.calm = !angry && moodStep(G.run.mood) >= 3 ? 1 : 0; E.st = 1; E.t = WARD.rise;
    net.broadcast({ t: 'fx', k: 'wwake', x: r1(E.x), y: r1(E.y), c: E.calm }); noise(E.x, E.y, 600);
    if (!E.woke) { E.woke = 1; poop(E.calm ? 'wardCalm' : 'ward', by, true); diary(E.calm ? 'The Warden stood up, looked the crew over, and lit three plates in the floor' : 'The Warden stood up and clamped the Rig'); if (!TEST) setTimeout(() => G.running && G.w === w && !G.over && (by != null ? bark(by, 'ward', true) : barkNear(E.x, E.y, 600, 'ward', null, true)), 2600); }
    sendBoss();
  }
  // anything that hurts it. Standing, its armour takes most of it, and a jackhammer or a blast counts toward its knees
  function wardHit(E, by, dmg, kind) {
    const R = G.rig; if (!net.host || G.over || E.st === 6) return;
    if (E.st === 0) { if (R.cy >= R.stopCy) wakeWard(E, by, true); return; }
    if (E.st === 4) wakeWard(E, by, true);
    if (E.st === 1 || E.st === 5) return; // (getting up, or on the crew's side)
    if (kind === 'boom' || kind === 'shot') { if (E.boomT === G.t) return; E.boomT = G.t; } // (one blast is one blow)
    const tell = G.t - (E.fxT || 0) > 0.12; if (tell) E.fxT = G.t;
    if (E.st === 2) {
      const heavy = kind === 'boom' || kind === 'shot'; if (kind === 'jack' || heavy) { E.jack += heavy ? WARD.heavy : 1; E.jackT = G.t; }
      dmg *= WARD.armor; if (tell) net.broadcast({ t: 'fx', k: 'wclank', x: r1(E.x), y: r1(E.y), j: kind === 'jack' || heavy ? 1 : 0 });
      if (E.jack >= WARD.jack) kneelWard(E, by);
      else if (by != null && !G.said.wardArmor && kind !== 'jack' && !heavy) { G.said.wardArmor = true; poop('wardArmor', by, true); }
    } else { dmg *= WARD.open; if (tell) net.broadcast({ t: 'fx', k: 'whit', x: r1(E.x - (E.fc ? -1 : 1) * 16), y: r1(E.y + 6) }); }
    E.hp -= dmg; E.hot = G.t + 0.15;
    if (E.hp <= 1e-6) return killWard(E, by, kind);
    if (!E.rage && E.hp < E.max / 2) { E.rage = 1; net.broadcast({ t: 'fx', k: 'wroar', x: r1(E.x), y: r1(E.y) }); noise(E.x, E.y, 600); poop('wardRage', by, true); }
    G.bossT = Math.max(G.bossT || 0, 0.8);
  }
  function kneelWard(E, by) {
    E.st = 3; E.t = WARD.kneel; E.at = 0; E.jack = 0; net.broadcast({ t: 'fx', k: 'wkneel', x: r1(E.x), y: r1(E.y) }); noise(E.x, E.y, 500);
    poop(G.said.wardKneel ? 'wardKneel2' : 'wardKneel', by, !G.said.wardKneel); G.said.wardKneel = true; sendBoss();
  }
  function killWard(E, by, kind) {
    winGadget();
    const n = net.players.size, w = G.w; E.st = 6; E.at = 0; E.dead = 1;
    net.broadcast({ t: 'fx', k: 'wdie', x: r1(E.x), y: r1(E.y) }); noise(E.x, E.y, 700);
    for (let k = 0; k < 10 + n * 2; k++) spawnEnt(k % 3 === 2 ? 'shard' : 'ore', E.x + (Math.random() - 0.5) * 40, E.y - 6, (Math.random() - 0.5) * 260, -120 - Math.random() * 200);
    if (by != null) { const st = G.stats[by]; st && st.kills++; }
    poop('wardDead', by, true); diary(by != null ? `${nameOf(by)} put the Warden down for good` : 'The Warden fell, and stayed down');
    G.run.sk = givePoints(G.run.sk, 1); net.broadcast({ t: 'sk', sk: G.run.sk, why: 1 }); // a skill point for every one of the seven
    if (!TEST) setTimeout(() => G.running && G.w === w && !G.over && (by != null ? bark(by, 'wardDead', true) : radio('wardDead')), 2600);
    sendRig(); sendBoss();
  }
  // the engineer at its open core: it lets the Rig go, and fights for the crew from then on
  function wireWard(from, E) {
    if (E.st !== 3) { poop('wardWireUp', from); return; }
    if (G.cast[from] !== 'pip') { poop('wardWireNo', from); return; }
    const w = G.w; E.st = 5; E.ally = 1; E.at = 0; E.nT = 1; E.by = from; winGadget();
    net.broadcast({ t: 'fx', k: 'wwired', x: r1(E.x), y: r1(E.y), by: from }); const st = G.stats[from]; st && (st.rewired = (st.rewired || 0) + 1);
    poop('wardWired', from, true); diary(`${nameOf(from)} rewired the Warden's core, and it let the Rig go`);
    G.run.sk = givePoints(G.run.sk, 1); net.broadcast({ t: 'sk', sk: G.run.sk, why: 1 });
    if (!TEST) setTimeout(() => G.running && G.w === w && !G.over && bark(from, 'wardWired', true), 2600);
    sendRig(); sendBoss();
  }
  // a kind planet's Warden: every lit plate stood on at once, and it stands aside
  function passWard(E) {
    winGadget();
    const w = G.w; E.st = 5; E.passed = 1; E.at = 0; net.broadcast({ t: 'fx', k: 'wpass', x: r1(E.x), y: r1(E.y) });
    poop('wardPassed', null, true); diary('The crew stood on the Warden\'s plates together, and it let the Rig go');
    G.run.sk = givePoints(G.run.sk, 1); net.broadcast({ t: 'sk', sk: G.run.sk, why: 1 });
    if (!TEST) setTimeout(() => G.running && G.w === w && !G.over && radio('wardPassed'), 2600);
    sendRig(); sendBoss();
  }
  // every frame: where it walks, what it does
  function hostWard(dt) {
    const E = wardOf(), R = G.rig, N = G.w.ward; if (!E || !N || G.over || G.simOff) return E;
    if (E.st === 0) { if (R.done && !R.last && R.cy >= R.stopCy) wakeWard(E, null, false); return E; }
    if (E.st === 6) return E;
    if (E.st === 1) { if ((E.t -= dt) <= 0) { E.st = E.calm ? 4 : 2; E.nT = 1.5; sendBoss(); } return E; }
    if (E.st === 3) { if ((E.t -= dt) <= 0) { E.st = 2; E.nT = 1.2; net.broadcast({ t: 'fx', k: 'wup', x: r1(E.x), y: r1(E.y) }); sendBoss(); } return E; }
    const alive = critCtx.bodies.filter(b => b[0] != null);
    if (E.st === 4) { // the test: a miner on every lit plate at once, for a moment
      E.want = Math.max(1, Math.min(N.plates.length, alive.length)); const lit = N.plates.slice(0, E.want);
      const on = lit.filter(p => alive.some(([, bx, by]) => Math.abs(bx - p.x) < 10 && Math.abs(by - p.y) < 6)).length;
      if (on >= E.want) { if ((E.pT += dt) >= WARD.plates) passWard(E); } else E.pT = 0;
      if (on !== E.on) { E.on = on; sendBoss(); }
      return E;
    }
    const d = E.fc ? -1 : 1;
    if (E.st === 5) { // on the crew's side (rewired): it shoots the creatures that come into its hall
      if (!E.ally || (E.nT -= dt) > 0) return E;
      E.nT = 1.4; let best = null, bd = 300; for (const o of G.ents.values()) { if (!CRITTER[o.k] || o.ally || o.k === 'queen') continue; const q = Math.hypot(o.x - E.x, o.y - E.y); if (q < bd && sees(G.w, E.x + d * 30, E.y - 6, o.x, o.y)) { bd = q; best = o; } }
      if (best) { E.fc = best.x < E.x ? 1 : 0; const dd = E.fc ? -1 : 1; fireBolt({ x: E.x + dd * 30, y: E.y - 6, ally: 1, id: E.id }, Math.atan2(best.y - E.y + 6, best.x - E.x - dd * 30)); }
      return E;
    }
    // st 2: the fight
    const rate = E.rage ? WARD.rage : 1, rx0 = R.cx * CELL, rx1 = (R.cx + RIG.RW) * CELL, lo = N.side < 0 ? N.x0 + 30 : rx1 + 40, hi = N.side < 0 ? rx0 - 40 : N.x1 - 30;
    if (E.jack > 0 && G.t - (E.jackT || 0) > 0.8) E.jack = Math.max(0, E.jack - dt * 4);
    if ((E.bT -= dt) <= 0) { // a strider out of a bay
      E.bT = WARD.bay * rate;
      if ([...G.ents.values()].filter(o => o.k === 'strider' && o.bay).length < WARD.bays) { const b = N.bays[Math.random() < 0.5 ? 0 : 1], S = spawnEnt('strider', b.x, b.y); S.st = 1; S.bay = 1; net.broadcast({ t: 'fx', k: 'mwake', x: r1(b.x), y: r1(b.y) }); if (!G.said.wardBay) { G.said.wardBay = true; poop('wardBay', null, true); } }
    }
    let tg = null, bd = 1e9; for (const [id, bx, by] of alive) { if (RIG.insideRig(R, bx, by - 13) || bx < N.x0 - 40 || bx > N.x1 + 40 || by < N.y - 220 || by > N.y + 40) continue; const q = Math.abs(bx - E.x) + Math.abs(by - N.y) * 0.5; if (q < bd) { bd = q; tg = [id, bx, by]; } }
    if (E.at === 0) {
      if (E.hold) return E;
      if (tg) E.fc = tg[1] < E.x ? 1 : 0;
      const goal = Math.max(lo, Math.min(hi, tg ? tg[1] + (tg[1] < E.x ? 80 : -80) : N.hx)), dx = goal - E.x;
      if (Math.abs(dx) > 4) { E.x += Math.sign(dx) * Math.min(Math.abs(dx), WARD.walk * dt); E.walk = 1; } else E.walk = 0;
      if (tg && (E.nT -= dt) <= 0) {
        const near = Math.abs(tg[1] - E.x) < WARD.stompR * 0.6 && tg[2] > N.y - 10;
        E.at = near ? 4 : (E.k2++ & 1) ? 2 : 1; E.aT = near ? WARD.stompWind : E.at === 2 ? WARD.warn : 0; E.n = 0; E.hitSet = [];
        if (E.at === 2) { net.broadcast({ t: 'fx', k: 'wwarn', x: r1(E.x), y: r1(wardBeamY()) }); if (!G.said.wardBeam) { G.said.wardBeam = true; poop('wardBeam', null, true); } }
      }
      return E;
    }
    E.walk = 0;
    if (E.at === 1) { // a volley: bolts at whoever is nearest, a beat apart
      if ((E.aT -= dt) <= 0) {
        if (tg) { E.fc = tg[1] < E.x ? 1 : 0; const dd = E.fc ? -1 : 1; fireBolt({ x: E.x + dd * 30, y: E.y - 6, ally: 0, id: E.id }, Math.atan2(tg[2] - 13 - (E.y - 6), tg[1] - (E.x + dd * 30))); }
        E.aT = WARD.vGap; if (++E.n >= WARD.volley) { E.at = 0; E.nT = WARD.gap * rate; }
      }
      return E;
    }
    if (E.at === 2) { if ((E.aT -= dt) <= 0) { E.at = 3; E.aT = WARD.beam; net.broadcast({ t: 'fx', k: 'wbeam', x: r1(E.x), y: r1(wardBeamY()) }); } return E; }
    if (E.at === 3) { // the beam along the hall at its belly's height, a moment long: whoever stands in it is burnt; rolling under it or in the air over it, it misses
      const y = wardBeamY(), x2 = beamEnd(E, d), a = Math.min(E.x, x2), b = Math.max(E.x, x2);
      for (const [id, bx, by] of alive) { if (E.hitSet.includes(id) || bx < a || bx > b) continue; const h = (id === net.myId ? myFlags() & 12 : (posOf(id) || {}).l & 12) ? 16 : 24; if (by - y > 0 && by - y < h) { E.hitSet.push(id); critCtx.hurt(id, WARD.beamDmg, 'beam', d * 160); } }
      if ((E.aT -= dt) <= 0) { E.at = 0; E.nT = WARD.gap * rate; }
      return E;
    }
    if (E.at === 4) { // a stomp: it rears and brings a foot down, and the floor jumps under anyone near
      if ((E.aT -= dt) <= 0) {
        net.broadcast({ t: 'fx', k: 'wstomp', x: r1(E.x + d * 8), y: r1(N.y) }); noise(E.x, N.y, 500);
        for (const [id, bx, by] of alive) if (Math.abs(bx - E.x) < WARD.stompR && Math.abs(by - N.y) < 6 && !RIG.insideRig(R, bx, by - 13)) critCtx.hurt(id, WARD.stomp, 'wstomp', (bx < E.x ? -1 : 1) * 220);
        E.at = 0; E.nT = WARD.gap * rate;
      }
      return E;
    }
    return E;
  }
  // ---------- the Queen (everyone): how she is drawn, her bar, and feeding her ----------
  function drawQueen(E, f) {
    const K = KIND.queen, st = (f >> 1) & 7, stuck = !!(f & 16), rage = (f >> 5) & 3, t = G.t; let fr = K.frames[0], jx = 0, jy = 0;
    if (stuck) fr = K.frames[0];
    else if (st === 0) jy = Math.floor(t * 0.8) & 1;                                     // asleep: she breathes
    else if (st === 2) fr = K.frames[(Math.floor(t * 7) & 1) ? 2 : 0];                   // at the hull
    else if (st === 3) { fr = K.frames[4]; jx = (Math.floor(t * 16) & 1) ? 1 : -1; }     // on her back, legs going
    else if (st === 4) { fr = K.frames[3]; jx = Math.floor(t * 30) & 1; }                // reared
    else if (st === 5) fr = K.frames[2];                                                 // the lunge
    else fr = K.frames[Math.floor(t * (st === 1 ? 6 + rage * 2 : 4)) & 1];
    const tint = stuck ? [0.8, 0.9, 0.6] : (G.qFlash || 0) > t ? [1.7, 1.5, 1.5] : st === 0 ? [0.7, 0.7, 0.8] : rage === 2 ? [1.15, 0.72, 0.66] : rage === 1 ? [1.08, 0.86, 0.8] : null;
    view.sprite(E.x - 40 + jx, E.y + K.r - 47 + jy, fr, !!(f & 1), tint);
    if (stuck) { for (const o of [-26, -9, 6, 20]) view.sprite(E.x + o, E.y + 3, SP.foam); return; }
    const d = (f & 1) ? -1 : 1;
    if (st === 0 && (E.sndT || 0) < t) { E.sndT = t + 2.6; playAt('soft', E.x, E.y, 0.5, 0.35); part(E.x + d * 34, E.y - 14, d * 8, -14, [0.8, 0.8, 0.9], { t: 1.6, g: -6 }); }
    else if ((st === 1 || st === 6 || st === 7) && (E.sndT || 0) < t) { E.sndT = t + 0.36; playAt('thud', E.x, E.y, 0.5, 0.7); part(E.x - d * 10, E.y + 12, -d * 30, -30, [0.5, 0.45, 0.42], { t: 0.5 }); }
    else if (st === 3 && (E.sndT || 0) < t) { E.sndT = t + 0.3; playAt('slime', E.x, E.y, 0.4, 1.7); }
    else if (st === 5) for (let k = 0; k < 2; k++) part(E.x - d * 20, E.y + 10, -d * (40 + Math.random() * 60), -Math.random() * 60, [0.55, 0.5, 0.46], { t: 0.5 });
    if (!bossEl.hidden) { const p = view.toScreen(E.x, E.y - (st === 3 ? 30 : 44)); bossEl.style.left = p.x + 'px'; bossEl.style.top = p.y + 'px'; G.bossSeen = G.t; }
    if ((f & 128) && st !== 3 && Math.random() < 0.3) part(E.x + (Math.random() - 0.5) * 52, E.y - 18 - Math.random() * 10, 0, -20, [1, 0.9, 0.6], { t: 0.3, gl: true, g: 0 }); // just got up: her plates are shut tight
  }
  // the Broodmother and her bulbs (everyone). f: her state, the way she faces (16), spitting (32); a bulb's state and whether it is burning (4)
  const openBulb = () => { for (const E of G.ents.values()) if (E.k === 'bulb') { const q = net.host ? E.st : (E.f | 0) & 3; if (q === 1 || q === 3) return E; } return null; };
  function drawBrood(E, f) {
    const K = KIND.brood, st = f & 7, flip = !!(f & 16), t = G.t, up = st === 1 || st === 6;
    const fr = K.frames[st === 2 ? 3 : (f & 32) ? 2 : Math.floor(t * (up ? 1.8 : 0.7)) & 1];
    view.sprite(E.x - 48, E.y - 38, fr, flip, st === 0 ? [0.6, 0.64, 0.74] : st === 2 ? [0.85, 0.8, 0.7] : null);
    if (st !== 0 && st !== 2) view.light(E.x, E.y - 22, 3.4, st === 6 || st === 7 ? [1, 0.9, 0.55] : [0.45, 1, 0.75], 0.5 + 0.2 * Math.sin(t * 2));
    if (up && Math.random() < 0.3) part(E.x + (Math.random() - 0.5) * 84, E.y - 40 - Math.random() * 8, (Math.random() - 0.5) * 14, -8 - Math.random() * 14, [0.72, 1, 0.6], { t: 1.6, g: -4, gl: true });
    if (st === 0 && (E.sndT || 0) < t) { E.sndT = t + 3.1; playAt('soft', E.x, E.y, 0.5, 0.3); }
    // what she feeds on: motes of light from the open bulb to her mouth, through whatever is in between. Follow them
    const o = up ? openBulb() : null;
    if (o && (E.moteT || 0) < t) { E.moteT = t + 0.08; const tx = E.x + (flip ? -8 : 8), ty = E.y + 8, dx = tx - o.x, dy = ty - o.y, d = Math.hypot(dx, dy) || 1, v = 170, u = Math.random(); part(o.x + dx * u * 0.9, o.y + dy * u * 0.9 + (Math.random() - 0.5) * 5, dx / d * v, dy / d * v, st === 6 ? [0.95, 0.85, 0.3] : [0.5, 1, 0.75], { t: Math.min(0.5, d * (1 - u * 0.9) / v), g: 0, gl: true, s: 2 }); }
    if (!bossEl.hidden) { const p = view.toScreen(E.x, E.y - 48); bossEl.style.left = p.x + 'px'; bossEl.style.top = p.y + 'px'; G.bossSeen = G.t; }
  }
  // ---------- the Warden (everyone): how it is drawn, its beam and its plates. f: st in three bits, facing 8, what it is doing (at)
  // in three bits from 16, rage 128, hurt 256, rewired 512 ----------
  function drawWard(E, f) {
    const K = KIND.ward, N = G.w.ward, st = f & 7, flip = !!(f & 8), at = (f >> 4) & 7, rage = !!(f & 128), hot = !!(f & 256), ally = !!(f & 512), t = G.t, d = flip ? -1 : 1;
    const moved = Math.abs(E.x - (E.lx ?? E.x)) > 0.05; E.lx = E.x; if (moved) E.wt = t + 0.2;
    const fr = st === 6 ? K.frames[3] : st === 3 || st === 0 ? K.frames[st === 3 ? 2 : 0] : (E.wt || 0) > t ? K.frames[Math.floor(t * 4) & 1] : K.frames[0];
    const jx = at === 4 ? (Math.floor(t * 24) & 1) : 0, fy = N ? N.y : E.y + WARD.mid;
    const tint = hot ? [1.7, 1.5, 1.4] : st === 0 ? [0.62, 0.66, 0.72] : st === 6 ? [0.7, 0.66, 0.62] : null;
    view.sprite(E.x - 36 + jx, fy - 60, fr, flip, tint);
    if (st === 6) { if (Math.random() < 0.05) part(E.x + (Math.random() - 0.5) * 40, fy - 16, 0, -20, [0.5, 0.5, 0.5], { t: 1.2, g: -8 }); return; }
    // its eye: dark asleep, red fighting, amber testing, green on the crew's side
    const low = st === 3 ? 12 : 0, eye = st === 0 ? null : ally || (st === 5) ? [0.45, 1, 0.6] : st === 4 || (st === 1 && E.calm) ? [1, 0.8, 0.35] : rage ? [1, 0.25, 0.2] : [1, 0.42, 0.28];
    if (eye) { const ex = E.x + (flip ? -(47 - 36) - 10 : 47 - 36), ey = fy - 60 + 5 + low; view.rect(ex, ey, 10, 2, eye, true); view.light(E.x + d * 16, ey + 4, 5, eye, 0.75); view.light(E.x - d * 4, fy - 30 + low, 6, [0.75, 0.82, 0.85], 0.32); } // (its eye, and the glow of its own works through the plates, so the crew can see what they are fighting)
    // the core on its back: shut, a dull glow; open (on its knees), bright and humming
    const cx = E.x - d * 26, cy = fy - 60 + 20 + low; if (st === 3) { view.rect(cx - 3, cy - 3, 6, 6, [0.6, 0.95, 1], true); view.light(cx, cy, 4, [0.5, 0.9, 1], 0.8 + 0.3 * Math.sin(t * 9)); if (Math.random() < 0.3) part(cx, cy, (Math.random() - 0.5) * 40, -20 - Math.random() * 30, [0.6, 0.95, 1], { t: 0.4, gl: true, g: 0 }); }
    else if (st !== 0) view.light(cx, cy, 1.6, [0.4, 0.7, 0.9], 0.25);
    // the beam: a thin red line while it warms up, then a bar of light along the hall at its belly's height
    if (at === 2 || at === 3) {
      const y = fy - WARD.beamY, x0 = E.x + d * 18, x2 = beamEnd(E, d), a = Math.min(x0, x2), L = Math.abs(x2 - x0);
      if (at === 2) { if ((Math.floor(t * 14) & 1) || Math.random() < 0.3) view.rect(a, y, L, 1, [1, 0.25, 0.2], true); view.light(x0, y, 2.4, [1, 0.3, 0.2], 0.7); }
      else { view.rect(a, y - 1, L, 3, [1, 0.85, 0.7], true); view.rect(a, y - 2, L, 1, [1, 0.35, 0.25], true); view.rect(a, y + 2, L, 1, [1, 0.35, 0.25], true); for (let x = 0; x < L; x += 26) view.light(a + x, y, 3, [1, 0.4, 0.3], 0.55); if (Math.random() < 0.6) sparks(x2, y, 2, [1, 0.7, 0.4]); if ((E.sndT || 0) < t) { E.sndT = t + 0.25; playAt('field', x0, y, 0.5, 2.2); } }
    }
    if (st === 0 && (E.sndT || 0) < t) { E.sndT = t + 3.3; playAt('field', E.x, E.y, 0.25, 0.4); }
    if (st === 2 && (E.wt || 0) > t && (E.stepT || 0) < t) { E.stepT = t + 0.5; playAt('thud', E.x, fy, 0.5, 0.45); part(E.x, fy - 1, (Math.random() - 0.5) * 30, -10, [0.4, 0.42, 0.4], { t: 0.4 }); }
    if (!bossEl.hidden) { const p = view.toScreen(E.x, fy - 70 + low); bossEl.style.left = p.x + 'px'; bossEl.style.top = p.y + 'px'; G.bossSeen = G.t; }
  }
  // the plates in the Warden's floor: dark, lit while it tests the crew, green under a miner
  function drawPlates() {
    const N = G.w.ward; if (!N) return; const b = G.boss, test = b && b.k === 'ward' && (b.st === 4 || (b.st === 1 && b.calm)), want = test ? b.want || 0 : 0;
    N.plates.forEach((p, i) => {
      const lit = i < want, on = lit && [...G.players.values()].some(P => { const s = P.id === net.myId ? G.me : P.s; return s && !s.d && Math.abs(s.x - p.x) < 10 && Math.abs(s.y - p.y) < 6; });
      view.rect(p.x - 9, p.y - 1, 18, 1, on ? [0.5, 1, 0.6] : lit ? [1, 0.75, 0.3] : [0.25, 0.3, 0.28], lit); if (lit) view.light(p.x, p.y - 3, 3, on ? [0.5, 1, 0.6] : [1, 0.75, 0.3], 0.5 + (on ? 0.2 : 0.15 * Math.sin(G.t * 4 + i)));
    });
  }
  // ---------- the Ferryman (everyone): how it is drawn, and its bar ----------
  // its body: rounds of hide every few px along the line from where it sleeps, through its coils, to the back of its head. Coming up
  // and going down, only the part behind its head is drawn. A row of lights runs along it
  function drawFerry(E, f) {
    const N = G.w.ferry; if (!N) return; const st = f & 7, flip = !!(f & 8), open = !!(f & 16), hot = !!(f & 32), dead = !!(f & 1024), t = G.t, part1 = st === 1 || st === 7;
    const C = coilsOf(), n = part1 ? Math.min(C.length, Math.floor(((f >> 6) & 15) / 15 * (C.length + 1))) : C.length, d = flip ? -1 : 1;
    const pts = [[N.hx, N.hy]]; for (let k = 0; k < n; k++) pts.push([C[k].x, C[k].y]); pts.push([E.x - d * 22, E.y + 2]);
    const tint = dead ? [0.55, 0.6, 0.58] : hot ? [1.6, 1.35, 1.3] : st === 6 || (st === 7 && !dead) ? [0.9, 0.95, 0.85] : null, step = Math.floor(t * 9);
    let j = 0; for (let k = 1; k < pts.length; k++) { const a = pts[k - 1], b = pts[k], l = Math.hypot(b[0] - a[0], b[1] - a[1]), m = Math.max(1, Math.round(l / 5)); for (let i = 0; i < m; i++, j++) { const u = i / m; view.sprite(Math.round(a[0] + (b[0] - a[0]) * u) - 11, Math.round(a[1] + (b[1] - a[1]) * u) - 11, KIND.coil.frames[!dead && (j + step) % 9 === 0 ? 1 : 0], false, tint); } }
    if (!dead) { for (const c of C) view.light(c.x, c.y, 2.2, [0.45, 0.9, 0.7], 0.32); view.light(E.x - d * 6, E.y, 2.4, [0.45, 0.9, 0.7], 0.3); } // (its hide shines a little wet in its own lights, so the crew can see where it lies)
    view.sprite(Math.round(E.x) - 30, Math.round(E.y) - 15, KIND.ferry.frames[hot ? 2 : open ? 1 : 0], flip, dead ? [0.55, 0.6, 0.58] : hot ? [1.6, 1.35, 1.3] : null);
    const lx = E.x + d * 15, ly = E.y - 6; if (!dead) view.light(lx, ly, st === 6 ? 3.6 : 3, st === 6 || (st === 7 && !dead) ? [1, 0.85, 0.45] : [0.7, 1, 0.6], 0.55 + 0.2 * Math.sin(t * 2.3));
    if (!dead && Math.random() < 0.08) part(lx, ly + 3, (Math.random() - 0.5) * 6, 6, st === 6 ? [1, 0.85, 0.45] : [0.75, 1, 0.65], { t: 1.2, g: 8, gl: true });
    if (st === 4 && Math.random() < 0.3) part(E.x - d * 14, E.y + (Math.random() - 0.5) * 16, (Math.random() - 0.5) * 30, 20, [0.6, 0.75, 0.8], { t: 0.6, g: 200 }); // (water off it, inside the Rig)
    if ((E.sndT || 0) < t && st !== 0) { E.sndT = t + (st === 4 ? 0.5 : 2.4); playAt(st === 4 ? 'slime' : 'soft', E.x, E.y, st === 4 ? 0.6 : 0.4, st === 4 ? 0.7 : 0.3); }
    if (!bossEl.hidden && bossEl.classList.contains('ferry')) { const R = G.rig, p = view.toScreen((R.cx + RIG.RW / 2) * CELL, R.cy * CELL - 30); bossEl.style.left = Math.max(170, Math.min(innerWidth - 170, p.x)) + 'px'; bossEl.style.top = Math.max(96, Math.min(innerHeight * 0.45, p.y)) + 'px'; G.bossSeen = G.t; }
  }
  function drawBulb(E, f) {
    const st = f & 3, t = G.t, beat = 0.8 + 0.3 * Math.sin(t * 5 + E.id);
    view.sprite(E.x - 10, E.y - 10, KIND.bulb.frames[st], false, st === 1 ? [beat, beat, beat] : null);
    if (st === 1) view.light(E.x, E.y, 2.4, [0.5, 1, 0.75], 0.55 + 0.3 * Math.sin(t * 5 + E.id)); else if (st === 3) view.light(E.x, E.y, 1.8, [0.95, 0.85, 0.3], 0.45);
    if (f & 4) { for (let k = 0; k < 2; k++) part(E.x + (Math.random() - 0.5) * 10, E.y + (Math.random() - 0.5) * 10, (Math.random() - 0.5) * 120, -40 - Math.random() * 90, k ? [1, 0.6, 0.2] : [1, 0.9, 0.5], { t: 0.4, gl: true }); if ((E.sndT || 0) < t) { E.sndT = t + 0.2; playAt('slime', E.x, E.y, 0.5, 1.6); } }
    const b = G.boss; if ((st === 1 || st === 3) && b && b.k === 'brood' && b.hp < 0.999) { view.rect(E.x - 11, E.y - 17, 22, 3, [0.04, 0.07, 0.05]); view.rect(E.x - 10, E.y - 16, Math.max(1, Math.round(20 * b.hp)), 1, st === 3 ? [0.95, 0.85, 0.3] : [0.5, 1, 0.75], true); }
  }
  const bossEl = div('kr-boss'); bossEl.hidden = true; bossEl.innerHTML = '<b>THE QUEEN</b><i><u></u></i><small></small>';
  function gotBoss(m) { G.boss = m.id ? m : null; paintBoss(); }
  // the Glass's last hall has a bar of its own while the drill is on the plug: how far through, and what is stopping it (everyone works it out from the Rig's numbers)
  // ---------- the heart's final fight (finale.js): its defences, the heart, then the kick. The host's ----------
  const heartAt = () => ({ x: (G.w.heart.x + 0.5) * TILE, y: (G.w.heart.y + 0.5) * TILE });
  function sendFin() { const F = G.fin; net.broadcast({ t: 'fin', f: F ? { ph: F.ph, n: F.knots.length, of: F.of, hp: Math.max(0, Math.round(F.hp)), max: F.max, k: F.kicks, need: FIN.kicks, s: Math.ceil(F.stallT), e: F.end || '', can: F.can, g: F.ghost ? 1 : 0 } : null }); }
  // the bone round the heart: grown while the knots hold it, gone when they are dead (only where there is air, or that bone)
  function sheath(on) { const h = heartAt(), w = G.w; sheathCells(h.x, h.y, (x, y) => { const m = w.mat[y * CW + x]; if (on ? m === M.AIR : m === M.BONE) setCell(w, y * CW + x, on ? M.BONE : M.AIR); }); }
  function startFin() {
    const n = net.players.size, h = heartAt(), F = G.fin = { ph: 1, knots: [], of: 0, hp: 0, max: FIN.hp(n), waveT: 5, beatT: 1, beats: 0, warnT: 0, stallT: 0, kicks: 0, end: '', can: endingsFor(G.run.mood) };
    for (const q of wallSpots(G.w, h.x, h.y, KNOT_AT).slice(0, FIN.knots(n))) { const E = spawnEnt('knot', q.x, q.y); E.hp = FIN.knotHp(n); E.st = 0; F.knots.push(E.id); }
    F.of = F.knots.length; sheath(true); if (G.call) endCall(); poop('fin1', null, true); diary('The crew reached the heart, and it fought back'); sendFin();
    if (!F.of) finHeart(); // (nowhere for a knot to grow: straight to the heart)
  }
  function finWave(n) {
    const h = heartAt(); let alive = 0; for (const E of G.ents.values()) if (E.k === 'anti') alive++;
    const room = FIN.waveMost(net.players.size) - alive; if (room <= 0) return;
    const at = wallSpots(G.w, h.x, h.y, [200, 340, 120, 60, 180, 0], 10); for (let k = 0, want = Math.min(room, n); k < want && at.length; k++) { const q = at[Math.floor(Math.random() * at.length)], E = spawnEnt('anti', q.x + (Math.random() - 0.5) * 8, q.y + (Math.random() - 0.5) * 8); E.mad = 99; }
    net.broadcast({ t: 'fx', k: 'hwarn', x: r1(h.x), y: r1(h.y), s: 0 });
  }
  function finHeart() { const F = G.fin, h = heartAt(); F.ph = 2; F.hp = F.max; F.beatT = 1; F.beats = 0; sheath(false); const E = spawnEnt('heart', h.x, h.y); E.st = 0; F.heart = E.id; poop('fin2', null, true); diary('The heart came out from behind its bone'); sendFin(); }
  function finStall() {
    const F = G.fin, truth = truthOpen(); F.ph = 3; F.stallT = FIN.stall; F.kicks = 0; F.can = finCan(G.run.mood, truth); if (F.can.length < 2) F.end = F.can[0];
    for (const E of [...G.ents.values()]) if (E.k === 'anti') killCritter(E, null, 'stall'); // (it has stopped: so have they)
    if (G.call && !callById(G.call.id).fin) endCall(); const c = finCall(G.run.mood, truth); if (c && !G.call && !F.end) startCall(c);
    poop(truth ? 'truth' : 'fin3', null, true); diary('The heart stopped'); net.broadcast({ t: 'beat', big: 1 }); sendFin();
  }
  // the truth: this browser has heard every earlier crew's recording, on this descent or another
  const truthOpen = () => { if (G.truthOn != null) return !!G.truthOn; const b = new Set([...readBook(), ...G.run.logs]); for (let i = 0; i < LOG_N; i++) if (!b.has(i)) return false; return true; };
  // the whole crew died at the heart: it stops for them anyway, and their ghosts finish the kick (no vote and no clock)
  function finGhosts() {
    const F = G.fin; if (G.call && callById(G.call.id).fin) endCall();
    F.ghost = 1; F.ph = 3; F.kicks = 0; F.stallT = 0; F.end = 'ghosts'; F.can = ['ghosts'];
    for (const E of [...G.ents.values()]) if (E.k === 'anti') killCritter(E, null, 'stall');
    poop('ghosts', null, true); diary('The whole crew died at the heart. Their ghosts got up anyway'); net.broadcast({ t: 'beat', big: 1 }); sendFin();
  }
  // anything that hurts a creature, on a rooted thing: the Broodmother's, or the heart's own
  function stillHit(E, by, dmg, kind) {
    if (E.k === 'brood' || E.k === 'bulb') return broodHit(E, by, dmg, kind);
    if (E.k === 'ferry' || E.k === 'coil') return ferryHit(E, by, dmg, kind);
    if (E.k === 'ward') return wardHit(E, by, dmg, kind);
    const F = G.fin; if (!F || !net.host || G.over) return; const fire = kind === 'pick' || kind === 'cut' || kind === 'boom';
    if (E.k === 'knot') {
      E.hp -= dmg * (fire ? FIN.fire : 1); E.hot = G.t + 0.15; if (G.t > (E.ct || 0)) { E.ct = G.t + 0.3; net.broadcast({ t: 'fx', k: 'hitc', x: r1(E.x), y: r1(E.y), c: 'knot' }); }
      if (E.hp > 1e-6) return;
      G.ents.delete(E.id); F.knots = F.knots.filter(i => i !== E.id); net.broadcast({ t: 'fx', k: 'splat', x: r1(E.x), y: r1(E.y), c: 'knot' }); net.broadcast({ t: 'beat', big: 1 });
      if (by != null) { const st = G.stats[by]; st && st.kills++; }
      if (F.knots.length) { poop('knot', by, true); sendFin(); } else finHeart();
      return;
    }
    if (E.k === 'heart') { if (F.ph !== 2) return; F.hp -= dmg * (fire ? 1.2 : 1); E.hot = G.t + 0.15; if (G.t > (E.ct || 0)) { E.ct = G.t + 0.25; net.broadcast({ t: 'fx', k: 'heart', x: r1(E.x), y: r1(E.y), soft: 1 }); } if (F.hp <= 0) finStall(); else if (G.t > (F.sentT || 0)) { F.sentT = G.t + 0.5; sendFin(); } }
  }
  function finKick(from, kx, ky) {
    const F = G.fin; if (!F) return;
    if (F.ph === 1) { poop('sheath', from); net.broadcast({ t: 'fx', k: 'heart', x: kx, y: ky, soft: 1 }); return; }
    if (F.ph === 2) { const E = G.ents.get(F.heart); if (E) stillHit(E, from, FIN.kickDmg * modOf(from).kick, 'kick'); return; }
    if (F.ph !== 3) return;
    F.kicks++; G.team.hits++; net.broadcast({ t: 'team', team: G.team }); net.broadcast({ t: 'beat', big: 1 }); net.broadcast({ t: 'fx', k: 'heart', x: kx, y: ky });
    if (F.kicks < FIN.kicks) { poop('kick', from, true); sendFin(); return; }
    if (G.call && callById(G.call.id).fin) endCall(); // (the last kick settles the vote, however the hands are)
    F.ph = 4; F.end = F.end || F.can[0]; sendFin(); diary(`${nameOf(from)} landed the last kick: ${ENDINGS[F.end].name.toLowerCase()}`);
    G.over = true; net.broadcast({ t: 'end', by: from, rows: rowsNow(), e: F.end });
  }
  // ---------- the planet's traits that act (planet.js): a Restless planet quakes, a Hungry one's creatures eat ore lying about. The host's ----------
  const LOOSE = new Set([M.DIRT, M.ROCK, M.SOIL]);
  function hostPlanet(dt) {
    const tr = G.run.traits; if (!tr.length || G.over || G.simOff || !G.running) return;
    if (tr.includes('restless')) {
      if (G.quakeT == null) G.quakeT = TR.quake0;
      G.quakeT -= dt; if (G.quakeT <= TR.warn && !G.quakeWarned) { G.quakeWarned = true; net.broadcast({ t: 'fx', k: 'rumble' }); }
      if (G.quakeT <= 0) quake();
    }
    if (tr.includes('hungry') && (G.eatT = (G.eatT || 0) + dt) > 0.4) {
      G.eatT = 0;
      for (const E of [...G.ents.values()]) { if (E.k !== 'ore' && E.k !== 'shard') continue; for (const C of G.ents.values()) if (CRITTER[C.k] && C.k !== 'anti' && C.k !== 'queen' && Math.hypot(C.x - E.x, C.y - E.y) < TR.eat + (KIND[C.k] ? KIND[C.k].r || 6 : 6)) { G.ents.delete(E.id); G.eaten = (G.eaten || 0) + 1; net.broadcast({ t: 'fx', k: 'gulp', x: r1(E.x), y: r1(E.y) }); break; } }
    }
  }
  // a quake: everyone is shaken, and over every miner out in the caves the roof lets go of a few lumps (they fall as gravel)
  function quake() {
    G.quakeT = TR.quake[0] + Math.random() * (TR.quake[1] - TR.quake[0]); G.quakeWarned = false; G.quakes = (G.quakes || 0) + 1;
    net.broadcast({ t: 'fx', k: 'quake' }); const w = G.w; let n = 0;
    for (const P of G.players.values()) {
      const q = posOf(P.id); if (!q || RIG.insideRig(G.rig, q.x, q.y - 13)) continue;
      for (let k = 0; k < 3; k++) {
        const x = q.x + (Math.random() - 0.5) * 150; let y = q.y - 30; while (y > q.y - 170 && !solidPx(w, x, y)) y -= 4; if (!solidPx(w, x, y)) continue;
        const cx = Math.floor(x / CELL), cy = Math.floor(y / CELL), r = 1 + Math.floor(Math.random() * 2);
        for (let dy = -r - 1; dy <= 0; dy++) for (let dx = -r; dx <= r; dx++) { if (dx * dx + (dy + 1) * (dy + 1) > r * r + 1) continue; const gx = cx + dx, gy = cy + dy, i = gy * CW + gx; if (gx < 9 || gx >= CW - 9 || gy < 9 || !LOOSE.has(w.mat[i]) || RIG.insideRig(G.rig, gx * CELL, gy * CELL)) continue; setCell(w, i, M.GRAVEL); n++; }
        noise(x, y, 180);
      }
    }
    poop(G.quakes === 1 ? 'quake1' : 'quake', null, true); if (G.quakes === 1) diary('The planet quaked, and the roofs came down');
    return n;
  }
  G.quake = () => quake(); G.setTraits = tr => net.broadcast({ t: 'traits', tr }); G.setDeep = d => { G.run.deep = cleanDeep(d); refreshMods(); }; // (test hooks: setTraits changes what acts, not the rock already made)
  function hostFin(dt) {
    const R = G.rig; if (!net.host || G.over || !G.running || !G.w.last) return;
    if (!G.fin) { if (R.done && !G.simOff && !G.finOff) startFin(); return; }
    const F = G.fin, m = G.run.mood, h = heartAt();
    if (F.ph === 1 || F.ph === 2) { if ((F.waveT -= dt) <= 0) { F.waveT = FIN.wave(m) * (F.ph === 2 ? 1.5 : 1); finWave(ANTI.group(m) + 1); } }
    if (F.ph === 2) {
      if (F.warnT > 0 && (F.warnT -= dt) <= 0) { // the heave
        net.broadcast({ t: 'fx', k: 'heave', x: r1(h.x), y: r1(h.y) });
        for (const P of G.players.values()) { const q = posOf(P.id); if (!q || RIG.insideRig(G.rig, q.x, q.y - 13)) continue; const dx = q.x - h.x, dy = q.y - 13 - h.y, d = Math.hypot(dx, dy); if (d > FIN.heaveR) continue; net.sendTo(P.id, { t: 'hurt', a: FIN.heave(m), why: 'heave' }); net.sendTo(P.id, { t: 'shoved', vx: (dx / (d || 1)) * FIN.shove, vy: -160 }); }
      }
      if ((F.beatT -= dt) <= 0) { F.beats++; F.beatT = FIN.beat(m, F.hp / F.max); net.broadcast({ t: 'beat', big: 0 }); if (F.beats % FIN.heaveEvery === 0) { F.warnT = FIN.warn; net.broadcast({ t: 'fx', k: 'hwarn', x: r1(h.x), y: r1(h.y), s: 1 }); } }
    }
    if ((F.ph === 2 || F.ph === 3) && !F.ghost && net.players.size && [...net.players.keys()].every(id => !posOf(id))) finGhosts();
    if (F.ph === 3 && !F.ghost && (F.stallT -= dt) <= 0) { F.ph = 2; F.hp = F.max * FIN.restart; F.beatT = 0.6; poop('finRestart', null, true); sendFin(); }
    if ((F.sendT = (F.sendT || 0) + dt) > 1) { F.sendT = 0; sendFin(); }
  }
  G.finState = () => G.fin && { ...G.fin }; G.finSet = o => { Object.assign(G.fin, o); sendFin(); }; G.finHit = (i, dmg, kind, by = null) => { const F = G.fin, id = i < 0 ? F.heart : F.knots[i], E = G.ents.get(id); if (E) stillHit(E, by, dmg, kind); }; // (test hooks)
  // the bar over the heart: what is left of its defences, of it, or of the time to kick it
  function paintFin() {
    const f = G.finC, on = !!f && f.ph >= 1 && f.ph <= 3 && !G.over && G.running && !!G.w.last;
    if (!on) { if (bossEl.classList.contains('fin')) { bossEl.hidden = true; bossEl.classList.remove('fin'); } return; }
    const [title, pct, txt] = f.ph === 1 ? ['ITS DEFENCES', f.of ? f.n / f.of : 0, `Burn out the nerve knots on the walls: ${f.n} left`] : f.ph === 2 ? ['THE HEART', f.hp / f.max, 'Hurt it. When it swells, roll through the heave'] : f.g ? ['THEIR GHOSTS', f.k / f.need, `The whole crew is dead. Kick it anyway: ${f.k} of ${f.need}`] : ['IT STOPPED', f.s / FIN.stall, `KICK IT: ${f.k} of ${f.need}${f.e ? ` · ${ENDINGS[f.e].name}` : ''} · ${f.s} s`];
    bossEl.hidden = false; bossEl.className = 'kr-boss glass fin'; bossEl.querySelector('b').textContent = title;
    bossEl.querySelector('u').style.width = Math.round(Math.max(0, Math.min(1, pct)) * 100) + '%'; const sm = bossEl.querySelector('small'); if (sm.textContent !== txt) sm.textContent = txt;
    const h = heartAt(), p = view.toScreen(h.x, h.y - 70), low = callEl.hidden ? 96 : callEl.getBoundingClientRect().bottom + 40; // (under the crew vote, when there is one)
    bossEl.style.left = Math.max(170, Math.min(innerWidth - 170, p.x)) + 'px'; bossEl.style.top = Math.max(low, Math.min(Math.max(low, innerHeight * 0.45), p.y)) + 'px';
  }
  function paintHall() {
    const R = G.rig, gate = !!(G.w && G.w.gate), N = G.w && (G.w.cath || G.w.gate), on = !!N && !R.done && R.plug > 0 && R.cy >= R.stopCy && !G.boss && !G.over && G.running;
    if (!on) { if (bossEl.classList.contains('glass')) { bossEl.hidden = true; bossEl.classList.remove('glass'); bossEl.classList.remove('gate'); } return; }
    const pct = Math.floor((1 - R.plug / RIG.TUNE.plug) * 100), txt = R.jam ? 'The drill is jammed. Kick the motor!' : R.fuel <= 0 ? 'The reactor is out. Stoke it!' : R.scram ? 'Overheated. Flush the coolant!' : !R.thr ? 'The drill is off. Run it to drill out of here' : `Drilling out: ${pct}% through the ${gate ? 'gate' : 'plug'}`;
    bossEl.hidden = false; bossEl.className = gate ? 'kr-boss glass gate' : 'kr-boss glass'; bossEl.querySelector('b').textContent = gate ? (R.plug >= RIG.TUNE.plug ? 'THE FURNACE GATE' : 'THE MAGMA IS RISING') : R.plug >= RIG.TUNE.plug ? 'THE PLUG' : 'THE HALL IS COMING DOWN';
    bossEl.querySelector('u').style.width = pct + '%'; const sm = bossEl.querySelector('small'); if (sm.textContent !== txt) sm.textContent = txt;
    const p = view.toScreen((R.cx + RIG.RW / 2) * CELL, R.cy * CELL - 26); bossEl.style.left = Math.max(170, Math.min(innerWidth - 170, p.x)) + 'px'; bossEl.style.top = Math.max(96, Math.min(innerHeight * 0.45, p.y)) + 'px'; // (over the Rig, kept on the screen)
  }
  function paintBoss() {
    const b = G.boss; if (!b || b.st === 0 || G.over || !G.running) { bossEl.hidden = true; return; }
    if (b.k === 'ferry') { // the bar is its health, or the fare
      if (b.st === 7 && !b.paid) { bossEl.hidden = true; return; }
      const calm = !!b.calm && (b.st === 6 || b.st === 1);
      bossEl.hidden = false; bossEl.className = 'kr-boss ferry' + (calm || b.paid ? ' calm' : b.rage ? ' r1' : '');
      bossEl.querySelector('b').textContent = 'THE FERRYMAN';
      bossEl.querySelector('u').style.width = Math.round((calm ? 0 : b.paid ? 1 : b.hp) * 100) + '%';
      bossEl.querySelector('small').textContent = b.paid ? 'Paid. It is letting go of the Rig' : calm ? `It wants its fare: ${b.want} ore from the hopper. Pull the drop lever to pay` : b.st === 1 ? 'Coming up out of the water' : b.st === 4 ? 'Its head is in the Rig. Hit it!' : b.spent ? 'Its coils are spent: hit its head, inside or out' : 'It has the Rig. Hit it, inside and out';
      return;
    }
    if (b.k === 'ward') { // the bar is its health, or the plates stood on
      if (b.st >= 5) { bossEl.hidden = true; return; }
      const calm = !!b.calm && (b.st === 4 || b.st === 1);
      bossEl.hidden = false; bossEl.className = 'kr-boss ward' + (calm ? ' calm' : b.st === 3 ? ' down' : b.rage ? ' r1' : '');
      bossEl.querySelector('b').textContent = 'THE WARDEN';
      bossEl.querySelector('u').style.width = Math.round((calm ? (b.want ? b.on / b.want : 0) : b.hp) * 100) + '%';
      bossEl.querySelector('small').textContent = b.st === 1 ? 'Getting up' : calm ? `A test, not a fight: a miner on every lit plate at once (${b.on} of ${b.want})` : b.st === 3 ? 'On its knees, its core open: hit it, or the engineer rewires it' : 'Armoured: jackhammer it or blast it to its knees. Roll under its beam, or jump it';
      return;
    }
    bossEl.querySelector('b').textContent = b.k === 'brood' ? 'THE BROODMOTHER' : 'THE QUEEN';
    if (b.k === 'brood') { // the bar is the root she is feeding from
      if (b.st === 7) { bossEl.hidden = true; return; }
      bossEl.hidden = false; bossEl.className = 'kr-boss' + (b.st === 6 ? ' calm' : b.st === 2 ? ' down' : b.n >= 2 ? ' r1' : '');
      bossEl.querySelector('u').style.width = Math.round((b.st === 2 ? 0 : b.hp) * 100) + '%';
      bossEl.querySelector('small').textContent = b.st === 6 ? 'Not angry: she wants the rot cut out. Burn the black root, and no other' : b.st === 2 ? 'Every root is gone. Put her down' : `Root ${Math.min(b.max, b.n + 1)} of ${b.max}: follow the lights to the one she feeds from, and burn it`;
      return;
    }
    const fed = !!b.calm && b.st >= 6, left = Math.max(0, b.want - b.fed);
    bossEl.hidden = false; bossEl.className = 'kr-boss' + (fed ? ' calm' : b.st === 3 ? ' down' : b.rage ? ' r' + b.rage : '');
    bossEl.querySelector('u').style.width = Math.round((fed ? Math.min(1, b.fed / b.want) : b.hp) * 100) + '%';
    bossEl.querySelector('small').textContent = b.st === 7 ? 'Fed. She is letting go of the Rig' : fed ? `Hungry, not angry: she wants ${left} more ore` : b.st === 3 ? 'On her back: everything hurts her now' : 'Armoured: jackhammer her plates, blast her, or dodge her charge';
  }
  const queenFx = {
    qwake(m, g) { play(m.c ? 'bell' : 'boom', g * 0.8, m.c ? 0.35 : 0.5); play('slime', g * 0.8, 0.4); G.shake = Math.max(G.shake, (m.c ? 0.5 : 1.2) * g); for (let k = 0; k < 24; k++) part(m.x + (Math.random() - 0.5) * 60, m.y + 10, (Math.random() - 0.5) * 120, -Math.random() * 90, [0.55, 0.5, 0.46], { t: 0.9 }); if (g > 0.3) input.rumble(0.8, 0.8, 400); },
    qsleep(m) { playAt('soft', m.x, m.y, 0.6, 0.4); },
    qrear(m, g) { play('slime', g, 0.5); play('field', g * 0.6, 2.3); },
    qslam(m, g) { play('boom', g, 0.7); play('metalH', m.h ? g : 0, 0.5); G.shake = Math.max(G.shake, 1.5 * g); debris(m.x, m.y - 6, M.ROCK, 18, 12); if (m.h) sparks(m.x, m.y - 6, 24); if (g > 0.3) input.rumble(1, 1, 300); },
    qflip(m, g) { play('punch', g, 0.45); play('thud', g, 0.5); G.shake = Math.max(G.shake, 0.8 * g); for (let k = 0; k < 16; k++) part(m.x + (Math.random() - 0.5) * 50, m.y + 12, (Math.random() - 0.5) * 160, -Math.random() * 120, [0.55, 0.5, 0.46], { t: 0.7 }); },
    qup(m, g) { play('thud', g * 0.8, 0.6); play('slime', g * 0.6, 0.6); },
    qhit(m) { G.qFlash = G.t + 0.09; const n = (m.b ? 9 : 4) * (G.gore ? 1 : 0.4); for (let k = 0; k < n; k++) part(m.x + (Math.random() - 0.5) * 56, m.y - 4, (Math.random() - 0.5) * 240, -Math.random() * 200, k % 3 ? [0.62, 0.8, 0.2] : [0.5, 0.25, 0.4], { stick: true, t: 9 + Math.random() * 6, s: Math.random() < 0.25 ? 2 : 1 }); playAt('slime', m.x, m.y, 0.6, 1.2); if (m.b) playAt('punch', m.x, m.y, 0.5, 0.9); },
    qclink(m) { sparks(m.x + (Math.random() - 0.5) * 56, m.y - 18, m.j ? 9 : 5, [1, 0.8, 0.9]); playAt('metal', m.x, m.y, m.j ? 0.7 : 0.5, m.j ? 1.2 : 1.8); if (m.j) playAt('metalH', m.x, m.y, 0.35, 1.5); },
    qeat(m) { debris(m.x, m.y, M.ROCK, 5, 10); if ((G.qEatT || 0) < G.t) { G.qEatT = G.t + 0.28; playAt('mine', m.x, m.y, 0.7, 0.55); } },
    qroar(m, g) { play('slime', g, 0.32); play('bell', g * 0.5, 0.28); play('field', g * 0.5, 0.4); G.shake = Math.max(G.shake, 1.3 * g); ring(m.x, m.y, 90, [1, 0.6, 0.3], 36); if (g > 0.3) input.rumble(1, 1, 500); },
    qdie(m, g) {
      play('boom', g, 0.6); play('slime', g, 0.5); play('slime', g, 0.8); G.shake = Math.max(G.shake, 1.8 * g); if (g > 0.3) input.rumble(1, 1, 600);
      const goo = [[0.62, 0.8, 0.2], [0.45, 0.62, 0.12], [0.5, 0.25, 0.4], [0.85, 0.6, 0.65]];
      for (let k = 0; k < (G.gore ? 190 : 50); k++) part(m.x + (Math.random() - 0.5) * 50, m.y - 6, (Math.random() - 0.5) * 460, -Math.random() * 380, goo[k % goo.length], { s: Math.random() < 0.35 ? 2 : 1, stick: true, t: 20 + Math.random() * 12 });
      for (let k = 0; k < 14; k++) part(m.x + (Math.random() - 0.5) * 40, m.y - 10, (Math.random() - 0.5) * 300, -140 - Math.random() * 240, k % 2 ? [0.42, 0.2, 0.35] : [0.6, 0.35, 0.52], { s: 3, stick: true, t: 26 }); // bits of plate
      for (let k = 0; k < 12; k++) part(m.x, m.y - 12, (Math.random() - 0.5) * 260, -160 - Math.random() * 200, [1, 0.85, 0.4], { gl: true, t: 1.4 });
    },
    qfeed(m) { sparkle(m.x, m.y - 6, 'ore'); playAt('pop', m.x, m.y, 0.8, 0.7); playAt('slime', m.x, m.y, 0.6, 0.6); },
    qgone(m) { debris(m.x, m.y, M.ROCK, 20, 14); playAt('mine', m.x, m.y, 0.9, 0.5); },
    // the Broodmother's
    bwake(m, g) { play(m.c ? 'bell' : 'slime', g * 0.9, m.c ? 0.5 : 0.3); play('field', g * 0.6, 0.35); G.shake = Math.max(G.shake, (m.c ? 0.4 : 1) * g); for (let k = 0; k < 44; k++) part(m.x + (Math.random() - 0.5) * 90, m.y - 30 + (Math.random() - 0.5) * 20, (Math.random() - 0.5) * 70, -20 - Math.random() * 70, m.c ? [1, 0.9, 0.55] : [0.72, 1, 0.6], { t: 1.8, g: -4, gl: true }); if (g > 0.3) input.rumble(0.6, 0.6, 300); },
    // the first people's machines
    mwake(m, g) { playAt('field', m.x, m.y, 0.6, 1.6); playAt('metal', m.x, m.y, 0.5, 0.7); for (let k = 0; k < 6; k++) part(m.x, m.y - 4, (Math.random() - 0.5) * 60, -Math.random() * 50, [1, 0.5, 0.3], { t: 0.5, gl: true }); },
    zap(m) { playAt('field', m.x, m.y, 0.5, 2.6); for (let k = 0; k < 4; k++) part(m.x, m.y, Math.cos(m.a) * 120 + (Math.random() - 0.5) * 60, Math.sin(m.a) * 120 + (Math.random() - 0.5) * 60, [1, 0.7, 0.4], { t: 0.2, gl: true, g: 0 }); },
    spark(m) { sparks(m.x, m.y, 6, [1, 0.6, 0.35]); playAt('metal', m.x, m.y, 0.35, 2); },
    kickm(m) { playAt('punch', m.x, m.y, 0.5, 1.3); playAt('metal', m.x, m.y, 0.3, 1.1); },
    rewire(m) { ring(m.x, m.y, 30, [0.45, 1, 0.6], 24); playAt('field', m.x, m.y, 0.6, 1.2); playAt('pop', m.x, m.y, 0.6, 1.1); },
    // the Warden's
    wwake(m, g) { play(m.c ? 'bell' : 'metalH', g * 0.9, m.c ? 0.35 : 0.4); play('field', g * 0.7, 0.3); G.shake = Math.max(G.shake, (m.c ? 0.4 : 1.1) * g); for (let k = 0; k < 20; k++) part(m.x + (Math.random() - 0.5) * 60, m.y + 20, (Math.random() - 0.5) * 100, -Math.random() * 70, [0.45, 0.48, 0.46], { t: 0.9 }); if (g > 0.3) input.rumble(0.7, 0.7, 400); },
    wclank(m) { sparks(m.x + (Math.random() - 0.5) * 40, m.y + (Math.random() - 0.5) * 30, m.j ? 8 : 4, [1, 0.85, 0.6]); playAt('metal', m.x, m.y, m.j ? 0.7 : 0.5, m.j ? 1 : 1.6); if (m.j) playAt('metalH', m.x, m.y, 0.35, 1.3); },
    whit(m) { sparks(m.x, m.y, 8, [0.6, 0.95, 1]); playAt('metalH', m.x, m.y, 0.6, 1.1); playAt('field', m.x, m.y, 0.4, 2); },
    wroar(m, g) { play('field', g, 0.22); play('metalH', g * 0.6, 0.35); G.shake = Math.max(G.shake, 1.1 * g); ring(m.x, m.y, 80, [1, 0.35, 0.25], 30); },
    wkneel(m, g) { play('thud', g, 0.4); play('metalH', g * 0.8, 0.5); G.shake = Math.max(G.shake, 1.2 * g); for (let k = 0; k < 18; k++) part(m.x + (Math.random() - 0.5) * 60, m.y + 26, (Math.random() - 0.5) * 140, -Math.random() * 80, [0.45, 0.48, 0.46], { t: 0.7 }); if (g > 0.3) input.rumble(0.9, 0.9, 300); },
    wup(m, g) { play('metalH', g * 0.6, 0.6); play('field', g * 0.5, 0.5); },
    wdie(m, g) { play('boom', g, 0.4); play('metalH', g, 0.3); play('field', g * 0.6, 0.2); G.shake = Math.max(G.shake, 2 * g); if (g > 0.3) input.rumble(1, 1, 700); sparks(m.x, m.y, 40, [1, 0.8, 0.5]); for (let k = 0; k < 40; k++) part(m.x + (Math.random() - 0.5) * 60, m.y, (Math.random() - 0.5) * 260, -Math.random() * 240, k % 4 ? [0.35, 0.4, 0.38] : [1, 0.6, 0.3], { t: 1.4, gl: !(k % 4) }); G.flash.push({ x: m.x, y: m.y, t: 0.18 }); },
    wwired(m, g) { ring(m.x, m.y, 60, [0.45, 1, 0.6], 40); play('field', g, 1); play('bell', g * 0.7, 0.6); play('pop', g * 0.6, 0.8); },
    wpass(m, g) { ring(m.x, m.y, 70, [1, 0.85, 0.45], 40); play('bell', g, 0.5); play('pop', g * 0.6, 0.7); },
    wwarn(m, g) { playAt('field', m.x, m.y, 0.7, 3); playAt('bell', m.x, m.y, 0.3, 2.2); },
    wbeam(m, g) { playAt('field', m.x, m.y, 0.8, 0.7); playAt('metalH', m.x, m.y, 0.4, 2.4); },
    wstomp(m, g) { play('thud', g, 0.35); play('boom', g * 0.6, 0.8); G.shake = Math.max(G.shake, 1.4 * g); if (g > 0.3) input.rumble(1, 1, 250); for (const sd of [-1, 1]) for (let k = 0; k < 14; k++) part(m.x + sd * k * 10, m.y - 2, sd * (60 + Math.random() * 80), -40 - Math.random() * 90, [0.45, 0.48, 0.46], { t: 0.6 }); ring(m.x, m.y - 4, 60, [1, 0.75, 0.5], 24); },
    // the Ferryman's
    fwake(m, g) { play(m.c ? 'bell' : 'slime', g * 0.9, m.c ? 0.3 : 0.22); play('field', g * 0.7, 0.25); G.shake = Math.max(G.shake, (m.c ? 0.5 : 1.3) * g); for (let k = 0; k < 40; k++) part(m.x + (Math.random() - 0.5) * 120, m.y, (Math.random() - 0.5) * 120, -60 - Math.random() * 160, [0.6, 0.75, 0.8], { t: 0.9, g: 260 }); if (g > 0.3) input.rumble(0.9, 0.9, 500); },
    fhiss(m) { playAt('field', m.x, m.y, 0.5, 2.2); playAt('slime', m.x, m.y, 0.4, 1.4); },
    fbite(m, g) { playAt('punch', m.x, m.y, 0.8, 0.6); playAt('slime', m.x, m.y, 0.6, 0.9); G.shake = Math.max(G.shake, 0.6 * g); const n = G.gore ? 10 : 3; for (let k = 0; k < n; k++) part(m.x, m.y, (Math.random() - 0.5) * 160, -Math.random() * 120, [0.7, 0.08, 0.1], { stick: true, t: 8 }); },
    fknock(m, g) { play('metalH', g, 0.4); play('thud', g, 0.5); G.shake = Math.max(G.shake, 1.2 * g); sparks(m.x, m.y, 8, [0.8, 0.9, 1]); if (g > 0.3) input.rumble(0.8, 0.8, 250); },
    fpunch(m, g) { play('metalH', g, 0.6); play('boom', g * 0.8, 0.8); G.shake = Math.max(G.shake, 1.6 * g); sparks(m.x, m.y, 26); debris(m.x, m.y, M.METAL, 12, 8); for (let k = 0; k < 20; k++) part(m.x, m.y, (Math.random() - 0.5) * 200, -Math.random() * 120, [0.6, 0.75, 0.8], { t: 0.8, g: 300 }); if (g > 0.3) input.rumble(1, 1, 400); },
    fout(m) { playAt('slime', m.x, m.y, 0.6, 0.5); for (let k = 0; k < 10; k++) part(m.x, m.y, (Math.random() - 0.5) * 120, -Math.random() * 60, [0.6, 0.75, 0.8], { t: 0.6, g: 300 }); },
    fhit(m) { G.qFlash = G.t + 0.09; const n = (m.h ? 8 : 4) * (G.gore ? 1 : 0.4); for (let k = 0; k < n; k++) part(m.x + (Math.random() - 0.5) * 16, m.y + (Math.random() - 0.5) * 12, (Math.random() - 0.5) * 220, -Math.random() * 180, k % 3 ? [0.18, 0.32, 0.3] : [0.6, 0.1, 0.14], { stick: true, t: 9 + Math.random() * 6, s: Math.random() < 0.25 ? 2 : 1 }); playAt('slime', m.x, m.y, 0.6, m.h ? 0.8 : 1.1); },
    fclink(m) { playAt('soft', m.x, m.y, 0.6, 0.6); for (let k = 0; k < 4; k++) part(m.x, m.y, (Math.random() - 0.5) * 90, -Math.random() * 60, [0.3, 0.42, 0.4], { t: 0.4 }); },
    froar(m, g) { play('slime', g, 0.25); play('bell', g * 0.4, 0.22); play('field', g * 0.6, 0.3); G.shake = Math.max(G.shake, 1.4 * g); ring(m.x, m.y, 90, [0.7, 1, 0.6], 36); if (g > 0.3) input.rumble(1, 1, 500); },
    fdie(m, g) { play('slime', g, 0.3); play('slime', g, 0.5); play('boom', g * 0.7, 0.5); G.shake = Math.max(G.shake, 1.6 * g); if (g > 0.3) input.rumble(1, 1, 600); const goo = [[0.18, 0.32, 0.3], [0.6, 0.1, 0.14], [0.62, 0.72, 0.66]]; for (let k = 0; k < (G.gore ? 150 : 40); k++) part(m.x + (Math.random() - 0.5) * 40, m.y, (Math.random() - 0.5) * 420, -Math.random() * 340, goo[k % 3], { s: Math.random() < 0.35 ? 2 : 1, stick: true, t: 20 + Math.random() * 12 }); for (let k = 0; k < 12; k++) part(m.x, m.y - 6, (Math.random() - 0.5) * 240, -160 - Math.random() * 160, [0.85, 1, 0.7], { gl: true, t: 1.4 }); },
    fpaid(m, g) { play('bell', g, 0.5); play('pop', g, 0.6); for (let k = 0; k < 30; k++) part(m.x + (Math.random() - 0.5) * 30, m.y - 6, (Math.random() - 0.5) * 80, -40 - Math.random() * 60, [1, 0.85, 0.45], { t: 1.6, g: -6, gl: true }); },
    bthunk(m) { playAt('soft', m.x, m.y, 0.7, 0.7); for (let k = 0; k < 5; k++) part(m.x, m.y, (Math.random() - 0.5) * 90, -Math.random() * 70, [0.5, 0.3, 0.45], { t: 0.4 }); },
    bspit(m, g) { play('pop', g * 0.8, 0.5); play('slime', g * 0.6, 0.5); const [tx, ty] = m.q || [m.x, m.y]; for (let k = 0; k < 28; k++) { const u = k / 28; part(m.x + (tx - m.x) * u, m.y + 8 + (ty - m.y - 8) * u - Math.sin(u * Math.PI) * 46, (Math.random() - 0.5) * 22, (Math.random() - 0.5) * 22, k % 3 ? [0.6, 0.8, 0.32] : [0.9, 1, 0.55], { t: 0.45 + u * 0.5, g: 0, gl: k % 3 === 0, s: 2 }); } },
    rootopen(m) { playAt('bell', m.x, m.y, 0.6, 1.2); ring(m.x, m.y, 26, [0.5, 1, 0.75], 18); },
    rootcut(m, g) {
      play('boom', g * 0.7, 1.3); play('slime', g, 0.4); play('bell', g * 0.5, 0.3); G.shake = Math.max(G.shake, 1.2 * g); if (g > 0.3) input.rumble(1, 0.8, 300);
      for (let k = 0; k < 60; k++) part(m.x, m.y, (Math.random() - 0.5) * 320, (Math.random() - 0.5) * 320 - 60, k % 3 ? [1, 0.6, 0.2] : [0.5, 1, 0.75], { t: 0.4 + Math.random(), gl: true });
      const goo = [[0.62, 0.8, 0.2], [0.45, 0.62, 0.12], [0.3, 0.14, 0.26], [0.85, 0.9, 0.7]]; for (let k = 0; k < (G.gore ? 70 : 20); k++) part(m.x, m.y, (Math.random() - 0.5) * 280, -Math.random() * 240, goo[k % goo.length], { s: Math.random() < 0.35 ? 2 : 1, stick: true, t: 18 + Math.random() * 10 });
      if (m.q) ring(m.q[0], m.q[1] - 20, 80, [0.9, 1, 0.5], 30); // and she feels it
    },
    bprune(m, g) { play('bell', g, 0.7); play('bell', g * 0.6, 1.05); for (let k = 0; k < 70; k++) part(m.x + (Math.random() - 0.5) * 96, m.y - 36 + (Math.random() - 0.5) * 34, (Math.random() - 0.5) * 40, -20 - Math.random() * 60, k % 2 ? [1, 0.85, 0.5] : [0.72, 1, 0.6], { t: 2.2, g: -6, gl: true }); },
    // the Glass's last hall: it starts to sing; glass glints before it falls; it breaks where it lands; the floor goes
    hall(m, g) { play('bell', g, 0.5); play('bell', g * 0.6, 0.75); play('field', g * 0.5, 1.6); G.shake = Math.max(G.shake, 0.7 * g); if (g > 0.3) input.rumble(0.5, 0.9, 500); },
    glint(m, g) { playAt('bell', m.x, m.y, 0.45, 2.2 + Math.random() * 0.6); playAt('glass', m.x, m.y, 0.4, 1.8); for (let k = 0; k < 14; k++) part(m.x + (Math.random() - 0.5) * 10, m.y - 6 + (Math.random() - 0.5) * 10, (Math.random() - 0.5) * 30, 10 + Math.random() * 30, k % 2 ? [0.7, 1, 1] : [1, 1, 1], { t: 1.3, g: 20, gl: true, s: k % 4 ? 1 : 2 }); G.glints.push({ x: m.x, y: m.y, t: G.t + RIG.SHAT.glint }); },
    spike(m, g) { const n = m.on === 'caught' ? 10 : 22; for (let k = 0; k < n; k++) part(m.x, m.y - 2, (Math.random() - 0.5) * 300, -Math.random() * 220, k % 3 ? [0.6, 0.92, 1] : [1, 1, 1], { s: Math.random() < 0.35 ? 2 : 1, gl: k % 2 === 0, stick: k % 3 === 0, t: 1 + Math.random() * 3 }); playAt('glass', m.x, m.y, 1, 0.6 + Math.random() * 0.3); playAt('glass', m.x, m.y, 0.8, 1.2); if (m.on === 'hull') { playAt('metalH', m.x, m.y, 0.9, 0.8); sparks(m.x, m.y, 14); } G.shake = Math.max(G.shake, (m.on === 'hull' ? 0.5 : 0.3) * g); },
    // the Furnace Gate: the chamber wakes, a vent spits, the floor goes
    forge(m, g) { play('thud', g, 0.3); play('field', g * 0.6, 0.5); play('boom', g * 0.4, 0.3); G.shake = Math.max(G.shake, 0.9 * g); if (g > 0.3) input.rumble(0.6, 0.9, 700); },
    vent(m, g) { playAt('pop', m.x, m.y, 0.5, 0.45); for (let k = 0; k < 16; k++) part(m.x + (Math.random() - 0.5) * 6, m.y - 2, (Math.random() - 0.5) * 70, -90 - Math.random() * 140, k % 3 ? [1, 0.5, 0.12] : [1, 0.85, 0.35], { t: 0.5 + Math.random() * 0.5, gl: true, g: 380 }); },
    forgeDown(m, g) { play('boom', g, 0.35); play('thud', g, 0.25); G.shake = Math.max(G.shake, 1.8 * g); if (g > 0.2) input.rumble(1, 1, 900); for (let k = 0; k < 60; k++) part(m.x + (Math.random() - 0.5) * 400, m.y + 60 + Math.random() * 40, (Math.random() - 0.5) * 80, -80 - Math.random() * 160, k % 3 ? [1, 0.45, 0.1] : [1, 0.8, 0.3], { t: 0.6 + Math.random() * 0.6, gl: true, g: 300 }); },
    hallDown(m, g) { play('boom', g, 0.4); play('bell', g, 0.3); play('glass', g, 0.5); G.shake = Math.max(G.shake, 1.8 * g); if (g > 0.2) input.rumble(1, 1, 900); for (let k = 0; k < 60; k++) part(m.x + (Math.random() - 0.5) * 400, m.y - 60 - Math.random() * 80, (Math.random() - 0.5) * 60, 40 + Math.random() * 120, k % 3 ? [0.6, 0.92, 1] : [1, 1, 1], { t: 2 + Math.random() * 2, g: 260, gl: k % 2 === 0, s: k % 5 ? 1 : 2 }); },
    bdie(m, g) {
      play('boom', g, 0.5); play('slime', g, 0.45); play('slime', g, 0.7); G.shake = Math.max(G.shake, 1.8 * g); if (g > 0.3) input.rumble(1, 1, 600);
      const goo = [[0.62, 0.8, 0.2], [0.87, 0.91, 0.78], [0.25, 0.68, 0.58], [0.3, 0.14, 0.26], [0.72, 0.78, 0.63]];
      for (let k = 0; k < (G.gore ? 240 : 60); k++) part(m.x + (Math.random() - 0.5) * 70, m.y - 20 + (Math.random() - 0.5) * 40, (Math.random() - 0.5) * 520, -Math.random() * 420, goo[k % goo.length], { s: Math.random() < 0.35 ? 2 : 1, stick: true, t: 20 + Math.random() * 12 });
      for (let k = 0; k < 18; k++) part(m.x + (Math.random() - 0.5) * 80, m.y - 40, (Math.random() - 0.5) * 340, -140 - Math.random() * 260, k % 2 ? [0.25, 0.68, 0.58] : [0.17, 0.51, 0.45], { s: 3, stick: true, t: 26 }); // what is left of the cap
      for (let k = 0; k < 40; k++) part(m.x + (Math.random() - 0.5) * 60, m.y - 30, (Math.random() - 0.5) * 200, -60 - Math.random() * 200, [0.72, 1, 0.6], { gl: true, t: 1 + Math.random() * 1.6, g: -10 });
    },
  };
  // a sound the crawlers can hear, r px away at most
  function noise(x, y, r) { if (G.over || !isFinite(x) || !isFinite(y)) return; const n = hear(G.ents, x, y, r); if (!n) return; net.broadcast({ t: 'fx', k: 'wake', x: r1(x), y: r1(y) }); if (!G.said.crawler) { G.said.crawler = true; poop('crawler', null, true); } }
  const LOUD = { jack: 210, lance: 190, cut: 70, charge: 60, foam: 50, shot: 140, hook: 100, flare: 90, pod: 40, fork: 260, prod: 120, cryo: 40, kit: 80 };
  // they start the dig asleep in the caves, beside the crystal
  function seedCrawlers() {
    const w = G.w, want = (w.biome === 'crystal' ? 9 : 4) + Math.floor(net.players.size / 2), spots = [], rp = RIG.rigPx(G.rig);
    for (let tries = 0; tries < 9000 && spots.length < want; tries++) {
      const cx = 10 + Math.floor(Math.random() * (CW - 20)), cy = 40 + Math.floor(Math.random() * (CH - 80)), i = cy * CW + cx; if (w.mat[i] !== M.AIR) continue;
      const x = cx * CELL + 2, y = cy * CELL + 2;
      if (!solidPx(w, x, y + 8) || solidPx(w, x, y - 6) || solidPx(w, x - 6, y) || solidPx(w, x + 6, y)) continue;   // on a floor, with room around it
      let near = false; for (let dy = -8; dy <= 8 && !near; dy += 2) for (let dx = -8; dx <= 8; dx += 2) if (w.mat[i + dy * CW + dx] === M.CRYST) { near = true; break; }
      if (!near || (x > rp.x - 140 && x < rp.x + rp.w + 140 && y < rp.y + rp.h + 260) || spots.some(q => Math.hypot(q.x - x, q.y - y) < 170)) continue;
      spots.push({ x, y });
    }
    for (const q of spots) spawnEnt('crawler', q.x, q.y + 1);
  }
  // the Bloom starts with walkers ambling about its caves, none of them right by the Rig
  // a Drowned planet's pools have eels in them: a few, well apart, none in the water by the Rig's way down
  function seedEels() {
    const w = G.w, rp = RIG.rigPx(G.rig), want = 3 + Math.floor(net.players.size / 2), got = [];
    const deep = (x, y) => [[0, 0], [-12, 0], [12, 0], [0, 8], [-8, 6], [8, 6]].every(([dx, dy]) => matPx(w, x + dx, y + dy) === M.WATER);
    for (let tries = 0; tries < 6000 && got.length < want; tries++) {
      const x = 60 + Math.random() * (WPX - 120), y = 60 + Math.random() * (HPX - 120);
      if (!deep(x, y) || Math.abs(x - rp.x - rp.w / 2) < 200 || got.some(q => Math.hypot(q.x - x, q.y - y) < 160)) continue;
      got.push({ x, y }); spawnEnt('eel', x, y);
    }
    return got.length;
  }
  // the Kiln starts with a few hounds prowling its tubes, none of them near the Rig
  // ---------- the first people's machines (host): the Works' turrets and striders (critters.js), their bolts, and rewiring them ----------
  function seedMachines() {
    const w = G.w; let n = 0;
    for (const q of w.machines || []) { let y = q.y; if (q.k === 'strider') for (let k = 0; k < 12 && (solidPx(w, q.x, y + 4) || solidPx(w, q.x, y - 4)); k++) y -= 4; /* (sand poured in at a door: it stands on the heap) */ const E = spawnEnt(q.k, q.x, y); if (q.k === 'turret') { E.up = q.up; E.vx = 0; E.vy = 0; } n++; }
    return n;
  }
  // a turret's bolt: out of the barrel along its aim. It flies straight, in steps of 3 px, and stops at the first rock or the first
  // one it was fired at: a miner (a blow: a roll goes through it), or, from a rewired turret, a creature
  function fireBolt(E, a) {
    const B = spawnEnt('bolt', E.x + Math.cos(a) * 9, E.y + Math.sin(a) * 9, Math.cos(a) * TURRET.bolt, Math.sin(a) * TURRET.bolt); B.life = TURRET.life; B.ally = E.ally ? 1 : 0; B.from = E.id;
    net.broadcast({ t: 'fx', k: 'zap', x: r1(B.x), y: r1(B.y), a: +a.toFixed(2) }); noise(E.x, E.y, 160);
  }
  function stepBolt(E, dt) {
    if ((E.life -= dt) <= 0) { G.ents.delete(E.id); return; }
    const n = Math.max(1, Math.ceil(Math.hypot(E.vx, E.vy) * dt / 3)), w = G.w;
    for (let k = 0; k < n; k++) {
      E.x += E.vx * dt / n; E.y += E.vy * dt / n;
      if (solidPx(w, E.x, E.y) || E.x < 8 || E.y < 8 || E.x > WPX - 8 || E.y > HPX - 8) { G.ents.delete(E.id); net.broadcast({ t: 'fx', k: 'spark', x: r1(E.x), y: r1(E.y) }); return; }
      if (!E.ally) { for (const [id, bx, by] of critCtx.bodies) if (id != null && Math.abs(bx - E.x) < 7 && E.y > by - 24 && E.y < by && !deadNow(id)) { G.ents.delete(E.id); net.sendTo(id, { t: 'hurt', a: TURRET.dmg, why: 'bolt', kx: Math.sign(E.vx) * 90 }); net.broadcast({ t: 'fx', k: 'spark', x: r1(E.x), y: r1(E.y) }); return; } }
      else for (const o of G.ents.values()) if (CRITTER[o.k] && !o.ally && o.id !== E.from && Math.hypot(o.x - E.x, o.y - E.y) < o.r + 3) { G.ents.delete(E.id); machineHit(o, TURRET.hurt); net.broadcast({ t: 'fx', k: 'spark', x: r1(E.x), y: r1(E.y) }); return; }
    }
  }
  // a rewired machine's blow on a creature
  function machineHit(T, dmg) {
    if (!G.ents.has(T.id)) return;
    if (T.k === 'queen') return queenHit(T, null, dmg, 'shot');
    if (T.shell > 0) { T.shell -= 1; if (T.shell <= 0) crack(T, null); return; }
    T.hp -= dmg; net.broadcast({ t: 'fx', k: 'hitc', x: r1(T.x), y: r1(T.y), c: T.k }); if (T.k === 'strider' && T.st === 0) T.st = 1;
    if (T.hp < 1e-6) killCritter(T, null, 'machine');
  }
  // a miner held use beside a machine: asleep or stunned, anyone can rewire it; awake, only the engineer can. Rewired, it fights for the crew
  function hostRewire(from, m) {
    const E = G.ents.get(m.id | 0), s = posOf(from); if (E && s && E.k === 'ward') { if (Math.hypot(s.x - (E.x - (E.fc ? -1 : 1) * 26), s.y - 13 - E.y) < 50) wireWard(from, E); return; }
    if (!E || !s || (E.k !== 'turret' && E.k !== 'strider') || E.ally) return;
    if (Math.hypot(s.x - E.x, s.y - 13 - E.y) > 40) return;
    if (E.st === 1 && G.cast[from] !== 'pip') { poop('rewireNo', from); return; }
    E.ally = 1; E.st = 1; E.by = from; E.ft = TURRET.aim; E.vx = 0;
    net.broadcast({ t: 'fx', k: 'rewire', x: r1(E.x), y: r1(E.y), by: from });
    const st = G.stats[from]; st && (st.rewired = (st.rewired || 0) + 1);
    poop(G.said.rewired ? 'rewired2' : 'rewired', from, !G.said.rewired); G.said.rewired = true;
    if (!G.said['rw' + from]) { G.said['rw' + from] = true; diary(`${nameOf(from)} rewired one of the first people's ${E.k === 'turret' ? 'turrets' : 'striders'} to fight for the crew`); }
  }
  function seedHounds() {
    const w = G.w, rp = RIG.rigPx(G.rig), want = 3 + Math.floor(net.players.size / 3); let n = 0;
    for (let tries = 0; tries < 400 && n < want; tries++) { const q = openSpot(w, 80 + Math.random() * (WPX - 160), 120 + Math.random() * (HPX - 240), 0, 60); if (!q || Math.abs(q.x - rp.x - rp.w / 2) < 300) continue; spawnEnt('hound', q.x, q.y - 4); n++; }
    return n;
  }
  function seedWalkers() {
    const w = G.w, rp = RIG.rigPx(G.rig), want = 10 + net.players.size; let n = 0;
    for (let tries = 0; tries < 400 && n < want; tries++) { const q = openSpot(w, 80 + Math.random() * (WPX - 160), 120 + Math.random() * (HPX - 240), 0, 60); if (!q || (Math.abs(q.x - rp.x - rp.w / 2) < 260 && q.y < rp.y + rp.h + 200)) continue; spawnEnt('walker', q.x, q.y - 2); n++; }
  }
  // ---------- the tool belt (host) ----------
  const tools = createTools({
    get w() { return G.w; }, get R() { return G.rig; }, get ents() { return G.ents; }, isCrit: E => !!CRITTER[E.k], mod: id => modOf(id),
    spawn: (k, x, y, vx, vy) => spawnEnt(k, x, y, vx, vy), remove: E => G.ents.delete(E.id), fx: m => { net.broadcast({ t: 'fx', ...m }); if (m.k === 'boom') { barkNear(m.x, m.y, 320, 'blast', 'boom'); moodBy(MOOD.blast * modOf(m.by).sour); } },
    after: (from, r, x, y, ax, ay, blastIt) => afterBite(from, r, x, y, ax, ay, blastIt), hit: (...a) => hitCritters(...a), kill: (E, by, how) => killCritter(E, by, how), burn: E => burnCloud(E),
    bodies: () => { const b = []; for (const P of G.players.values()) { const s = posOf(P.id); if (s) b.push([P.id, s.x, s.y]); } return b; },
    pos: id => posOf(id), hurt: (id, a, why) => net.sendTo(id, { t: 'hurt', a, why }), shove: (id, vx, vy) => net.sendTo(id, { t: 'shoved', vx, vy }),
    packOf: id => packOf(id), setPack: (id, p) => setPack(id, p), poop: (k, id, must) => poop(k, id, must), sendRig: () => sendRig(),
    wreck: (x, y, r) => { if (BUILD.wreck(G.things, x, y, r)) sendThings(); },
    combo: (k, a, b, x, y) => combo(k, a, b, x, y), duck: (E, by) => duckMul(E, by), now: () => G.t,
    broodHit: (E, by, dmg, kind) => stillHit(E, by, dmg, kind), still: E => !!STILL[E.k],
    latch: () => sendLatch(), queenHit: (E, by, dmg, kind) => queenHit(E, by, dmg, kind), queenFoam: E => { if (G.t > (E.foamAt || 0) && E.st !== 3) { E.foam = 1.2; E.foamAt = G.t + 6; E.vx = 0; } }, // (foam holds her a second, and not again for six)
    gadget: (...a) => hostGadget(...a), crack: (E, by) => crack(E, by), clink: (E, by) => { const q = posOf(by); shellHit(E, by, 'shot', q ? q.x : E.x, q ? q.y - 13 : E.y); }, noise: (x, y, r) => noise(x, y, r),
  });
  // ---------- building ----------
  // the crew's ladders are boxes the world keeps beside the Rig's own
  const refreshLadders = () => { const w = G.w; w.built = BUILD.ladderBoxes(G.things); w.ladders = (w.rigLadders || []).concat(w.built); };
  const sendThings = () => { refreshLadders(); if (net.host && net.online) net.broadcast({ t: 'things', d: BUILD.packThings(G.things) }, { self: false }); };
  function gotThings(d) { G.things = BUILD.unpackThings(d); refreshLadders(); }
  // host: a miner wants to build. Work out where it goes again, take the price out of their pack, and build it
  function hostBuild(from, m) {
    const def = BUILD.BUILDS[m.k], s = posOf(from); if (G.over || !def || !isFinite(m.a) || !s) return;
    const pk = packOf(from), bodies = []; for (const P of G.players.values()) { const q = posOf(P.id); if (q) bodies.push([P.id, q.x, q.y]); }
    // from where the miner says they are, if that's near where the host has them (the same sums as their ghost, so the piece lands where they saw it)
    const near = isFinite(m.x) && isFinite(m.y) && Math.hypot(m.x - s.x, m.y - (s.y - 13)) < 60, ox = near ? m.x : s.x, oy = near ? m.y : s.y - 13;
    const P = BUILD.plan(G.w, G.things, m.k, ox, oy, Math.cos(m.a), Math.sin(m.a), bodies, m.d);
    const cost = BUILD.costOf(def, modOf(from).cost);
    if (!P.ok || !BUILD.canPay(pk, cost)) { net.sendTo(from, { t: 'fx', k: 'use', s: 'build', ok: 0, by: from, x: r1(s.x), y: r1(s.y) }); return; }
    setPack(from, [pk[0] - cost[0], pk[1] - cost[1], pk[2] - cost[2]]);
    const T = BUILD.apply(G.w, G.things, P, G.thingId++), st = G.stats[from]; if (st) st.built = (st.built || 0) + 1;
    sendThings(); net.broadcast({ t: 'fx', k: 'built', b: T.k, x: T.x, y: T.y, by: from }); tutDo('build', from);
    if (!G.said.built) { G.said.built = true; poop('built', from, true); }
  }
  // what follows any bite out of the world: the tally, the pickups, and what the planet does about it
  function afterBite(from, r, x, y, ax, ay, blastIt) {
    const st = G.stats[from]; if (st) st.dug += r.n + r.fell;
    drops(r);
    // frost mites sleep in the ice
    if (r.m === M.ICE && r.n >= 3 && Math.random() < 0.22) { let have = 0; for (const E of G.ents.values()) if (E.k === 'mite') have++; if (have < 12) { for (let n = 2 + Math.floor(Math.random() * 3); n > 0; n--) spawnEnt('mite', x - ax * 6, y - ay * 6, -ax * 60 + (Math.random() - 0.5) * 120, -60 - Math.random() * 100); poop('mite', null, !G.said.mite && (G.said.mite = true)); } }
    // dug into a pool: POOP has opinions
    if (r.n && !G.wetSaid && [[-9, 0], [9, 0], [0, -9], [0, 9]].some(([dx, dy]) => matPx(G.w, x + dx, y + dy) === M.WATER)) { G.wetSaid = true; poop('water', null, true); }
    if (r.fell > 60) { poop('cavein', from, true); noise(x, y, 260); }
  }
  // a fast boulder breaks what it hits
  function smash(x, y, ax, ay, power) { const r = bite(G.w, x, y, ax, ay, 6, 8, Math.min(3, power), 0); if (r.hit || r.n) net.broadcast({ t: 'fx', k: 'bite', x: r1(x), y: r1(y), m: r.m, n: r.n, f: r.fell }); drops(r); }
  const drops = r => { for (const d of r.drops) spawnEnt(d.k, d.x, d.y, (Math.random() - 0.5) * 90, -60 - Math.random() * 60); };

  // ---------- network ----------
  net.on('msg', (from, m) => {
    if (!G.running || !net.host) return;
    if (m.t === 'me') { const P = G.players.get(from); if (P && from !== net.myId) { P.interp.push(m); P.last = m; } return; }
    if (m.t === 'dig') return hostBurn(from, m);
    if (m.t === 'kick') return hostKick(from, m);
    if (m.t === 'use') return hostUse(from, m);
    if (m.t === 'tool') { if (!G.over) { if (tools.use(from, m)) useTool(from, TOOL_OF[m.k]); const q = posOf(from); if (q && !m.rock) noise(q.x, q.y - 13, (LOUD[m.k] || 80) * modOf(from).quiet); } return; } // (a hook in rock is only told so that it counts: it makes no more noise than it did)
    if (m.t === 'build') return hostBuild(from, m);
    if (m.t === 'pod') { const T = G.things.get(m.id); if (T && T.k === BUILD.B.pod && T.a > 0) { T.a = Math.max(0, T.a - 4); G.thingsDirty = true; } return; } // a suit filled up at an air pod
    if (m.t === 'say') { if (m.k === 'line') poop('line', from); else if (m.k === 'box') poop('box', from, true); return; }
    if (m.t === 'vote' || m.t === 'cvote' || m.t === 'ready' || m.t === 'toast') return campMsg(from, m);
    if (m.t === 'pick') return hostPick(from, m);
    if (m.t === 'log') return hostLog(from, m);
    if (m.t === 'past') return hostPast(from);
    if (m.t === 'hand') return hostCall(from, m);
    if (m.t === 'moment') return hostMoment(from);
    if (m.t === 'chose') return hostChose(from, m);
    if (m.t === 'skill') return hostSkill(from, m);
    if (m.t === 'tut') { if (TUT_OWN.has(m.k)) tutDo(m.k, from); return; }
    if (m.t === 'brief') return hostBrief(from, m);
    if (m.t === 'shake') return hostShake(from);
    if (m.t === 'raise') { const a = posOf(from), b = ghostAt(m.id); if (holderOf('doc') === from && m.id !== from && G.players.has(m.id) && a && b && Math.hypot(a.x - b.x, a.y - b.y) < 60 && !(G.fin && G.fin.ghost)) { net.sendTo(m.id, { t: 'raised', by: from }); bark(from, 'fix'); diary(`${nameOf(from)} raised ${nameOf(m.id)} from the dead`); } return; } // (only the medic, beside the ghost)
    if (m.t === 'mend') { const a = posOf(from), b = posOf(m.id); if (holderOf('doc') === from && m.id !== from && G.players.has(m.id) && a && b && Math.hypot(a.x - b.x, a.y - b.y) < 60) { net.sendTo(m.id, { t: 'mended', by: from }); bark(from, 'fix'); } return; } // (only the medic, and only beside them)
    if (m.t === 'wind') { if (modOf(from).spare && !G.over) { diary(`${nameOf(from)} should have died, and did not`); bark(from, 'back'); } return; }
    if (m.t === 'act') return hostAct(from, m);
    if (m.t === 'spared') { const d = holderOf('doc'); if (d && d !== from && modOf(d).save && (G.sparedN = (G.sparedN || 0) + 1) <= 8) { net.broadcast({ t: 'feed', html: `<b>${esc(nameOf(d))}</b> kept <b>${esc(nameOf(from))}</b> on their feet. Not today` }); diary(`${nameOf(d)} would not let ${nameOf(from)} die`); bark(d, 'fix'); } return; }
    if (m.t === 'bark') { if (BARK_OWN[m.k] && !G.over) bark(from, m.k); return; } // (what a miner's own machine knows first: it got hurt, it is back, it is in the spores)
    if (m.t === 'line') { const P = G.players.get(from); if (P && Array.isArray(m.p) && m.p.length <= 64) { P.line = m.d >= 0 ? { d: m.d | 0, p: m.p } : null; net.broadcast({ t: 'line', id: from, d: m.d, p: m.p }, { self: false }); } return; }
    if (m.t === 'died') {
      if (m.why !== 'left') G.stats[from] && G.stats[from].deaths++; // (a miner the drop left behind was counted when it went)
      if (m.why !== 'left' && (G.diedN = (G.diedN || 0) + 1) <= 4) diary(`${nameOf(from)} ${HOW[m.why] || HOW.fall}`); // (the first few of a layer: the tally has the rest)
      net.broadcast({ t: 'gore', id: from, x: m.x, y: m.y, why: m.why }); noise(m.x, m.y - 13, 200); poop(m.why in DEATHS ? m.why : 'fall', from, true);
      { const up = [...G.players.keys()].filter(id => id !== from && posOf(id)); if (!(up.length && bark(up[Math.floor(Math.random() * up.length)], 'mate')) && Math.random() < 0.6) radio('mate'); }
      // what they were carrying spills where they fell
      const p = G.packs.get(from); if (p && isFinite(m.x) && isFinite(m.y)) { ['ore', 'ice', 'shard'].forEach((k, s) => { for (let n = 0; n < p[s]; n++) spawnEnt(k, m.x + (Math.random() - 0.5) * 10, m.y - 12, (Math.random() - 0.5) * 160, -80 - Math.random() * 120); }); setPack(from, [0, 0, 0]); }
    }
  });
  net.on('hostmsg', m => {
    if (m.t === 'cast') return gotCast(m); // (who is who can arrive a moment before the world does)
    if (!G.running) return;
    switch (m.t) {
      case 'cells': if (!net.host) applyCells(m.d); return;
      case 'things': if (!net.host) gotThings(m.d); return;
      case 'sync': if (!net.host) { if (m.rig) gotRig(m.rig); if (m.things) gotThings(m.things); applyCells(m.d); if (m.team) { G.team = m.team; G.stats = m.stats; } } return;
      case 'snap': if (!net.host) gotSnap(m); return;
      case 'rig': if (!net.host) gotRig(m.d); return;
      case 'pack': G.pack = m.p; return;
      case 'line': if (m.id !== net.myId) { const P = G.players.get(m.id); if (P) P.line = m.d >= 0 ? { d: m.d, p: m.p } : null; } return;
      case 'fx': fx(m); return;
      case 'unlock': gotUnlock(m.k); return;
      case 'deep': if (!net.host && G.run) { G.run.deep = cleanDeep(m.dp); G.run.traits = cleanTraits(m.tr); G.run.mood = clampMood(m.mood); refreshMods(); G.planetSaid = false; } return;
      case 'feed': feed(m.poop ? `<span class="poop">POOP:</span> ${esc(say(m.text))}` : m.html); if (m.poop) sfx('poop' + (Math.random() < 0.5 ? 0 : 1), 0.35); return;
      case 'team': G.team = m.team; if (m.stats) G.stats = m.stats; return;
      case 'hurt': if (hurt(m.a, m.why) && isFinite(m.kx) && G.me && !G.dead) { G.me.vx = m.kx; G.me.vy = Math.min(G.me.vy, -170); G.me.ground = false; } return;
      case 'boss': gotBoss(m); return;
      case 'fin': G.finC = m.f; return;
      case 'latched': if (m.n > (G.latched | 0) && !G.shookTold) { G.shookTold = true; feed(`<b>Antibodies on you.</b> Roll (${input.glyph('roll')}) or kick (${input.glyph('kick')}) to throw them off, or get a crewmate to burn them off you.`); } if (m.n > (G.latched | 0)) play('slime', 0.4, 1.6); G.latched = m.n | 0; return;
      case 'raised': raised(nameOf(m.by)); return;
      case 'traits': G.run.traits = cleanTraits(m.tr); refreshMods(); return; // (a test's: a planet's traits come with the start message)
      case 'mended': if (G.me && !G.dead) { mended(nameOf(m.by)); G.suit = Math.min(1, G.suit + 0.1); } return;
      case 'shoved': if (G.me && !G.dead) { G.me.vx += m.vx; G.me.vy = Math.min(G.me.vy, m.vy); G.me.ground = false; } return;
      case 'gore': gore(m); return;
      case 'beat': if (m.big) { G.shake = 1.2; } return;
      case 'end': endDig(m); return;
      case 'bark': gotBark(m); return;
      case 'story': gotStory(m); return;
      case 'pasted': G.pastHeard = true; feed(`<b>${esc(nameOf(m.by))}</b> played an old crew's recorder. Some of those names are yours.`); sfx('ding', 0.4); return;
      case 'sk': gotSkills(m); return;
      case 'tut': gotTut(m); return;
      case 'rl': gotRelics(m); return;
      case 'reading': G.reading = Array.isArray(m.ids) ? m.ids.slice(0, 16) : []; paintShift(); return;
      case 'ms': gotMastery(m); return;
      case 'combo': gotCombo(m); return;
      case 'act': gotAct(m); return;
      case 'call': gotCall(m); return;
      case 'moment': if (m.who === G.cast[net.myId]) openMoment(m.who); return;
      case 'called': gotCalled(m); return;
      case 'diary': if (!net.host && m.e) { G.run.diary = cleanDiary([...G.run.diary, m.e]); } if (G.bookOpen) paintBook(); return;
      case 'camp': G.over = true; hub.toggle(false); openLocker(false); openCast(false); if (G.bmode >= 0) { G.bmode = -1; paintBuild(); } camp.show(m.c); return;
    }
  });
  net.on('roster', () => { if (!G.running) return; syncRoster(); if (net.host && G.campS) { campCrew(); sendCamp(); } if (G.castOpen) paintCast(); });
  net.on('join', id => {
    if (!G.running || !net.host || !net.started) return;
    net.sendTo(id, { ...startMsg(), late: 1 }); castAll();
    // where the Rig is, then every grain changed since the cave was made, in pieces (one big message can be too big for a data channel)
    const all = pack(G.w, G.w.edited); for (let k = 0; k < all.length || k === 0; k += SYNC_N) net.sendTo(id, { t: 'sync', d: all.slice(k, k + SYNC_N), rig: k ? undefined : RIG.packRig(G.rig), things: k ? undefined : BUILD.packThings(G.things), team: G.team, stats: G.stats });
    for (const P of G.players.values()) if (P.id !== id) { const L = P.id === net.myId ? G.line : P.line; if (L) net.sendTo(id, { t: 'line', id: P.id, d: L.d, p: L.p }); }
    net.broadcast({ t: 'feed', html: `<b>${esc(nameOf(id))}</b> woke up on the bridge` });
    if (G.campS) { campCrew(); net.sendTo(id, { t: 'camp', c: G.campS }); }
    if (G.won && G.won.w === G.w) for (const k of G.won.ks) net.sendTo(id, { t: 'unlock', k }); // (a miner whose link was down when the guardian fell came back without its gadget, for good)
  });
  net.on('leave', id => { if (!G.running || !net.host) return; G.packs.delete(id); if (G.cast[id]) { delete G.cast[id]; net.broadcast({ t: 'cast', c: G.cast }); } net.broadcast({ t: 'feed', html: `${esc(G.players.get(id) ? G.players.get(id).name : G.gone && G.gone.id === id ? G.gone.name : 'A miner')} left` }); });

  function applyCells(d) { const got = unpack(G.w, d), list = new Array(got.length); for (let k = 0; k < got.length; k++) list[k] = got[k][0]; view.syncCells(G.w, list); }
  function gotSnap(m) {
    const now = performance.now();
    for (const s of m.p) { const [id] = s; if (id === net.myId) continue; const P = G.players.get(id); if (P) P.interp.push(unS(s), now); }
    const seen = new Set();
    for (const [id, k, x, y, f] of m.e) { seen.add(id); let E = G.ents.get(id); if (!E) { E = { id, k, x, y, interp: new Interp(110) }; G.ents.set(id, E); } E.f = f; E.interp.push({ x, y }, now); }
    for (const id of [...G.ents.keys()]) if (!seen.has(id)) { const E = G.ents.get(id); if (KIND[E.k].slot !== undefined) sparkle(E.x, E.y, E.k); G.ents.delete(id); }
  }
  const unS = ([, x, y, f, a, n, l, s, d, h, o, w, gx, gy]) => ({ x, y, f, a: a / 100, n, l, s, d, h, o, w, gx, gy });

  // ---------- the Rig ----------
  const doorPx = k => { const R = G.rig, d = RIG.DOORS[k]; return { x: R.cx * CELL + d.x, y: R.cy * CELL + d.y + (k ? 0 : -3) }; };
  const sendRig = () => { G.rigT = 0; if (net.host && net.online) net.broadcast({ t: 'rig', d: RIG.packRig(G.rig) }, { self: false }); };
  function gotRig(d) { const R = G.rig, from = R.cy, cy = RIG.unpackRig(R, d); if (cy !== from) { R.cy = cy; rigMoved(from); } }
  // the hull is somewhere new: redraw its grains, and anyone aboard rides along
  function rigMoved(from) {
    const R = G.rig, w = G.w, d = (R.cy - from) * CELL, box = RIG.stampRig(w, R, from);
    view.syncRect(w, ...box); view.rig.x = R.cx * CELL; view.rig.y = R.cy * CELL;
    const B = G.me, p = RIG.rigPx(R), oy = from * CELL; if (!B) return;
    if (!G.dead && B.x > p.x && B.x < p.x + p.w && B.y > oy + 2 && B.y <= oy + p.h + 2) { B.y += d; B.peakY += d; B.lift -= d; }
    // the thump of it settling, felt aboard and heard nearby
    const near = Math.hypot(B.x - (p.x + p.w / 2), B.y - (p.y + p.h / 2));
    if (near < 300 && d > 0) { G.shake = Math.max(G.shake, 0.1); if ((G.thumpT || 0) < G.t) { G.thumpT = G.t + 0.5; playAt('metalH', p.x + p.w / 2, p.y + p.h, 0.3, 0.6); } }
    for (let k = 0; k < 5; k++) part(p.x + Math.random() * p.w, p.y + p.h + RIG.BIT * CELL - 2, (Math.random() - 0.5) * 120, -Math.random() * 60, [0.5, 0.45, 0.45], { t: 0.5 + Math.random() * 0.5, g: 200 });
  }
  // host: what the Rig's rules said happened this frame
  function rigEvents(ev) {
    const R = G.rig; let from = R.cy, tell = false;
    for (const e of ev) switch (e[0]) {
      case 'grind': RIG.deposit(R, RIG.grindRow(G.w, R, e[1])); break;
      case 'down': R.cy++; break;
      case 'plug': tell = true; startShatter(); startFlood(); break;
      case 'plugAt': tell = true; if (e[1] <= 0.5 && e[1] > 0.25 && !G.said.plugHalf) { G.said.plugHalf = true; poop('plugHalf', null, true); } else if (e[1] <= 0.25 && e[1] > 0 && !G.said.plugNear) { G.said.plugNear = true; poop('plugNear', null, true); } break;
      case 'out': G.outNow = true; break;
      case 'done': tell = true; net.broadcast({ t: 'fx', k: 'rig', e: 'done' }); if (G.outNow) { G.outNow = false; drilledOut(); } else poop(R.last ? 'done' : 'floor', null, true); break;
      case 'count': tell = true; net.broadcast({ t: 'fx', k: 'rig', e: 'count', n: e[1] }); break;
      case 'drop': tell = true; startCamp(); break;
      case 'dead': tell = true; net.broadcast({ t: 'fx', k: 'rig', e: 'dead' }); poop('dead', null, true); diary('The Rig was lost'); if (!G.over) { G.over = true; net.broadcast({ t: 'end', lost: 1, rows: rowsNow() }); } break;
      default: tell = true; net.broadcast({ t: 'fx', k: 'rig', e: e[0] }); poop(e[0], null, true); if (e[0] === 'scram') diary('The Rig overheated and shut itself down');
    }
    if (R.cy !== from) { rigMoved(from); if (BUILD.crush(G.w, G.things)) sendThings(); if (!G.half && RIG.depthFrac(R) >= 0.5) { G.half = true; poop('half', null, true); } if (!G.called && !TEST && RIG.depthFrac(R) >= CALL_AT) startCall(); }
    if (R.cy !== from || tell) sendRig();
  }
  // a miner's pack: [ore, ice, shards]
  // dinner at the last camp night changes this layer a little
  const packMax = (id = net.myId) => PACK + (mealOf(G.run.buff).pack || 0) + modOf(id).pack, tankS = () => TANK * (mealOf(G.run.buff).air || 1) * G.my.air;
  const rallyOf = id => (G.rally && G.rally[id] > G.t ? 1.25 : 1); // (host: who a rally shout reached, and until when)
  const packOf = id => { let p = G.packs.get(id); if (!p) { p = [0, 0, 0]; G.packs.set(id, p); } return p; };
  const setPack = (id, p) => { G.packs.set(id, p); net.sendTo(id, { t: 'pack', p }); };
  function hostUse(from, m) {
    if (G.over) return; const R = G.rig, id = String(m.s || ''), s = posOf(from) || (RIG.STATIONS[id] && !GHOST_NO.has(id) ? ghostAt(from) : null), st = G.stats[from]; if (!s) return; // (a ghost can still work the Rig's buttons)
    const near = (x, y, rx, ry) => Math.abs(s.x - x) < rx && Math.abs(s.y - y) < ry;
    let ok = false;
    if (id === 'relic') return hostRelic(from, m);
    if (id === 'rewire') return hostRewire(from, m);
    if (id === 'queen') { if (!feedQueen(from)) net.sendTo(from, { t: 'fx', k: 'use', s: 'queen', ok: 0, by: from, x: r1(s.x), y: r1(s.y) }); return; }
    if (id.startsWith('breach')) {
      const b = R.breaches.find(b => 'breach' + b[0] === id); if (!b) return; const p = RIG.breachPx(R, b); if (!near(p.x, p.y + 14, 44, 48)) return;
      ok = RIG.patch(R, b[0]); if (ok) { R.hull = Math.min(1, R.hull + RIG.TUNE.patch * (modOf(from).patch - 1)); st && st.fixes++; poop('patch', from, true); bark(from, 'fix'); }
    } else {
      if (!RIG.STATIONS[id]) return; const p = RIG.stationPx(R, id); if (!near(p.x, p.y, 50, 34)) return;
      if (id === 'throttle' && R.done && !R.last && R.held === 6) ok = payToll(from); // (a kind planet's Ferryman: the lever pays its fare out of the hopper)
      else if (id === 'throttle' && R.done && !R.last) { const k = RIG.dropLever(R); ok = k > 0; if (k === 1) { G.lever = from; poop('lever', from, true); } else if (k === 2) poop('abort', from, true); else if (R.held) poop(['held', 'held', 'heldFeed', 'heldBrood', 'heldPrune', 'heldFerry', 'heldFerry', 'heldWard', 'heldWardCalm'][R.held] || 'held', from); } // the drop lever
      else if (id === 'throttle') { ok = RIG.setThrottle(R, (R.thr + 1) % 3); if (ok) poop(['stop', 'go', 'full'][R.thr], from); if (ok && R.thr) tutDo('go', from); }
      else if (id === 'chute') { const p = packOf(from), n = p[0] + p[1] + p[2]; if (n) { ok = true; RIG.deposit(R, { ore: p[0] + (modOf(from).chute ? Math.floor(p[0] / 4) : 0), ice: p[1], shard: p[2] }); st && (st.ore += p[0] + p[2] * 3); poop(p[1] > p[0] ? 'ice' : 'haul', from); setPack(from, [0, 0, 0]); bark(from, 'haul'); tutDo('chute', from); } }
      else if (id === 'breaker') { ok = RIG.resetBreaker(R); if (ok) { st && st.fixes++; poop('breaker', from, true); bark(from, 'fix'); } }
      else if (id === 'reactor') { ok = RIG.stoke(R); if (ok && Math.random() < 0.25) poop('stoke', from); if (ok) tutDo('stoke', from); }
      else if (id === 'valve') { ok = RIG.flush(R); if (ok) { st && st.fixes++; poop('flush', from); bark(from, 'fix'); } }
      else if (id === 'motor') ok = kickMotor(from);
    }
    net.broadcast({ t: 'fx', k: 'use', s: id, ok: ok ? 1 : 0, by: from, x: r1(s.x), y: r1(s.y) });
    sendRig();
  }
  function kickMotor(from) { if (G.tm.unjam && G.rig.jam > 1) G.rig.jam = 1; const k = RIG.kickMotor(G.rig); if (k === 2) { const st = G.stats[from]; st && st.fixes++; poop('unjam', from, true); bark(from, 'fix'); } return k > 0; }

  // ---------- host rules ----------
  // one tick of a miner's burner. They send one about twelve times a second for as long as the button is held
  function hostBurn(from, m) {
    if (G.over || !isFinite(m.a)) return;
    const s = posOf(from); if (!s) return;
    // no faster than the tool burns, whatever is sent: a tick is earned every BURN_DT on the wall clock (messages come in bunches, so a few may wait)
    const now = performance.now() / 1000, st = G.burns[from] || (G.burns[from] = { at: now, have: 2, n: 0 });
    st.have = Math.min(4, st.have + (now - st.at) / BURN_DT); st.at = now; if (st.have < 1) return; st.have--; st.n++;
    // from where the miner says they are, if that's near where the host has them: the plan hangs on their boots, and their own machine draws it
    const near = isFinite(m.x) && isFinite(m.y) && Math.hypot(m.x - s.x, m.y - s.y) < 40, x = near ? m.x : s.x, y = (near ? m.y : s.y) - BURN_UP;
    const ax = Math.cos(m.a), ay = Math.sin(m.a), r = burn(G.w, x, y, ax, ay, (mealOf(G.run.buff).dig || 1) * modOf(from).dig * rallyOf(from));
    const hx = x + ax * 14, hy = y + ay * 14;
    if (r.fell > 12) net.broadcast({ t: 'fx', k: 'bite', x: r1(hx), y: r1(hy), m: r.m, n: 0, f: r.fell, by: from, q: 1 });
    // anything alive in the beam takes it four times a second, as it did a pick; and a crawler hears it
    let used = r.hit > 0; // (mastery counts a tick that worked on rock, broken yet or not, or on something alive)
    if (st.n % 3 === 0) { if (hitCritters(from, x, y - 1, x + ax * (REACH + 6), y - 1 + ay * (REACH + 6), 7, 1, ax * 120, -90, 0.5, 'pick')) used = true; noise(x, y, (r.hit ? 110 : 50) * modOf(from).quiet); }
    if (used) useTool(from, 'pick');
    if (r.n || r.fell) afterBite(from, r, hx, hy, ax, ay);
    return r;
  }
  // a round bite out of the grains that leaves rubble, as the jackhammer takes: only the tests ask for one by itself (KR.bite)
  function hostDig(from, m) {
    if (G.over || !isFinite(m.x) || !isFinite(m.y) || !isFinite(m.a)) return;
    const ax = Math.cos(m.a), ay = Math.sin(m.a), r = bite(G.w, m.x, m.y, ax, ay, 7, 9 + 6 * Math.abs(ax), m.p, 0);
    net.broadcast({ t: 'fx', k: 'bite', x: m.x, y: m.y, m: r.m, n: r.n, b: r.bounce ? 1 : 0, f: r.fell, by: from });
    const st = G.stats[from]; if (st) st.dug += r.n + r.fell; drops(r);
    return r;
  }
  function hostKick(from, m) {
    if (G.over) return;
    if (!posOf(from)) { const h = heartAt(); if (G.fin && G.fin.ghost && ghostAt(from) && Math.abs(m.x + m.f * 12 - h.x) < TILE * 3.5 && Math.abs(m.y - h.y) < TILE * 3.5) finKick(from, m.x + m.f * 12, m.y); return; } // (a ghost's boot only counts at the heart, once the whole crew is dead)
    const st = G.stats[from]; st && st.kicks++;
    const kx = m.x + m.f * 12, ky = m.y, R = G.rig;
    for (const E of G.ents.values()) { if (CRITTER[E.k] || E.k === 'spore' || E.k === 'spike' || E.k === 'relic' || STILL[E.k]) continue; const d = Math.hypot(E.x - kx, E.y - ky); if (d > 20 + E.r) continue; const heavy = E.k === 'boulder', kf = modOf(from).kick; E.vx = m.f * (heavy ? 250 : 320) * kf + (m.ax || 0) * 60; E.vy = (heavy ? -150 : -200) * (0.5 + kf * 0.5); E.kicked = from; E.stuck = 0; if (heavy) { E.kickBy = from; E.kickT = G.t; } } // (kickBy, kickT: a crewmate who hooks it in the next three seconds has a swing)
    hitCritters(from, kx - m.f * 8, ky, kx + m.f * 10, ky, 12, 1, m.f * 260, -190, 1.6, 'kick'); noise(kx, ky, 110 * modOf(from).quiet); // a boot sends a mite flying and knocks an eater off the hull
    for (const P of G.players.values()) { if (P.id === from) continue; const s = P.id === net.myId ? { x: G.me.x, y: G.me.y } : P.last; if (!s) continue; if (Math.abs(s.x - kx) < 16 && Math.abs(s.y - 13 - ky) < 20) net.sendTo(P.id, { t: 'shoved', vx: m.f * 260, vy: -190 }); }
    // a jammed drill motor wants a boot
    const mo = RIG.stationPx(R, 'motor'); if (R.jam && Math.abs(kx - mo.x) < 50 && Math.abs(ky - (mo.y - 12)) < 34) { kickMotor(from); net.broadcast({ t: 'fx', k: 'use', s: 'motor', ok: 1, by: from, x: r1(kx), y: r1(ky) }); sendRig(); }
    // the heart: once the drill has it pinned, kick it enough times and this dig is over
    const hx = (G.w.heart.x + 0.5) * TILE, hy = (G.w.heart.y + 0.5) * TILE;
    if (Math.abs(kx - hx) < TILE * 2.9 && Math.abs(ky - hy) < TILE * 2.9) {
      if (!R.done) { poop('notyet', from); net.broadcast({ t: 'fx', k: 'heart', x: kx, y: ky, soft: 1 }); return; }
      return finKick(from, kx, ky);
    }
  }
  function hostTick() {
    const w = G.w, R = G.rig; if (!G.simOff) step(w);
    const bodies = []; for (const P of G.players.values()) { const s = posOf(P.id); if (s) bodies.push([P.id, s.x, s.y]); }
    const p = RIG.rigPx(R), turning = RIG.drilling(R), bitY = p.y + p.h;
    for (const E of G.ents.values()) {
      // under the drill: ore goes up the pipe to the hopper, anything else is ground to dust
      if (E.k === 'relic' || E.k === 'queen') continue; // (never ground up, never in a pack; and nothing ends the Queen but queenHit: the bit took her off the map with no fight won, no gadget and no word)
      if (turning && E.x > p.x && E.x < p.x + p.w && E.y > bitY - 6 && E.y < bitY + RIG.BIT * CELL + 6) { if (CRITTER[E.k]) { killCritter(E, null); continue; } G.ents.delete(E.id); if (E.k === 'charge') { tools.boom(E.x, E.y, 40, E.by); continue; } if (KIND[E.k].slot !== undefined) RIG.deposit(R, { [E.k]: 1 }); net.broadcast({ t: 'fx', k: 'ground', x: r1(E.x), y: r1(E.y), e: E.k }); continue; }
      if (CRITTER[E.k] || (KIND[E.k].slot === undefined && E.k !== 'boulder')) continue;
      for (const [id, bx, by] of bodies) {
        const d = Math.hypot(E.x - bx, E.y - (by - 12));
        // a chunk a miner touches goes in their pack, if there's room
        if (E.k !== 'boulder' && d < 15 && E.age > 0.5) { const pk = packOf(id); if (pk[0] + pk[1] + pk[2] >= packMax(id)) continue; G.ents.delete(E.id); pk[KIND[E.k].slot]++; setPack(id, pk); net.broadcast({ t: 'fx', k: 'pick', x: E.x, y: E.y, e: E.k, by: id }); if (Math.random() < 0.1) poop('ore'); else bark(id, 'ore'); break; }
        // a boulder rolling over a miner hurts
        if (E.k === 'boulder' && d < 14 && Math.hypot(E.vx, E.vy) > 160 && (E.hurtT || 0) < G.t) { E.hurtT = G.t + 0.6; net.sendTo(id, { t: 'hurt', a: 0.4, why: 'boulder' }); }
      }
    }
    // nobody stands under a turning drill for long
    if (turning) for (const [id, bx, by] of bodies) if (RIG.inBit(R, bx, by - 4) || RIG.inBit(R, bx, by - 22)) net.sendTo(id, { t: 'hurt', a: 2, why: 'drill' });
    // somebody got near the heart: POOP notices
    if (!G.team.found) for (const [id, bx, by] of bodies) if (Math.hypot(bx / TILE - G.w.heart.x, by / TILE - G.w.heart.y) < 16) { G.team.found = true; net.broadcast({ t: 'team', team: G.team }); poop('heart', null, true); const ww = w; setTimeout(() => G.running && G.w === ww && bark(id, 'heart', true), 2600); if (!TEST) setTimeout(() => G.running && G.w === ww && radio('heart', 'ada'), 6000); break; }
    if (w.changed.size) { if (net.online) { const d = pack(w, w.changed, true); for (let k = 0; k < d.length; k += SYNC_N) net.broadcast({ t: 'cells', d: d.slice(k, k + SYNC_N) }, { self: false }); } view.syncCells(w, w.changed); w.changed.clear(); }
  }
  // facing, what it's doing, foamed, shell gone. The Queen's own: facing, st (three bits), foamed, rage (two bits), just got up, begging
  const critBits = E => E.k === 'queen' ? (E.f ? 1 : 0) | (E.st << 1) | (E.foam > 0 ? 16 : 0) | (E.rage << 5) | (E.guard > 0 ? 128 : 0) | (E.calm ? 256 : 0) : (E.f ? 1 : 0) | (E.st << 1) | (E.foam > 0 ? 8 : 0) | (E.k === 'crawler' && !(E.shell > 0) ? 16 : 0) | (E.ally ? 32 : 0) | (E.up ? 64 : 0) | (E.ice > 0 && E.foam > 0 ? 128 : 0); // (128: frozen by the cryo gun)
  function hostSnap() {
    const p = [];
    for (const P of G.players.values()) { if (P.id === net.myId) p.push(myState()); else if (P.last) { const s = P.last; p.push([P.id, s.x, s.y, s.f, s.a, s.n, s.l, s.s, s.d, s.h, s.o, s.w | 0, s.gx | 0, s.gy | 0]); } }
    const e = []; for (const E of G.ents.values()) e.push(CRITTER[E.k] ? [E.id, E.k, r1(E.x), r1(E.y), critBits(E)] : STILL[E.k] ? [E.id, E.k, r1(E.x), r1(E.y), stillBits(E)] : E.k === 'charge' ? [E.id, E.k, r1(E.x), r1(E.y), Math.ceil(E.fuse * 10)] : E.k === 'spore' ? [E.id, E.k, r1(E.x), r1(E.y), Math.ceil(E.life)] : E.k === 'relic' ? [E.id, E.k, r1(E.x), r1(E.y), RELIC_IDS.indexOf(E.rl)] : E.k === 'flare' ? [E.id, E.k, r1(E.x), r1(E.y), Math.ceil(E.life)] : [E.id, E.k, r1(E.x), r1(E.y)]);
    net.broadcast({ t: 'snap', p, e }, { fast: true, self: false });
  }
  const total = p => { const s = { ...(G.stats[p.id] || newStats()) }, T = G.tally[p.name]; if (T) for (const k in s) s[k] += T[k] || 0; return s; }; // with the layers above
  const rowsNow = () => [...net.players.values()].map(p => { const s = total(p); return { id: p.id, name: p.name, color: p.color, score: s.ore * 3 + Math.round(s.dug / 16) + s.kicks + s.fixes * 4 + s.kills * 3 + (s.built || 0) * 2, stats: { Hauled: s.ore, Dug: Math.round(s.dug / 16), Fixes: s.fixes, Built: s.built || 0, Kills: s.kills, Kicks: s.kicks, Deaths: s.deaths } }; });

  // ---------- effects ----------
  const hex3 = h => [parseInt(h.slice(1, 3), 16) / 255, parseInt(h.slice(3, 5), 16) / 255, parseInt(h.slice(5, 7), 16) / 255];
  const tintsOf = key => { const P = biome(key).pal, T = {}, put = (m, list) => { if (list) T[m] = hex3(list[0]).map(v => Math.min(1, v * 1.35)); }; put(M.DIRT, P.dirt); put(M.SOIL, P.soil || P.dirt); put(M.ROCK, P.rock); put(M.GRAVEL, P.gravel || P.rock); put(M.SAND, P.sand); put(M.BED, P.bed); return T; };
  const tileColor = m => (G.tints && G.tints[m]) || ({ [M.FUNGUS]: [0.3, 0.95, 0.7], [M.FLESH]: [0.75, 0.14, 0.2], [M.BONE]: [0.9, 0.86, 0.75], [M.DIRT]: [0.5, 0.3, 0.2], [M.SOIL]: [0.5, 0.3, 0.2], [M.ROCK]: [0.38, 0.35, 0.42], [M.GRAVEL]: [0.4, 0.37, 0.44], [M.SAND]: [0.75, 0.6, 0.38], [M.ORE]: [0.85, 0.6, 0.25], [M.CRYST]: [0.4, 0.85, 1], [M.ICE]: [0.75, 0.9, 1], [M.METAL]: [0.6, 0.62, 0.68], [M.HEART]: [0.7, 0.1, 0.15], [M.BED]: [0.2, 0.2, 0.25], [M.SCRAP]: [0.55, 0.5, 0.45], [M.BRACE]: [0.6, 0.62, 0.68] }[m] || [0.5, 0.5, 0.5]);
  function part(x, y, vx, vy, c, o = {}) { if (G.parts.length > 900) G.parts.shift(); G.parts.push({ x, y, vx, vy, c, t: o.t ?? 0.6 + Math.random() * 0.5, s: o.s || 1, gl: !!o.gl, stick: !!o.stick, g: o.g ?? 500 }); }
  function debris(x, y, m, n = 6, spread = 6) { const c = tileColor(m); for (let k = 0; k < n; k++) part(x + (Math.random() - 0.5) * spread * 2, y + (Math.random() - 0.5) * spread * 2, (Math.random() - 0.5) * 140, -Math.random() * 140, c.map(v => v * (0.7 + Math.random() * 0.5)), { s: Math.random() < 0.4 ? 2 : 1 }); }
  function sparks(x, y, n, c = [1, 0.85, 0.5]) { for (let k = 0; k < n; k++) part(x, y, (Math.random() - 0.5) * 220, -Math.random() * 170, c, { t: 0.25 + Math.random() * 0.25, gl: true, g: 300 }); }
  function sparkle(x, y, k) { for (let j = 0; j < 8; j++) part(x, y, (Math.random() - 0.5) * 80, -40 - Math.random() * 80, k === 'shard' ? [0.5, 0.9, 1] : k === 'ice' ? [0.8, 0.95, 1] : [1, 0.85, 0.4], { t: 0.5, gl: true, g: 100 }); }
  function steam(x, y, n) { for (let k = 0; k < n; k++) part(x + (Math.random() - 0.5) * 14, y + (Math.random() - 0.5) * 8, (Math.random() - 0.5) * 50, -30 - Math.random() * 70, [0.85, 0.92, 0.95], { t: 0.6 + Math.random() * 0.8, g: -60, s: Math.random() < 0.5 ? 2 : 1 }); }
  // a spore cloud: a slow boil of motes, thick in the middle. It thins out in its last seconds
  function drawCloud(E, life) {
    const r = KIND.spore.r, thin = Math.min(1, life / 4), n = Math.round(110 * thin);
    for (let k = 0; k < n; k++) {
      const a = hash(E.id, k, 5) * 6.283 + G.t * (0.1 + hash(k, E.id, 6) * 0.25) * (k & 1 ? 1 : -1), d = r * Math.sqrt(hash(E.id, k, 7)) * (0.92 + 0.08 * Math.sin(G.t * 0.9 + k));
      const s = k % 9 === 0 ? 4 : k % 3 === 0 ? 3 : 2, c = k % 5 === 0 ? [0.85, 1, 0.5] : k % 2 ? [0.42, 0.62, 0.24] : [0.6, 0.8, 0.32];
      view.rect(E.x + Math.cos(a) * d - s / 2, E.y + Math.sin(a) * d * 0.8 - s / 2, s, s, c, k % 5 === 0);
    }
  }
  function fx(m) {
    if (m.k === 'flareOut') { playAt('field', m.x, m.y, 0.4, 1.8); return; }
    if (m.k === 'ring') { const near = earShot(m.x, m.y); sfx('bell0', 0.7 * near, 0.5); sfx('bell0', 0.4 * near, 1); for (let k = 0; k < 24; k++) { const a = m.a + (Math.random() - 0.5) * 1.3, v = 60 + Math.random() * 140; part(m.x + Math.cos(a) * 10, m.y + Math.sin(a) * 10, Math.cos(a) * v, Math.sin(a) * v, [0.75, 0.95, 1], { t: 0.35, g: 0, gl: true }); } if (m.n) { playAt('glass', m.x + Math.cos(m.a) * 30, m.y + Math.sin(m.a) * 30, 0.8, 1.2); G.shake = Math.max(G.shake, 0.2); } return; }
    if (m.k === 'arc') { playAt('field', m.x, m.y, 0.7, 2.8); G.arcs = (G.arcs || []).concat((m.p || []).map(([x, y]) => ({ x0: m.x, y0: m.y, x, y, t: G.t + 0.25 }))); if (m.w) for (let k = 0; k < 14; k++) part(m.x + (Math.random() - 0.5) * 60, m.y + (Math.random() - 0.5) * 20, 0, -10, [0.7, 0.9, 1], { t: 0.3, g: 0, gl: true }); return; }
    if (m.k === 'frost') { for (let k = 0; k < 6; k++) part(m.x + (Math.random() - 0.5) * 12, m.y + (Math.random() - 0.5) * 12, (Math.random() - 0.5) * 20, -10, [0.85, 0.97, 1], { t: 0.5, g: 20, gl: true }); if (m.n) playAt('glass', m.x, m.y, 0.25, 2.4); return; }
    if (m.k === 'frozen') { playAt('glass', m.x, m.y, 0.6, 1.6); return; }
    if (m.k === 'kitDown' || m.k === 'fold') { playAt('metalH', m.x, m.y, 0.5, m.k === 'fold' ? 1.6 : 1); sparks(m.x, m.y, 4); return; }
    if (m.k === 'rumble') { G.shake = Math.max(G.shake, 0.45); sfx('thud', 0.5, 0.3); input.rumble(0.3, 0.2, 900); return; }
    if (m.k === 'quake') { G.shake = Math.max(G.shake, 2.2); sfx('boom', 0.6, 0.35); sfx('thud', 1, 0.3); input.rumble(1, 0.9, 900); G.quaked = (G.quaked || 0) + 1; return; }
    if (m.k === 'gulp') { playAt('slime', m.x, m.y, 0.5, 1.3); for (let k = 0; k < 6; k++) part(m.x + (Math.random() - 0.5) * 6, m.y, (Math.random() - 0.5) * 60, -20 - Math.random() * 40, [0.85, 0.55, 0.2], { t: 0.4 }); return; }
    if (m.k === 'swell') { playAt('soft', m.x, m.y, 0.8, 0.5); playAt('pop', m.x, m.y, 0.4, 0.5); return; }
    if (m.k === 'heal') { const c = G.w.biome === 'living' ? [0.95, 0.45, 0.5] : G.w.biome === 'fungal' ? [0.5, 0.9, 0.7] : [0.75, 0.68, 0.6]; for (let k = 0; k < 5; k++) part(m.x + (Math.random() - 0.5) * 10, m.y + (Math.random() - 0.5) * 10, (Math.random() - 0.5) * 14, -6 - Math.random() * 14, c, { t: 0.5 + Math.random() * 0.6, g: -6, s: 2 }); if (Math.random() < 0.3) playAt('soft', m.x, m.y, 0.18, 0.6); return; } // rock growing back
    if (m.k === 'puff') { for (let k = 0; k < 50; k++) { const a = Math.random() * 6.283, v = 40 + Math.random() * 190; part(m.x, m.y - 8, Math.cos(a) * v, Math.sin(a) * v - 30, k % 4 ? [0.6, 0.8, 0.32] : [0.9, 1, 0.55], { t: 0.8 + Math.random() * 1.2, g: 20, s: k % 3 ? 2 : 3, gl: k % 4 === 0 }); } playAt('pop', m.x, m.y, 1, 0.45); playAt('slime', m.x, m.y, 0.7, 0.7); return; }
    if (m.k === 'burn') { for (let k = 0; k < 70; k++) { const a = Math.random() * 6.283, d = Math.sqrt(Math.random()) * (m.r || 50); part(m.x + Math.cos(a) * d, m.y + Math.sin(a) * d * 0.8, (Math.random() - 0.5) * 40, -30 - Math.random() * 80, k % 3 ? [1, 0.6, 0.2] : [1, 0.9, 0.5], { t: 0.3 + Math.random() * 0.5, g: -80, s: k % 4 ? 2 : 3, gl: true }); } playAt('boom', m.x, m.y, 0.45, 1.9); return; }
    if (m.k === 'bite') {
      const mine = m.by === net.myId, T = MAT[m.m] || MAT[M.ROCK];
      if (m.b) { if (!mine) playAt('metal', m.x, m.y, 0.6); return; }
      if (!mine && !m.q) playAt(HIT_SND[T.snd] || 'mine', m.x, m.y, m.n ? 0.8 : 0.6, m.n ? 0.85 : 1); // (q: the burner's cave-in. The burning is heard where the beam is drawn)
      if (m.n) debris(m.x, m.y, m.m, Math.min(16, 3 + (m.n >> 1)));
      // the living layer bleeds where it is cut, and it stays on the walls; the Bloom's growth lets go a breath of spores
      if (m.n && m.m === M.FLESH) { const b = G.gore ? [[0.62, 0.02, 0.05], [0.82, 0.06, 0.08], [0.42, 0.01, 0.03]] : [[0.55, 0.36, 0.38]]; for (let k = 0, n = Math.min(G.gore ? 26 : 6, 5 + m.n); k < n; k++) part(m.x, m.y, (Math.random() - 0.5) * 210, -Math.random() * 200, b[k % b.length], { s: Math.random() < 0.3 ? 2 : 1, stick: true, t: 14 + Math.random() * 10 }); if (!mine) playAt('slime', m.x, m.y, 0.4, 1.2); }
      if (m.n && m.m === M.FUNGUS) for (let k = 0; k < Math.min(10, 2 + m.n); k++) part(m.x + (Math.random() - 0.5) * 10, m.y + (Math.random() - 0.5) * 10, (Math.random() - 0.5) * 40, -10 - Math.random() * 40, [0.6, 1, 0.75], { t: 1 + Math.random() * 1.4, g: -12, gl: true });
      // a cave-in: the rumble, the dust, and a shake if it's close
      if (m.f > 12) { const B = G.me, d = B ? Math.hypot(m.x - B.x, m.y - B.y) : 999; playAt('boom', m.x, m.y, Math.min(1, m.f / 150), 1.3); if (d < 260) { G.shake = Math.max(G.shake, Math.min(1.4, m.f / 120) * (1 - d / 260)); input.rumble(0.7, 0.9, 260); } for (let k = 0; k < Math.min(40, m.f / 4); k++) part(m.x + (Math.random() - 0.5) * 60, m.y + (Math.random() - 0.5) * 50, (Math.random() - 0.5) * 60, -Math.random() * 40, [0.45, 0.4, 0.42], { t: 0.8 + Math.random() * 0.8, g: 40 }); }
      return;
    }
    if (m.k === 'boom') {
      const B = G.me, d = B ? Math.hypot(m.x - B.x, m.y - B.y) : 999, g = Math.max(0, 1 - d / 900);
      if (g > 0) play('boom', g, 0.85); if (d < 420) { G.shake = Math.max(G.shake, 1.7 * (1 - d / 420)); input.rumble(1, 1, 320); }
      for (let k = 0; k < 40; k++) { const a = Math.random() * 6.283, sp = 60 + Math.random() * 260; part(m.x, m.y, Math.cos(a) * sp, Math.sin(a) * sp, [1, 0.55 + Math.random() * 0.4, 0.15], { gl: true, t: 0.2 + Math.random() * 0.35, g: 0, s: Math.random() < 0.5 ? 3 : 2 }); }
      for (let k = 0; k < 34; k++) { const a = Math.random() * 6.283, sp = Math.random() * 70; part(m.x + Math.cos(a) * m.r * 0.6, m.y + Math.sin(a) * m.r * 0.6, Math.cos(a) * sp, Math.sin(a) * sp - 20, [0.32, 0.3, 0.32], { t: 0.9 + Math.random() * 1.2, g: -30, s: Math.random() < 0.5 ? 3 : 2 }); }
      debris(m.x, m.y, M.ROCK, 26, m.r * 0.7); G.flash.push({ x: m.x, y: m.y, t: 0.3 });
      if (m.f > 12) for (let k = 0; k < Math.min(40, m.f / 4); k++) part(m.x + (Math.random() - 0.5) * 90, m.y + (Math.random() - 0.5) * 70, (Math.random() - 0.5) * 60, -Math.random() * 40, [0.45, 0.4, 0.42], { t: 0.8 + Math.random() * 0.8, g: 40 });
      return;
    }
    if (m.k === 'lance') { const dx = Math.cos(m.a), dy = Math.sin(m.a); for (let d = 12; d < m.l; d += 3) part(m.x + dx * d, m.y + dy * d, (Math.random() - 0.5) * 24, (Math.random() - 0.5) * 24, [0.85, 0.93, 1], { gl: true, t: 0.1 + Math.random() * 0.12, g: 0 }); if (m.by !== net.myId) playAt('metalH', m.x, m.y, 0.6, 1.6); return; }
    if (m.k === 'melt') { steam(m.x, m.y, 5); playAt('field', m.x, m.y, 0.25, 2.1); return; }
    if (m.k === 'crumb') { debris(m.x, m.y, M.ORE, 5, 3); playAt('soft', m.x, m.y, 0.25, 1.8); return; } // a mastered launcher's free chunk, spent
    if (m.k === 'foam') { for (let k = 0; k < 5; k++) part(m.x, m.y, (Math.random() - 0.5) * 90, -Math.random() * 70, [0.86, 0.93, 0.66], { t: 0.35, g: 300 }); playAt('slime', m.x, m.y, 0.3, 1.8); return; }
    if (m.k === 'shot') { if (m.by !== net.myId) playAt('pop', m.x, m.y, 0.7, 0.55); sparks(m.x, m.y, 4); return; }
    if (m.k === 'built') { playAt('metal', m.x, m.y, 0.9, 1.1); playAt('pop', m.x, m.y, 0.6, 0.8); sparks(m.x + 6, m.y + 4, 10, [1, 0.9, 0.6]); return; }
    if (m.k === 'hook') { playAt('metal', m.x, m.y, 0.6, 1.4); sparks(m.x, m.y, 5, [0.9, 0.95, 1]); return; }
    if (m.k === 'pick') { sparkle(m.x, m.y, m.e); if (m.by === net.myId) play('pop', 0.7, m.e === 'shard' ? 1.5 : m.e === 'ice' ? 1.3 : 1.1); else playAt('pop', m.x, m.y, 0.5); return; }
    if (m.k === 'splat') {
      const goo = m.c === 'eater' ? [[0.62, 0.8, 0.2], [0.45, 0.62, 0.12], [0.5, 0.25, 0.4]] : m.c === 'walker' ? [[0.2, 0.16, 0.12], [0.35, 0.3, 0.2], [1, 0.6, 0.2]] : m.c === 'crawler' ? [[0.85, 0.45, 0.6], [0.6, 0.25, 0.42], [0.65, 0.95, 1]] : m.c === 'anti' ? [[0.95, 0.86, 0.88], [0.8, 0.55, 0.62], [1, 0.95, 0.75]] : m.c === 'knot' ? [[0.85, 0.15, 0.25], [0.55, 0.08, 0.15], [1, 0.6, 0.4]] : [[0.75, 0.92, 1], [0.5, 0.75, 0.9]];
      for (let k = 0; k < (m.c === 'mite' ? (G.gore ? 16 : 6) : (G.gore ? 60 : 20)); k++) part(m.x, m.y, (Math.random() - 0.5) * 300, -Math.random() * 260, goo[k % goo.length], { s: Math.random() < 0.3 ? 2 : 1, stick: true, t: 14 + Math.random() * 8, gl: m.c !== 'eater' && k % 3 === 0 });
      playAt('slime', m.x, m.y, m.c === 'mite' ? 0.5 : 1, m.c === 'mite' ? 1.6 : 0.9); return;
    }
    if (m.k === 'clink') { sparks(m.x, m.y - 4, m.j ? 10 : 6, [0.8, 0.97, 1]); playAt('glass', m.x, m.y, m.j ? 0.8 : 0.6, m.j ? 0.9 : 1.5); if (m.j) playAt('metalH', m.x, m.y, 0.3, 1.8); return; }
    if (m.k === 'shatter') { for (let k = 0; k < 26; k++) part(m.x, m.y - 4, (Math.random() - 0.5) * 320, -Math.random() * 280, k % 3 ? [0.65, 0.95, 1] : [1, 1, 1], { s: Math.random() < 0.4 ? 2 : 1, gl: true, stick: k % 2 === 0, t: 1.2 + Math.random() * 5 }); playAt('glass', m.x, m.y, 1, 0.7); playAt('glass', m.x, m.y, 0.8, 1.1); G.shake = Math.max(G.shake, 0.25); return; }
    if (m.k === 'wake') { if (!TEST) for (const E of G.ents.values()) if (E.k === 'crawler' && Math.hypot(E.x - m.x, E.y - m.y) < 300) playAt('glass', E.x, E.y, 0.5, 2.6); return; }
    if (m.k === 'splash') { playAt('slime', m.x, m.y, 0.6, 1.4); for (let k = 0; k < 14; k++) part(m.x, m.y, (Math.random() - 0.5) * 160, -60 - Math.random() * 180, [0.35, 0.6, 0.85], { t: 0.7 }); return; }
    if (m.k === 'leap') { playAt('glass', m.x, m.y, 0.7, 1.9); playAt('soft', m.x, m.y, 0.4, 1.6); return; }
    if (m.k === 'hitc') { for (let k = 0; k < 8; k++) part(m.x, m.y, (Math.random() - 0.5) * 200, -Math.random() * 160, [0.62, 0.8, 0.2], { stick: true, t: 8 }); playAt('slime', m.x, m.y, 0.6, 1.3); playAt('punch', m.x, m.y, 0.5, 1.1); return; }
    if (m.k === 'chew') { const R = G.rig; playAt('metalH', m.x, m.y, 1, m.q ? 0.55 : 0.8); sparks(m.x - m.s * 6, m.y, m.q ? 30 : 16); if (m.q) playAt('boom', m.x, m.y, 0.5, 1.4); if (RIG.insideRig(R, G.me.x, G.me.y - 13)) { G.shake = Math.max(G.shake, 0.5); input.rumble(0.6, 0.6, 200); } return; }
    if (m.k === 'ground') { sparks(m.x, m.y, 8); debris(m.x, m.y, M.ROCK, 6); playAt('mine', m.x, m.y, 0.6, 0.7); return; }
    if (m.k === 'hwarn') { G.hwarn = { t: G.t + (m.s ? FIN.warn : 0.5), x: m.x, y: m.y, s: m.s }; if (m.s) playAt('slime', m.x, m.y, 0.8, 0.5); return; } // (the heart swells before a heave; or the walls open for a wave)
    if (m.k === 'heave') { ring(m.x, m.y, FIN.heaveR, [1, 0.25, 0.3], 60); playAt('boom', m.x, m.y, 0.7, 0.5); sfx('thud', 1, 0.45); G.shake = Math.max(G.shake, 1.1); input.rumble(1, 0.8, 300); return; }
    if (m.k === 'heart') { playAt('bell', m.x, m.y, m.soft ? 0.4 : 1, 0.55); playAt('slime', m.x, m.y, m.soft ? 0.4 : 0.9); for (let k = 0; k < (m.soft ? 6 : 30); k++) part(m.x, m.y, (Math.random() - 0.5) * 300, -Math.random() * 260, [0.9, 0.1, 0.18], { gl: Math.random() < 0.3, stick: true, t: 8 }); return; }
    if (queenFx[m.k]) { const B = G.me, d = B ? Math.hypot(m.x - B.x, m.y - B.y) : 9999; queenFx[m.k](m, Math.max(0, 1 - d / 900)); return; } // (she is loud: heard from two screens away)
    if (m.k === 'use') {
      const mine = m.by === net.myId, R = G.rig;
      if (!m.ok) { if (mine) sfx('buzz', 0.4); return; }
      const at = m.s.startsWith('breach') ? { x: m.x, y: m.y } : RIG.stationPx(R, m.s), x = at.x, y = at.y - 16;
      switch (m.s) {
        case 'throttle': playAt('metal', x, y, 0.7, 0.8); break;
        case 'chute': playAt('pop', x, y, 0.9, 0.8); playAt('metal', x, y, 0.4, 1.4); sparkle(x, y, 'ore'); break;
        case 'breaker': playAt('field', x, y, 0.8, 1.2); sparks(x, y - 10, 10, [0.6, 0.9, 1]); break;
        case 'reactor': playAt('soft', x, y, 0.8, 0.7); sparks(x, y - 12, 12, [1, 0.6, 0.2]); break;
        case 'valve': playAt('field', x, y, 0.9, 1.7); steam(x - 50, y - 20, 30); break;
        case 'motor': playAt('metalH', x, y, 1, 1); sparks(x, y - 6, 12); if (!R.jam) playAt('bell', x, y, 0.5, 1.3); if (Math.hypot(x - G.me.x, y - G.me.y) < 120) G.shake = Math.max(G.shake, 0.4); break;
        default: playAt('metal', x, y, 0.9, 1.2); sparks(x, y, 14);
      }
      return;
    }
    if (m.k === 'rig') {
      const R = G.rig, p = RIG.rigPx(R), inside = RIG.insideRig(R, G.me.x, G.me.y - 13), cx = p.x + p.w / 2;
      if (m.e === 'jam') { playAt('metalH', cx, p.y + p.h, 1, 0.5); if (inside) G.shake = Math.max(G.shake, 0.7); }
      else if (m.e === 'trip') { playAt('field', cx, p.y + F3, 0.9, 0.5); sfx('click', inside ? 0.6 : 0); }
      else if (m.e === 'dark') playAt('field', cx, p.y + F3, 1, 0.35);
      else if (m.e === 'scram') { playAt('boom', cx, p.y + F3, 0.8, 1.6); steam(p.x + 132, p.y + F3 - 30, 40); if (inside) G.shake = Math.max(G.shake, 1); }
      else if (m.e === 'done') { play('boom', 0.9, 0.8); G.shake = Math.max(G.shake, 1.4); }
      else if (m.e === 'count') { sfx('click', 0.5); if (m.n <= 5) { playAt('metalH', cx, p.y + p.h, 0.5, 0.7 + (5 - m.n) * 0.08); if (inside) G.shake = Math.max(G.shake, 0.25); } }
      else if (m.e === 'drop') { play('boom', 1, 0.5); G.shake = 2; }
      else if (m.e === 'dead') { play('boom', 1, 0.6); G.shake = 2; for (let k = 0; k < 80; k++) part(p.x + Math.random() * p.w, p.y + Math.random() * p.h, (Math.random() - 0.5) * 300, -Math.random() * 300, [1, 0.6 + Math.random() * 0.3, 0.2], { gl: true, t: 1 + Math.random() }); }
    }
  }
  function gore(m) {
    const P = G.players.get(m.id), col = P ? [(P.color >> 16 & 255) / 255, (P.color >> 8 & 255) / 255, (P.color & 255) / 255] : [1, 0.5, 0.2];
    const blood = G.gore ? [[0.55, 0.02, 0.04], [0.78, 0.05, 0.07], [0.4, 0.01, 0.03]] : [[0.5, 0.48, 0.45], [0.6, 0.58, 0.55]];
    for (let k = 0; k < (G.gore ? (m.why === 'drill' ? 110 : 70) : 25); k++) part(m.x, m.y - 14, (Math.random() - 0.5) * 320, -Math.random() * 300, blood[k % blood.length], { s: Math.random() < 0.3 ? 2 : 1, stick: true, t: 20 + Math.random() * 10 });
    for (let k = 0; k < 9; k++) part(m.x, m.y - 14, (Math.random() - 0.5) * 260, -100 - Math.random() * 200, k < 2 ? [0.55, 0.85, 1] : col, { s: k < 2 ? 2 : 3, stick: true, t: 25, gl: k < 2 });
    playAt('slime', m.x, m.y, 1); playAt('punch', m.x, m.y, 0.8, 0.7);
  }

  // ---------- my suit: hurt, die, come back on the bridge ----------
  function hurt(a, why) {
    if (G.dead || G.over) return false;
    if (BLOWS.has(why) && G.t < G.dodgeT) { dodged(); return false; } // mid-roll: it misses
    G.suit -= a * (why === 'left' ? 1 : (mealOf(G.run.buff).armor || 1) * G.my.armor * (why === 'blast' ? G.my.blast : 1)); G.shake = Math.max(G.shake, 0.6); input.rumble(0.8, 0.5, 200); play('punch', 0.6, 0.9);
    if (G.suit <= 0 && !G.spared && why !== 'left' && why !== 'drill' && docNear()) { G.spared = true; G.suit = 0.2; sfx('ding', 0.5); net.send({ t: 'spared' }); } // (the medic's "Not today": once a layer)
    if (G.suit <= 0 && G.my.spare && !G.windUsed && why !== 'left' && why !== 'drill') { G.windUsed = true; G.suit = SPARE_SUIT; sfx('ding', 0.6); G.shake = 1; feed('<b>Second Wind</b>: that should have killed you'); net.send({ t: 'wind' }); } /* (the relic: once a layer) */
    if (G.suit <= 0) { die(why); return true; }
    if (a >= 0.08 && G.t - (G.hurtBarkT ?? -99) > 6) { G.hurtBarkT = G.t; net.send({ t: 'bark', k: 'hurt' }); }
    maybeWound(a, why); return true;
  }
  function dodged() { G.dodges = (G.dodges || 0) + 1; const el = div('kr-pop', popEl); el.textContent = 'DODGED'; G.pops.push({ el, x: G.me.x, y: G.me.y - 30, t: 1.2 }); play('field', 0.3, 2.2); }
  // a blow that lands may crack the visor or nick the air line (in tests, only when a test asks: KR.woundOn)
  function maybeWound(a, why) {
    if (!BLOWS.has(why) || a < 0.1 || G.dead || (TEST && !G.woundOn)) return;
    if (Math.random() < Math.min(0.6, a * WOUND_P)) wound(G.wound.crack >= 2 || (!G.wound.leak && Math.random() < 0.45) ? 'leak' : 'crack');
  }
  function wound(k) {
    const W = G.wound;
    if (k === 'leak') { if (W.leak) return; W.leak = 1; feed(`<b>Air line nicked.</b> Off the hose your air goes ${LEAK}x as fast. Patch it aboard the Rig, or get Doc to.`); play('field', 0.4, 2.6); }
    else { if (W.crack >= 2) return; W.crack++; feed(`<b>Visor ${W.crack > 1 ? 'cracked again' : 'cracked'}.</b> Your lamp reaches less. Patch it aboard the Rig, or get Doc to.`); play('metal', 0.5, 2); }
    G.shake = Math.max(G.shake, 0.5); paintWounds();
  }
  function mended(by) { if (!G.wound.crack && !G.wound.leak) return; G.wound = { crack: 0, leak: 0 }; G.patchT = 0; paintWounds(); sfx('ding', 0.4); feed(by ? `<b>${esc(by)}</b> patched your visor and air line` : 'Visor and air line patched aboard the Rig'); }
  const crackEl = div('kr-crack'); crackEl.hidden = true;
  crackEl.innerHTML = (() => { // two crazed spots in the glass, the same every time
    let q = 7; const r = () => (q = (q * 16807) % 2147483647) / 2147483647;
    const star = (x, y, n, len) => { let d = ''; for (let k = 0; k < n; k++) { let a = k / n * 6.283 + r() * 0.6, px = x, py = y; d += `M${x} ${y}`; const L = len * (0.5 + r() * 0.8); for (let j = 0; j < 5; j++) { a += (r() - 0.5) * 0.8; px += Math.cos(a) * L / 5; py += Math.sin(a) * L / 5; d += `L${px.toFixed(1)} ${py.toFixed(1)}`; } } for (let k = 0; k < 9; k++) { const a = k / 9 * 6.283, b = a + 0.5 + r() * 0.3, R = 3 + r() * 2; d += `M${(x + Math.cos(a) * R).toFixed(1)} ${(y + Math.sin(a) * R).toFixed(1)}L${(x + Math.cos(b) * R).toFixed(1)} ${(y + Math.sin(b) * R).toFixed(1)}`; } return d; };
    const g = (cls, x, y) => { const d = star(x, y, 9, 34); return `<g class="${cls}"><circle cx="${x}" cy="${y}" r="9" fill="rgba(220,240,255,.07)"/><path d="${d}" stroke="rgba(0,0,0,.55)" stroke-width=".9" fill="none"/><path d="${d}" stroke="rgba(225,240,255,.75)" stroke-width=".35" fill="none"/></g>`; };
    return `<svg viewBox="0 0 160 90" preserveAspectRatio="xMidYMid slice">${g('c1', 38, 26)}${g('c2', 118, 62)}</svg>`;
  })();
  function paintWounds() {
    const W = G.wound; crackEl.hidden = !W.crack; crackEl.classList.toggle('two', W.crack > 1);
    hud.bar('suit', { label: 'Suit', color: '#9dff5a' }).el.querySelector('span').textContent = W.crack ? 'Suit: visor cracked' : 'Suit';
    hud.bar('air', { label: 'Air', color: '#8fdcff' }).el.querySelector('span').textContent = W.leak ? 'Air: leaking' : 'Air';
  }
  G.addWound = k => wound(k); G.mended = () => mended(''); // (test hooks)
  // is whoever plays the medic within reach, alive, and do they know "Not today"?
  const docNear = () => { const id = holderOf('doc'), P = id && id !== net.myId && G.players.get(id); return !!(P && modOf(id).save && P.s && !P.s.d && Math.hypot(P.s.x - G.me.x, P.s.y - G.me.y) < 220); };
  function die(why) {
    G.dead = 3.5 * G.my.back * G.tm.backAll; G.diedAt = G.t; G.suit = 0; G.hook = null; G.fell = { x: G.me.x, y: G.me.y, why }; openLocker(false); openCast(false); if (G.bmode >= 0) { G.bmode = -1; paintBuild(); } const B = G.me; net.send({ t: 'died', x: r1(B.x), y: r1(B.y), why });
    if (G.line) { G.line = null; sendLine(); }
    G.ghostIdle = 0; G.ghostT = 0; deadEl.className = 'kr-dead'; deadEl.innerHTML = `${DEATHS[why] || 'DEAD'}<small>You are a ghost. Fly back aboard the Rig to come back, or let go and it pulls you home</small>`; deadEl.hidden = false;
  }
  // a ghost flies through anything, sees what is alive and what is hidden, and can still work the Rig's buttons. Aboard, it comes back
  // in G.dead seconds; outside, the medic can raise it. At the heart, a crew that is all ghosts stays that way and finishes the kick
  const ghostsEnd = () => !!(G.finC && G.finC.g);
  function ghostStep(dt, aboard) {
    const B = G.me, sat = camp.open || !!G.castOpen || !!G.bookOpen || !!G.skOpen, end = ghostsEnd(); if (sat) G.menuT = G.t + 0.3;
    const mx = sat ? 0 : input.move.x, my = sat ? 0 : input.move.y, steer = Math.hypot(mx, my) > 0.2;
    G.ghostIdle = steer ? 0 : (G.ghostIdle || 0) + dt;
    let vx = 0, vy = 0;
    if (steer) { vx = mx * GHOST_V; vy = -my * GHOST_V; } /* (the stick is up-positive) */
    else if (G.ghostIdle > GHOST_IDLE && !end) { const s = bridgeSpot(3), dx = s.x - B.x, dy = s.y - B.y, d = Math.hypot(dx, dy); if (d > 2) { const v = Math.min(GHOST_HOME, d * 3); vx = dx / d * v; vy = dy / d * v; } } // (the Rig calls its own home)
    B.x = Math.max(8, Math.min(WPX - 8, B.x + vx * dt)); B.y = Math.max(30, Math.min(HPX - 8, B.y + vy * dt)); B.vx = vx; B.vy = vy; if (Math.abs(vx) > 5) B.face = vx > 0 ? 1 : -1;
    const F = G.fell, rise = G.my.rise && !G.rose && F && !['drown', 'sand', 'left', 'drill'].includes(F.why) && !isBlocked(G.w, F.x, F.y) && F.y < HPX; // (the medic's "Unfinished business" needs no Rig)
    const back = !end && (aboard || rise);
    if (back) { G.dead -= dt; if (G.dead <= 0) { respawn(); return; } }
    if ((G.ghostT = (G.ghostT || 0) + dt) > 0.25) { G.ghostT = 0; const t = G.t - (G.diedAt || 0); if (t > 3 && !deadEl.classList.contains('ghost')) deadEl.classList.add('ghost'); if (t > 3) deadEl.innerHTML = end ? `GHOST<small>The whole crew is dead. Kick the heart anyway: ${input.glyph('kick')}</small>` : back ? `GHOST<small>Coming back in ${Math.ceil(G.dead)}</small>` : `GHOST<small>Fly back aboard the Rig (or let go: it pulls you home)</small>`; }
    // the Rig's buttons still work for a ghost (not the locker, the chute or anything that wants hands)
    const T = G.near = G.over ? null : ghostThing();
    if (T && input.pressed('use') && G.t > G.menuT) { if (T.id === 'screen') { hub.toggle(); sfx('click', 0.4); } else net.send({ t: 'use', s: T.id }); }
    if (input.pressed('hub') && !sat) { hub.toggle(); sfx('click', 0.4); }
    if (G.callC && !sat) { if (input.pressed('aye')) castCall(0); else if (input.pressed('nay')) castCall(1); } // (a ghost has a hand in a vote too: the keys the vote shows did nothing for the dead)
    G.kickT = Math.max(0, G.kickT - dt);
    if (end && input.pressed('kick') && G.kickT <= 0 && !G.over) { G.kickT = 0.32; net.send({ t: 'kick', x: r1(B.x), y: r1(B.y - 10), f: B.face, ax: 0 }); play('punch', 0.4, 1.6); }
  }
  const GHOST_NO = new Set(['locker', 'chute']);
  const ghostThing = () => { const T = nearThing(); return T && RIG.STATIONS[T.id] && !GHOST_NO.has(T.id) ? T : null; };
  // where a ghost is, by the host's lights (the living: posOf)
  const ghostAt = id => { if (id === net.myId) return G.dead ? G.me : null; const P = G.players.get(id); return P && P.last && P.last.d ? P.last : null; };
  // the medic has raised me where I am (or, in rock, on the bridge)
  function raised(by) {
    if (!G.dead || ghostsEnd()) return; const B = G.me, here = !isBlocked(G.w, B.x, B.y) && B.y < HPX;
    G.fell = null; respawn(here ? { x: B.x, y: B.y } : null); G.suit = RAISE_SUIT; feed(`${esc(by)} raised you`); sfx('ding', 0.5, 1.3);
  }
  const bridgeSpot = seat => { const p = RIG.rigPx(G.rig); return { x: p.x + 66 + (seat % 7) * 12, y: p.y + F1 }; };
  function respawn(at = null) {
    let s = at || bridgeSpot(Math.floor(Math.random() * 7)); const F = G.fell; G.fell = null;
    // the medic's "Unfinished business": once a layer, back where it happened (not into water, rubble or the drill)
    if (G.my.rise && !G.rose && F && !['drown', 'sand', 'left', 'drill'].includes(F.why) && !isBlocked(G.w, F.x, F.y) && F.y < HPX) { G.rose = true; s = F; feed('Unfinished business: back where you fell'); }
    G.me = createBody(s.x, s.y); G.suit = 1; G.tank = 1; G.dead = 0; G.line = null; G.hook = null; G.wound = { crack: 0, leak: 0 }; paintWounds(); deadEl.hidden = true; deadEl.className = 'kr-dead'; play('field', 0.6); net.send({ t: 'bark', k: 'back' }); }

  // ---------- my air line: a hose from the Rig's door, wrapped around the rock on the way ----------
  const sendLine = () => { const L = G.line; net.send({ t: 'line', d: L ? L.d : -1, p: L ? L.p.map(Math.round) : [] }); };
  const los = (ax, ay, bx, by) => { const d = Math.hypot(bx - ax, by - ay), n = Math.ceil(d / 3); for (let k = 1; k < n; k++) if (bodyPx(G.w, ax + (bx - ax) * k / n, ay + (by - ay) * k / n)) return false; return true; };
  // how much hose is out, and the last place it bends before it reaches me
  function lineOut(L, mx, my) { const a = doorPx(L.d); let x = a.x, y = a.y, len = 0; for (let k = 0; k < L.p.length; k += 2) { len += Math.hypot(L.p[k] - x, L.p[k + 1] - y); x = L.p[k]; y = L.p[k + 1]; } return { x, y, fixed: len, len: len + Math.hypot(mx - x, my - y) }; }
  // before I move: a hose at full stretch pulls back
  function linePull(dt) {
    const L = G.line, B = G.me; G.taut = 0; if (!L) return;
    const mx = B.x, my = B.y - 14, o = lineOut(L, mx, my), over = o.len - HOSE - G.my.hose; if (over <= 0) return;
    const d = Math.max(1, Math.hypot(o.x - mx, o.y - my)), ux = (o.x - mx) / d, uy = (o.y - my) / d, out = -(B.vx * ux + B.vy * uy);
    const pull = Math.min(60, over) * 190 + Math.max(0, out) * 7; B.vx += ux * pull * dt; B.vy += uy * pull * dt; G.taut = over;
  }
  // after I move: clip on at a door, stow it aboard, wrap and unwrap it around corners, lose it if it's dragged too far
  function lineStep(dt) {
    const B = G.me, R = G.rig, mx = B.x, my = B.y - 14;
    if (RIG.insideRig(R, B.x, B.y - 13)) { if (G.line) { G.line = null; sendLine(); } G.lastChest = null; return; }
    if (!G.line) {
      for (let k = 0; k < RIG.DOORS.length; k++) { const a = doorPx(k); if (Math.hypot(a.x - mx, a.y - my) < 30) { G.line = { d: k, p: [] }; G.snagT = 0; sendLine(); sfx('click', 0.4); break; } }
      G.lastChest = [mx, my]; return;
    }
    const L = G.line, n = L.p.length, a = doorPx(L.d), lx = n ? L.p[n - 2] : a.x, ly = n ? L.p[n - 1] : a.y;
    let changed = false;
    if (n) { const qx = n > 2 ? L.p[n - 4] : a.x, qy = n > 2 ? L.p[n - 3] : a.y; if (los(qx, qy, mx, my)) { L.p.length = n - 2; changed = true; } }
    if (!changed && !los(lx, ly, mx, my) && G.lastChest) { const [px, py] = G.lastChest; if (Math.hypot(px - lx, py - ly) > 5) { L.p.push(px, py); changed = true; } }
    G.lastChest = [mx, my];
    // dragged well past its length (the Rig went on without me), or wrapped around too much rock: it pops off
    G.snagT = G.taut > 46 ? (G.snagT || 0) + dt : 0;
    if (G.snagT > 0.8 || L.p.length > 48) return unclip();
    if (changed) sendLine();
  }
  function unclip() { if (!G.line) return; G.line = null; G.snagT = 0; sendLine(); play('pop', 0.6, 0.6); feed('<span class="poop">Air line off.</span> Your suit has about ' + Math.round(G.tank * tankS()) + ' s of air'); if (!G.lineSaid) { G.lineSaid = true; net.send({ t: 'say', k: 'line' }); } }

  // ---------- start: everyone builds the same world from the seed ----------
  G.start = ({ seed, msg }) => {
    showResults.close && showResults.close(); G.epiEnd && G.epiEnd(); wallEl.hidden = true; document.querySelectorAll('.kr-say').forEach(e => e.remove()); camp.close();
    let m = msg || {};
    // (solo) a saved descent picked on the front page
    if (G.pending) { const S = G.pending; G.pending = null; seed = S.seed; m = { ...S, dp: S.deep }; /* (a save calls it `deep`, a start message `dp`: continuing alone put a Deeper descent back to Normal, in the save and on the wall too) */ G.carry = { seed: S.seed, layer: S.layer, rig: S.rig }; G.tally = JSON.parse(JSON.stringify(S.tally || {})); G.saved = S; }
    const layers = Math.max(1, Math.min(16, (m.layers | 0) || LAYERS)), layer = Math.max(0, Math.min(layers - 1, m.layer | 0));
    G.run = { seed: seed >>> 0, layer, layers, buff: typeof m.buff === 'string' && Object.hasOwn(MEALS, m.buff) ? m.buff : '', depth: Math.max(0, Math.round(+m.depth || 0)), mood: clampMood(m.mood), logs: cleanLogs(m.logs), mod: cleanMod(m.mod), diary: cleanDiary(m.diary), flags: cleanFlags(m.flags), sk: cleanSkills(m.sk), ms: cleanMastery(m.ms), combos: cleanCombos(m.combos), tut: cleanTut(m.tut), rl: cleanRelics(m.rl), deep: cleanDeep(m.dp ?? (net.host && !layer && !TEST ? deepPick() : 0)), traits: Array.isArray(m.tr) ? cleanTraits(m.tr) : TEST ? [] : [...traitsOf(seed >>> 0), ...nastyOf(seed >>> 0, cleanDeep(m.dp ?? (net.host && !layer ? deepPick() : 0)))], past: m.past !== undefined ? noCards(cleanEntry(m.past)) : net.host && !layer && !TEST ? pickPast(readWall()) : null }; // (traits come from the seed; only a test hands them over)
    if (!layer && m.mood == null && G.run.traits.includes('wrathful')) G.run.mood = DEEP.wrath; // (a Wrathful planet starts the descent angry)
    if (net.host && !layer && G.run.deep && m.dp == null) net.broadcast({ t: 'deep', dp: G.run.deep, tr: G.run.traits, mood: G.run.mood }, { self: false }); // (the kit's start carries only the seed: the crew hears how deep this one goes)
    G.planetSaid = false; G.plT = 0; G.quakeT = null; G.quakeWarned = false; G.quakes = 0; G.tutC = {}; G.shiftGone = 0; G.hubTold = false; G.reading = []; shiftEl._k = null;
    if (!layer) { G.tally = {}; G.carry = null; G.saved = null; } if (G.cardSeed !== G.run.seed || !layer) { G.cards = []; G.cardSeed = G.run.seed; } /* (the camp nights' postcards: this browser's, for the wall) */ G.campS = null; G.lever = null; G.quietT = 0; G.moodSent = G.run.mood; G.calmT = G.run.mod.calm; G.beatPh = 0; G.beat = 0; addToBook(G.run.logs);
    const w = G.w = createWorld(seed, { layer, last: layer === layers - 1, biome: biomeOf(G.run.seed, layer, layers), traits: G.run.traits, logN: logIds(G.run.seed, layer, layers, G.run.traits.includes('old')).length, past: layer === pastLayer(G.run) }), rs = w.rigStart; view.setBiome(w.biome); G.tints = tintsOf(w.biome); G.bio = biome(w.biome); G.rig = RIG.createRig(rs.cx, rs.cy, rs.stopCy, w.last); if (w.cath || w.gate) G.rig.plug = RIG.TUNE.plug; G.shat = null; G.flood = null; G.outNow = false;
    if (net.host && G.carry && G.carry.layer === layer && G.carry.seed === G.run.seed) RIG.applyCarry(G.rig, G.carry.rig); // what the Rig brought down with it
    RIG.stampRig(w, G.rig); view.rig.x = rs.cx * CELL; view.rig.y = rs.cy * CELL; G.spots = logSpots(); G.pastSpot = w.past ? { past: 1, id: -1, x: w.past.x, y: w.past.y } : null; G.pastHeard = false; G.echoes = makeEchoes();
    G.fin = null; G.finC = null; G.hwarn = null; G.ents.clear(); G.parts.length = 0; G.packs.clear(); G.burns = {}; G.msDirty = false; G.msT = 0; G.sayAt = null; G.entId = 1; G.over = false; G.wetSaid = false; G.pinned = false; G.half = false; G.called = false; G.call = null; G.callC = null; callEl.hidden = true; G.diedN = 0; G.momAsk = {}; G.momHold = 0; G.momWait = 0; if (G.momOpen) closeMoment(); if (G.skOpen) openSkills(false); G.spared = false; G.windUsed = false; G.sparedN = 0; G.rose = false; G.fell = null; G.rally = {}; G.rallyT = 0; G.ocT = 0; G.actT = 0; G.actAt = {}; G.sonar = null; G.lineSaid = false; G.ended = null; G.said = {}; G.dir = { t: 45 + Math.random() * 20 }; G.boss = null; G.bossT = 0; G.bossSt = null; bossEl.hidden = true;
    G.team = { hits: 0, found: false }; G.stats = {}; for (const P of G.players.values()) P.tag && P.tag.remove(); G.players.clear();
    if (net.host) { for (const b of w.boulders) spawnEnt('boulder', b.x, b.y); for (const l of w.loot) spawnEnt(l.k, l.x, l.y); if (w.vault) { const r = relicOf(G.run.seed, layer); if (!Object.values(G.run.rl).includes(r)) spawnEnt('relic', w.vault.x, w.vault.y - 5).rl = r; } for (const g of w.geodes) for (let k = 0; k < 3; k++) spawnEnt('shard', g.x + (k - 1) * 9, g.y); if (!TEST) { seedCrawlers(); if (w.biome === 'fungal') seedWalkers(); if (G.run.traits.includes('drowned') || w.biome === 'flooded') seedEels(); if (w.biome === 'hot') seedHounds(); seedMachines(); spawnQueen(); spawnBrood(); spawnFerry(); spawnWard(); } }
    view.syncCells(w); syncRoster(); if (net.host) castAll(); G.barkAt = {}; G.barkT = -9; for (const b of G.barks) b.el.remove(); G.barks.length = 0;
    const seat = Math.max(0, [...net.players.keys()].indexOf(net.myId)), s = bridgeSpot(seat);
    G.me = createBody(s.x, s.y); G.suit = 1; G.tank = 1; G.dead = 0; G.wound = { crack: 0, leak: 0 }; paintWounds(); G.dodgeT = 0; G.rollCd = 0; G.latched = 0; G.latchN = {}; G.lamp = true; G.aim = 0; G.pack = [0, 0, 0]; G.line = null; G.poopT = -9; G.held = 0; G.ammo = fullAmmo(); G.cap = fullAmmo(); refreshMods(); G.heat = 0; G.hot = false; G.batt = 1; G.hook = null; G.rope = null; G.toolT = 0; G.flash.length = 0; G.blind = 0; G.things = new Map(); G.thingId = 1; G.bmode = -1; G.ghost = null; G.thingsDirty = false;
    view.cam.x = G.me.x - view.vw / 2; view.cam.y = G.me.y - view.vh / 2;
    G.running = true; document.body.classList.add('nk-ingame'); input.wantLock = false; input.showTouch(true); hub.show(true); hub.toggle(false); deadEl.hidden = true; G.lockerOpen = true; openLocker(false); beltEl.hidden = false; paintBelt(); paintBuild();
    if (net.host) { const hello = !layer ? 'start' : G.wentBack ? 'back' : 'arrive'; G.wentBack = false; setTimeout(() => G.running && G.w === w && poop(hello, null, true), 1200); if (layer) setTimeout(() => G.running && G.w === w && !G.over && net.broadcast({ t: 'feed', poop: 1, text: biome(w.biome).say }), 9000); if (!layer) setTimeout(() => G.running && G.w === w && !G.over && poop('locker', null, true), 16000);
      // the crew has something to say about it: one of the miners as the layer starts, and about the look of a new kind of rock; then somebody on the radio
      const look = { fungal: 'bloom', crystal: 'glass', flooded: 'sump', hot: 'kiln', ruins: 'works', living: 'living' }[w.biome], any = () => { const ids = [...net.players.keys()]; return ids[Math.floor(Math.random() * ids.length)]; }, later = (ms, f) => setTimeout(() => G.running && G.w === w && !G.over && f(), ms);
      if (!TEST) { later(G.intro || (!layer && !m.late && w.site) ? 24000 : 4500, () => bark(any(), 'hi', true)); later(layer ? 20000 : 31000, () => radio('hi')); if (look) { later(12500, () => bark(any(), look, true)); later(16500, () => radio(look)); } } }
    G.briefWant = !layer && !TEST && !localStorage.getItem('kr-brief'); // (a browser that has never read POOP's briefing gets it once the opening is over)
    closeLog(); G.intro = !layer && w.site && !m.late && (!TEST || INTRO) ? { t: 0, skip: 0 } : null; if (G.intro) { view.cam.x = w.site.cx - view.vw / 2; view.cam.y = w.site.cy - view.vh / 2 - 20; } capEl.hidden = true;
    if (layer) feed(`<b>${esc(layerName(G.run.seed, layer, layers))}</b> · layer ${layer + 1} of ${layers}${G.run.buff ? ' · ' + esc(mealOf(G.run.buff).name) + ': ' + esc(mealOf(G.run.buff).does.toLowerCase()) : ''}`);
    const V = layer && !m.late ? voteById(G.run.mod.vote) : null; if (V && V.opts[G.run.mod.pick]) feed(`The crew voted · ${esc(V.title)}: <b>${esc(V.opts[G.run.mod.pick].name)}</b>`);
    startMusic();
  };

  // ---------- the descent: layer after layer, with a camp night between ----------
  const startMsg = () => ({ t: 'start', seed: G.run.seed, layer: G.run.layer, layers: G.run.layers, dp: G.run.deep, buff: G.run.buff, depth: G.run.depth, mood: +G.run.mood.toFixed(3), logs: G.run.logs, mod: G.run.mod, diary: G.run.diary, flags: G.run.flags, sk: G.run.sk, ms: G.run.ms, combos: G.run.combos, tut: G.run.tut, rl: G.run.rl, tr: G.run.traits, past: G.run.past });
  const depthNow = () => G.run.depth + Math.round((G.rig.cy - G.rig.cy0) * 0.5);
  const camp = createCamp({ net, input, pix: view.spritePix, rowOf, say, snap: (u, l) => { G.cards = [...(G.cards || []), { u, l: l | 0 }].slice(-3); }, quick: TEST, points: () => { const v = G.run && G.run.sk[G.cast[net.myId]]; return v ? v.p : 0; }, busy: () => !!G.skOpen, on: {
    skills: () => openSkills(true),
    vote: i => net.send({ t: 'vote', i }), cvote: i => net.send({ t: 'cvote', i }), ready: on => net.send({ t: 'ready', on: on ? 1 : 0 }), toast: i => net.send({ t: 'toast', i }),
    go: () => campGo(), keep: () => { if (G.saved) downloadSave(G.saved); },
  } });
  const campCrew = () => { const S = G.campS; S.crew = [...net.players.values()].map(p => ({ id: p.id, name: p.name, color: p.color, who: G.cast[p.id] || '' })); S.ready = S.ready.filter(id => net.players.has(id)); };
  const sendCamp = () => net.broadcast({ t: 'camp', c: G.campS });
  // host: the count ran out. Whoever is not aboard stays behind; the layer is counted up; the crew sits down to eat
  function startCamp() {
    if (G.over || G.campS) return;
    if (G.call) endCall(); // a vote still open is settled as it stands
    const R = G.rig, run = G.run, left = [];
    net.broadcast({ t: 'fx', k: 'rig', e: 'drop' });
    for (const p of net.players.values()) {
      const q = posOf(p.id); if (!q || RIG.insideRig(R, q.x, q.y - 8)) continue;
      left.push(p.name); const st = G.stats[p.id]; st && st.deaths++; if (p.id === net.myId) hurt(9, 'left'); else net.sendTo(p.id, { t: 'hurt', a: 9, why: 'left' });
    }
    G.over = true;
    const rows = [...net.players.values()].map(p => ({ name: p.name, s: G.stats[p.id] || newStats() }));
    for (const r of rows) { const T = G.tally[r.name] || (G.tally[r.name] = newStats()); for (const k in r.s) T[k] = (T[k] || 0) + r.s[k]; }
    G.stats = {}; for (const p of net.players.values()) G.stats[p.id] = newStats(); // counted: the next layer starts from nothing
    if (left.length) diary(`${G.lever ? nameOf(G.lever) : 'Somebody'} pulled the lever with ${left.join(' and ')} still outside`);
    const depth = depthNow(), name = layerName(run.seed, run.layer, run.layers), meals = Object.keys(MEALS).sort(() => Math.random() - 0.5).slice(0, 3);
    G.carry = { seed: run.seed, layer: run.layer + 1, rig: RIG.carryRig(R) };
    const V = voteFor(run.seed, run.layer);
    G.campS = { layer: run.layer, layers: run.layers, name, next: layerName(run.seed, run.layer + 1, run.layers), depth, meals, votes: {}, ready: [], said: [], saved: false, crew: [],
      vote: { id: V.id, title: V.title, text: V.text, opts: V.opts.map(o => ({ name: o.name, does: o.does })) }, cv: {}, fore: foreman(), pulse: moodWord(run.mood), planet: planetLine(run.seed, run.traits),
      lines: banter({ name, depth, rows, left, lever: G.lever ? nameOf(G.lever) : '', hull: R.hull, n: rows.length, mood: moodStep(run.mood), logs: run.logs.length, logN: LOG_N, vote: V, diary: run.diary.filter(e => e.l === run.layer).map(e => e.x) }) };
    campCrew(); keepSave(''); sendCamp();
  }
  // the descent as it stands at this camp night, kept in the host's browser (and as a file, if the host wants one)
  function keepSave(buff, mood = G.run.mood, mod = {}) { const S = G.campS, c = G.carry; G.saved = makeSave({ seed: c.seed, layer: c.layer, layers: G.run.layers, deep: G.run.deep, depth: S.depth, buff, rig: c.rig, tally: G.tally, hits: 0, mood: +mood.toFixed(3), logs: G.run.logs, mod, diary: G.run.diary, flags: G.run.flags, sk: givePoints(G.run.sk, CAMP_P), ms: G.run.ms, combos: G.run.combos, rl: G.run.rl, past: G.run.past }); S.saved = writeSave(G.saved); } // (the save is the descent as the next layer starts: the camp night's points are in it)

  function campMsg(from, m) {
    const S = G.campS; if (!S || !net.players.has(from)) return;
    if (m.t === 'vote') { const i = m.i | 0; if (i < 0 || i >= S.meals.length) return; S.votes[from] = i; }
    else if (m.t === 'cvote') { const i = m.i | 0; if (!S.vote || i < 0 || i >= S.vote.opts.length) return; S.cv[from] = i; }
    else if (m.t === 'ready') { const k = S.ready.indexOf(from); if (m.on && k < 0) S.ready.push(from); else if (!m.on && k >= 0) S.ready.splice(k, 1); }
    else if (m.t === 'toast') { const i = m.i | 0; if (i < 0 || i >= TOASTS.length || S.said.filter(q => q.id === from).length >= 2) return; S.said.push({ id: from, i }); }
    sendCamp();
  }
  // host: dinner is whatever got the most votes (the first on the list breaks a tie), and the Rig drops into the next layer
  function campGo() {
    const S = G.campS; if (!S || !net.host) return;
    const n = S.meals.map((_, i) => Object.entries(S.votes).filter(([id, v]) => v === i && net.players.has(id)).length), buff = S.meals[n.indexOf(Math.max(...n))];
    // the crew's vote: most hands wins, the foreman's breaks a tie (and with no hands up at all, the first choice stands)
    let mood = G.run.mood, mod = {}; const V = S.vote && voteById(S.vote.id);
    if (V) {
      const c = V.opts.map((_, i) => Object.entries(S.cv).filter(([id, v]) => v === i && net.players.has(id)).reduce((a, [id]) => a + 1 + modOf(id).vote, 0)), pick = tally(c, S.cv[foreman()], 0), o = V.opts[pick], rig = G.carry.rig;
      diary(c[0] + c[1] ? `Vote at the camp table, ${V.title.toLowerCase()}: ${o.name} (${c[pick]} to ${c[1 - pick]})` : `${V.title}: nobody put a hand up at the camp table, so it was "${o.name}"`);
      for (const [k, d] of Object.entries(o.rig || {})) rig[k] = k === 'ore' ? Math.max(0, Math.round((rig[k] || 0) + d)) : +Math.max(k === 'hull' ? 0.05 : 0, Math.min(1, (rig[k] || 0) + d)).toFixed(3);
      mood = clampMood(mood + (o.mood || 0)); mod = cleanMod({ calm: o.calm, meaner: o.meaner, vote: V.id, pick });
    }
    keepSave(buff, mood, mod); G.campS = null;
    net.broadcast({ t: 'start', seed: G.run.seed, layer: G.run.layer + 1, layers: G.run.layers, dp: G.run.deep, buff, depth: S.depth, mood: +mood.toFixed(3), logs: G.run.logs, mod, diary: G.run.diary, flags: G.run.flags, sk: givePoints(G.run.sk, CAMP_P), ms: G.run.ms, combos: G.run.combos, rl: G.run.rl, tr: G.run.traits, past: G.run.past });
  }
  // host: pick a saved descent up at its camp night. After losing the Rig it costs something: half the hopper, some fuel, some hull
  function resume(S, setback) {
    if (setback) { const rig = { ...S.rig }; rig.ore = Math.floor((rig.ore || 0) * 0.5); rig.fuel = Math.max(0.3, (rig.fuel || 0) * 0.8); rig.hull = Math.max(0.35, (rig.hull || 1) - 0.1); S = { ...S, rig }; writeSave(S); G.wentBack = true; }
    G.saved = S; G.carry = { seed: S.seed, layer: S.layer, rig: S.rig }; G.tally = JSON.parse(JSON.stringify(S.tally || {})); net.started = true;
    net.broadcast({ t: 'start', seed: S.seed, layer: S.layer, layers: S.layers, dp: S.deep || 0, buff: S.buff, depth: S.depth, mood: S.mood, logs: S.logs, mod: S.mod, diary: S.diary, flags: S.flags, sk: S.sk, ms: S.ms, combos: S.combos, rl: S.rl, past: S.past });
  }
  // the Wall of Crews (wall.js): every crew this browser went down with, newest first
  const wallEl = div('kr-wall'); wallEl.hidden = true; wallEl.addEventListener('nk-back', () => openWall(false));
  function openWall(on) {
    const was = !wallEl.hidden; wallEl.hidden = !on;
    if (!on) { const under = ['nk-room', 'nk-home'].map(id => document.getElementById(id)).find(e => e && !e.classList.contains('hide')); if (was && !G.running && under) input.menu(under); return; } // (a controller gets the page underneath back)
    const W = readWall();
    wallEl.innerHTML = `<div class="kr-wall-box"><b>THE WALL OF CREWS</b><small>Every crew that went down from this browser</small><div class="kr-wall-list">${W.length ? W.map(e => `<div class="kr-wall-row${e.won ? '' : ' lost'}"><div class="kr-wall-top"><span>${esc(e.end)}</span><em>${e.depth} m · layer ${e.layer + 1} of ${e.layers}${e.at ? ' · ' + esc(e.at) : ''}</em></div><div class="kr-wall-planet">${esc(e.planet)}</div><div class="kr-wall-crew">${e.crew.map(c => esc(c.who ? `${c.who} (${c.name})` : c.name)).join(', ')}</div>${e.best ? `<i>"${esc(e.best)}"</i>` : ''}${e.cards.length ? `<div class="kr-wall-cards">${e.cards.map(c => `<figure><img src="${c.u}" alt="The crew at camp"><figcaption>Camp night after layer ${c.l + 1}</figcaption></figure>`).join('')}</div>` : ''}</div>`).join('') : '<p>No crew has gone down yet. Kick some rocks.</p>'}</div><button class="kr-wall-close">Close</button></div>`;
    const x = wallEl.querySelector('.kr-wall-close'); x.onclick = () => openWall(false); x.setAttribute('data-default', '');
    if (!G.running) input.menu(wallEl); // (a controller's buttons went to the front page under the wall: nothing could close it, and A started a game beneath it)
  }
  G.readWall = readWall; G.openWall = openWall; G.setPast = e => { if (net.host) G.run.past = noCards(cleanEntry(e)); }; G.pastLayer = () => pastLayer(G.run); // (test hooks)
  // Deeper (deeper.js): how deep this browser's host means to go, as far as its Wall of Crews allows
  const deepPick = () => { if (TEST) return 0; const n = parseInt(localStorage.getItem('kr-deep') || '0', 10); return Math.max(0, Math.min(deepOpen(readWall()), Number.isFinite(n) ? n : 0)); };
  // the front page and the room: carry on with the descent this browser has saved, or load one from a file
  G.onLobby = () => {
    const start = document.getElementById('nk-start'), solo = document.getElementById('nk-solo'); if (!start || !solo) return;
    const mk = (tag, cls, text) => { const e = document.createElement(tag); e.className = cls; if (text) e.textContent = text; return e; };
    const cont = mk('button', 'kr-continue'), csolo = mk('button', 'kr-continue'), load = mk('button', 'kr-loadsave', 'Load a save file'), wallB = mk('button', 'kr-loadsave', 'The Wall of Crews'), file = mk('input', ''), row = mk('div', 'nk-row kr-saves');
    wallB.id = 'kr-wallbtn'; wallB.onclick = () => openWall(true);
    const deepB = mk('button', 'kr-loadsave'); deepB.id = 'kr-deepbtn'; const paintDeep = () => { const open = deepOpen(readWall()); deepB.hidden = !open; /* (it stands on the front page, where nobody is a host yet: it was never on the screen) */ deepB.textContent = `Descent: ${deepPick() ? DEEP_NAME[deepPick()] : 'Normal'}`; }; deepB.onclick = () => { const open = deepOpen(readWall()); localStorage.setItem('kr-deep', String((deepPick() + 1) % (open + 1))); paintDeep(); sfx('click', 0.4); }; // (Deeper: once a crew from here has reached an ending)
    file.type = 'file'; file.accept = '.json,application/json'; file.hidden = true; cont.id = 'kr-continue'; csolo.id = 'kr-continue-solo';
    start.parentNode.after(cont); row.append(csolo, load, wallB, deepB, file); solo.closest('.nk-row').after(row);
    const paint = () => { paintDeep(); const S = readSave(), what = S ? `<small>${esc(describe(S))}</small>` : ''; cont.hidden = !S || !net.host; csolo.hidden = !S; cont.innerHTML = 'Continue the descent' + what; csolo.innerHTML = 'Continue solo' + what; };
    cont.onclick = () => { const S = readSave(); if (S && net.host) resume(S); };
    csolo.onclick = () => { const S = readSave(); if (!S) return; G.pending = S; solo.click(); };
    load.onclick = () => file.click();
    file.onchange = async () => { const S = await loadFile(file.files[0]); file.value = ''; if (S) writeSave(S); load.textContent = S ? 'Save loaded' : 'That is not a Kick Rocks save'; paint(); setTimeout(() => { load.textContent = 'Load a save file'; }, 2500); };
    paint(); net.on('roster', paint); G.paintSaves = paint;
    { const room = document.getElementById('nk-room'); if (room && window.MutationObserver) new MutationObserver(paint).observe(room, { attributes: true, attributeFilter: ['class'] }); } // (a host alone in a new room: no roster comes until a friend joins, and Continue stayed hidden until then)
  };
  G.stop = () => { camp.close(); closeLog(); if (G.briefOpen) openBrief(false); shiftEl.hidden = true; capEl.hidden = true; G.intro = null; dropEl.hidden = true; G.paintSaves && G.paintSaves(); G.running = false; document.body.classList.remove('nk-ingame'); input.showTouch(false); hub.show(false); beltEl.hidden = true; buildEl.hidden = true; lockerEl.hidden = true; G.lockerOpen = false; castEl.hidden = true; G.castOpen = false; barkEl.innerHTML = ''; G.barks.length = 0; tags.innerHTML = ''; if (music) music.pause(); };

  // the end: the ending the crew chose, who they were, and THE END. Any button (or a while) goes on to the numbers
  function epilogue(e) {
    const E = ENDINGS[e] || ENDINGS.crack, crew = [...G.players.values()].map(P => G.cast[P.id] ? `${esc(whoOf(P.id).name)} <small>${esc(P.name)}</small>` : esc(P.name));
    const d = document.createElement('div'); d.className = 'kr-epi';
    d.innerHTML = `<div><p class="e">${esc(E.name)}</p><p class="l">${esc(E.line)}</p><p class="c">${crew.join(' · ')}</p><h2>THE END</h2><p class="m">KICK ROCKS · a Nunchuck Studios game<br>Music: Pascal Belisle (Warped Caves by Luis Zuno). Sounds and font: Kenney.</p></div>`;
    document.body.appendChild(d); requestAnimationFrame(() => d.classList.add('on')); G.epi = d;
    return new Promise(res => {
      const t0 = performance.now(), done = () => { if (!d.isConnected) return; d.remove(); G.epi = null; G.epiEnd = null; removeEventListener('keydown', key); res(); };
      const key = e => { if (e && e.repeat) return; if (performance.now() - t0 > 1500) done(); }; G.epiEnd = done; // (a key that was held down all along is not a press: its repeats closed the page a second and a half in)
      addEventListener('keydown', key); d.addEventListener('pointerdown', key); setTimeout(done, TEST ? 3000 : 14000);
      let held = true; const poll = () => { if (!d.isConnected) return; const now = input.down('use') || input.down('jump') || input.down('dig'); if (performance.now() - t0 > 1500 && now && !held) return done(); held = now; setTimeout(poll, 50); }; poll(); // (a controller's button: let go, then pressed again)
    });
  }
  G.epilogue = e => epilogue(e); // (test hook: the last page by itself)
  async function endDig(m) {
    if (G.ended === G.w.seed) return; G.ended = G.w.seed; G.over = true; hub.toggle(false); const w0 = G.w; // (w0: the host can start again while a friend still reads the ending. Their old results then came up over the new game, with Leave as the only button)
    // this crew goes up on the Wall of Crews, in every crewmate's own browser
    { const E0 = ENDINGS[m.e] || ENDINGS.crack; addToWall({ at: new Date().toISOString().slice(0, 10), planet: planetLine(G.run.seed, G.run.traits), crew: [...G.players.values()].map(P => ({ name: P.name, who: G.cast[P.id] ? whoOf(P.id).name : '' })), depth: depthNow(), layer: G.run.layer, layers: G.run.layers, end: m.lost ? 'The Rig was lost' : E0.name, won: !m.lost, deep: G.run.deep || 0, best: bestMoment(G.run.diary), cards: G.cards || [] }); }
    play('boom', 1); G.shake = 2;
    if (!m.lost) {
      // the last kicker says it
      const P = G.players.get(m.by), S = P && (P.id === net.myId ? G.me : P.s);
      const b = document.createElement('div'); b.className = 'kr-say'; b.textContent = 'Kick rocks, bubba.'; document.body.appendChild(b); G.sayAt = { el: b, id: m.by, x: S ? S.x : G.me.x, y: S ? S.y : G.me.y };
    }
    await new Promise(r => setTimeout(r, 2600)); if (G.w !== w0) return;
    input.unlockPointer();
    if (!m.lost && (!TEST || G.epiOn)) await epilogue(m.e); // (the story's last page, before the numbers)
    if (G.w !== w0) return;
    const R = G.rig, depth = depthNow();
    // the heart is cracked: that descent is over, and so is its save. A Rig lost below the first layer goes back to its last camp night
    if (net.host && !m.lost) { clearSave(); G.saved = null; }
    const sv = net.host && m.lost && G.run.layer > 0 ? (G.saved && G.saved.seed === G.run.seed && G.saved.layer === G.run.layer ? G.saved : readSave()) : null, back = sv && sv.seed === G.run.seed && sv.layer === G.run.layer ? sv : null;
    const E = ENDINGS[m.e] || ENDINGS.crack;
    const shown = showResults({ title: m.lost ? 'The Rig is scrap.' : 'Kick rocks, bubba.', subtitle: m.lost ? `The hull gave out ${depth} m down · ${R.hauled} ore through the hopper` : `${E.line} · ${depth} m drilled · ${R.hauled} ore through the hopper`, rows: m.rows, input, canReplay: net.host, you: net.myId, mvpLabel: G.run.layers > 1 ? 'Miner of the descent' : 'Miner of the dig' });
    if (back) { const b = document.querySelector('#nk-results [data-v="again"]'); if (b) b.textContent = 'Back to the last camp night'; }
    const pick = await shown;
    if (pick === 'again' && net.host) { if (back) resume(back, true); else net.broadcast({ t: 'start', seed: Math.floor(Math.random() * 1e9) }); }
    else if (pick === 'leave') { net.leave(); location.href = location.pathname; }
  }

  // ---------- each frame ----------
  // lamp 1, air line 2, ducked 4, rolling 8, visor cracked 16, line nicked 32
  const myFlags = () => (G.lamp ? 1 : 0) | (G.line ? 2 : 0) | (G.me.h < 24 ? 4 : 0) | (G.me.rollT > 0 ? 8 : 0) | (G.wound.crack ? 16 : 0) | (G.wound.leak ? 32 : 0);
  const myState = () => { const B = G.me; return [net.myId, r1(B.x), r1(B.y), B.face, Math.round(G.aim * 100), G.anim | 0, myFlags(), G.swing > 0 ? Math.ceil(G.swing / 0.07) : 0, G.dead ? 1 : 0, Math.round(G.suit * 100), Math.round(G.tank * 100), TIDX[heldId()], G.hook ? Math.round(G.hook.x) : 0, G.hook ? Math.round(G.hook.y) : 0]; };
  const padAxes = () => { try { const gp = (navigator.getGamepads ? navigator.getGamepads() : [])[input.padIndex]; return gp ? gp.axes : null; } catch (e) { return null; } };
  function aimNow() {
    const B = G.me, cx = B.x, cy = B.y - 16;
    if (input.device === 'kbm' && mouse.seen) { const p = view.toWorld(mouse.x, mouse.y); return Math.atan2(p.y - cy, p.x - cx); }
    if (input.device === 'pad') { const a = padAxes(); if (a && Math.hypot(a[2] || 0, a[3] || 0) > 0.3) return Math.atan2(a[3], a[2]); }
    if (Math.hypot(input.move.x, input.move.y) > 0.35) return Math.atan2(-input.move.y, input.move.x);
    return B.face > 0 ? 0 : Math.PI;
  }
  // what I am aiming at: the first rock along the aim, within reach (the airlock curtains don't count)
  function target() {
    const B = G.me, cx = B.x, cy = B.y - 13, dx = Math.cos(G.aim), dy = Math.sin(G.aim);
    for (let d = 3; d <= REACH; d += 1.5) { const x = cx + dx * d, y = cy + dy * d; if (bodyPx(G.w, x, y)) return { x: x + dx * 2, y: y + dy * 2, m: matPx(G.w, x, y) }; }
    return null;
  }
  // the thing in reach to use: a station, or a hole in the hull
  function nearThing() {
    const B = G.me, R = G.rig; let best = null, bd = 1e9;
    for (const b of R.breaches) { const p = RIG.breachPx(R, b); if (Math.abs(B.x - p.x) < 30 && Math.abs(B.y - 14 - p.y) < 30) return { id: 'breach' + b[0], x: p.x, y: p.y, hold: true }; }
    if (G.iAm === 'doc' && !G.dead && !ghostsEnd() && !RIG.insideRig(R, B.x, B.y - 13)) for (const P of G.players.values()) { const s = P.s; if (P.id !== net.myId && s && s.d && Math.abs(s.x - B.x) < 26 && Math.abs(s.y - B.y) < 24) return { id: 'raise', pid: P.id, x: s.x, y: s.y - 14, hold: true }; } // (the medic: a crewmate's ghost)
    if (G.iAm === 'doc' && !RIG.insideRig(R, B.x, B.y - 13)) for (const P of G.players.values()) { const s = P.s; if (P.id !== net.myId && s && !s.d && (s.l & 48) && Math.abs(s.x - B.x) < 26 && Math.abs(s.y - B.y) < 20) return { id: 'mend', pid: P.id, l: s.l, x: s.x, y: s.y - 14, hold: true }; } // (the medic: a crewmate's cracked visor or nicked line)
    const q = G.boss; if (q && q.calm && q.st === 6 && !RIG.insideRig(R, B.x, B.y - 13)) { const E = G.ents.get(q.id); if (E && Math.abs(B.x - E.x) < 80 && Math.abs(B.y - 13 - E.y) < 44) return { id: 'queen', x: E.x, y: E.y - 20 }; } // a Queen who wants feeding
    if (!G.dead && !RIG.insideRig(R, B.x, B.y - 13)) for (const E of G.ents.values()) { if (E.k !== 'ward') continue; const f = net.host ? stillBits(E) : E.f | 0; if ((f & 7) !== 3) continue; const cx = E.x - ((f & 8) ? -1 : 1) * 26; if (Math.hypot(B.x - cx, B.y - 13 - E.y) > 34) continue; return { id: 'rewire', eid: E.id, k: 'ward', st: 3, x: cx, y: E.y - 16, hold: true, ward: 1 }; } // (the Warden on its knees, its core open: the engineer's job)
    if (!G.dead && !RIG.insideRig(R, B.x, B.y - 13)) for (const E of G.ents.values()) { if (E.k !== 'turret' && E.k !== 'strider') continue; const f = net.host ? critBits(E) : E.f | 0, st = (f >> 1) & 7; if (f & 32 || Math.hypot(B.x - E.x, B.y - 13 - E.y) > 30) continue; return { id: 'rewire', eid: E.id, k: E.k, st, x: E.x, y: E.y - 12, hold: true }; } // (one of the first people's machines: asleep or stunned anyone may rewire; awake, only the engineer, and the host tells anyone else so)
    for (const id in RIG.STATIONS) { const s = RIG.stationPx(R, id), dx = Math.abs(B.x - s.x); if (dx < s.w / 2 + 8 && Math.abs(B.y - s.y) < 14 && dx < bd) { bd = dx; best = { id, x: s.x, y: s.y }; } }
    return best;
  }
  // every recorder in this layer, and the one a miner is standing at
  const logSpots = () => { const w = G.w, out = []; if (w.site && w.site.box) out.push({ id: 0, x: w.site.box.x, y: w.site.box.y }); const ids = logIds(G.run.seed, G.run.layer, G.run.layers, G.run.traits.includes('old')); (w.logs || []).forEach((L, k) => { if (ids[k] != null) out.push({ id: ids[k], x: L.x, y: L.y }); }); return out; };
  // echoes (src/kr/echo.js): one at each of an older crew's niches, leading to the vault or the next niche, and one at an old
  // crew's wreck with that crew in it. This machine's own: they start when this miner comes near, and nothing is sent
  const makeEchoes = () => {
    const w = G.w, R0 = G.run, nich = G.spots.filter(s => s.id > 0), out = nich.map((s, i) => echoAt(s.x, s.y, { seed: R0.seed, layer: R0.layer, i, biome: w.biome, tgt: echoTarget(s.x, s.y, { seed: R0.seed, layer: R0.layer, i, spots: nich, vault: w.vault }) }));
    if (G.pastSpot && R0.past) out.push(echoAt(G.pastSpot.x, G.pastSpot.y, { biome: w.biome, crew: R0.past.crew.map((c, k) => { const q = CREW.findIndex(x => x.name === c.who); return { name: c.name, row: (q >= 0 ? q : k) % colors.length }; }) }));
    return out;
  };
  const ECHO_SAY = { go: 'The echo sets off. Follow it: it is going where they went', wait: 'The echo has stopped. It is waiting for you', here: 'The echo stops here. Whatever they found, it is close' };
  function echoStep(dt) {
    if (!G.echoes || G.intro || G.over || (TEST && !G.echoOn)) return;
    const B = G.me, me = { x: B.x, y: B.y - 13 };
    for (const E of G.echoes) {
      const k = stepEcho(E, me, dt); if (!k) continue;
      if (k === 'start') { sfx('bell0', 0.3, E.past ? 0.42 : 0.5); feed(E.past ? `<span class="poop">An echo.</span> Your old crew, ${esc(E.names.join(', '))}, climbing out of their Rig one more time` : `<span class="poop">An echo.</span> ${E.figs.length > 1 ? 'An older crew, faint as breath, living' : 'One of an older crew, faint as breath, living'} their last minutes again${G.echoSaid ? '' : '. Watch them, or follow them'}`); G.echoSaid = true; }
      else if (k === 'die') { feed(`<span class="poop">${esc(E.say)}.</span>${E.past && G.run.past.end ? ' ' + esc(G.run.past.end) + '.' : ''}`); }
      else if (ECHO_SAY[k] && !(k === 'wait' && E.saidWait)) { if (k === 'wait') E.saidWait = true; feed(`<span class="poop">${ECHO_SAY[k]}.</span>`); }
    }
  }
  // an echo: the figures pale and see-through (they flicker more as they fade), and how they died around them
  const ECHO_FX = { buried: [[0.48, 0.42, 0.36], -40, 0, 60, 260, 0], spores: [[0.62, 0.82, 0.3], -16, 18, -8, -12, 1], glass: [[0.75, 0.95, 1], -46, 0, 80, 320, 1], drowned: [[0.5, 0.75, 1], -6, 6, -20, -60, 1], burned: [[1, 0.55, 0.15], -10, 10, -30, -80, 1], shot: [[1, 0.25, 0.15], -16, 90, 0, 0, 1], eaten: [[0.55, 0.08, 0.1], -14, 40, -10, 0, 0] };
  function drawEcho(E, dt) {
    const tint = E.past ? [0.45, 0.72, 0.56] : [0.78, 0.6, 0.36], fx = ECHO_FX[E.how] || ECHO_FX.buried;
    E.figs.forEach((F, k) => {
      if (Math.random() > 0.3 + 0.7 * E.a) return; // (fading: there less and less)
      const bob = E.st === 2 || E.st === 3 ? Math.round(Math.sin(G.t * 2.6 + k * 1.3) * 1.5) : 0, fr = F.mv ? 1 + ((Math.floor(G.t * 6) + k) & 1) : 0, u = fr * MINER.cw + 3, v = F.row * MINER.ch + 2, flip = F.f < 0;
      if (F.down > 0) { const sink = Math.round(F.down * 15); view.sprite(F.x - 9, F.y - 30 + sink, [u, v, 18, 30 - sink], flip, tint, true); }
      else view.sprite(F.x - 9, F.y - 30 + bob, [u, v, 18, 30], flip, tint, true);
      view.light(F.x, F.y - 15, 3, tint, 0.3 * E.a);
      if (E.st === 4 && Math.random() < dt * 18) { const [c, oy, vx, vy, g, gl] = fx; part(F.x + (Math.random() - 0.5) * 14, F.y - 15 + oy + Math.random() * 8, (Math.random() - 0.5) * vx * 2, vy * (0.6 + Math.random() * 0.8), c, { t: 0.7, g, gl: !!gl }); }
    });
  }
  const nearLog = () => { if (G.over) return null; const B = G.me, P = G.pastSpot; for (const L of G.spots) if (Math.abs(B.x - L.x) < 16 && Math.abs(B.y - L.y) < 20) return L; if (P && G.run.past && Math.abs(B.x - P.x) < 16 && Math.abs(B.y - P.y) < 20) return P; return null; };
  const scratched = id => /^Scratched/.test(LOGS[id].what);
  function promptFor(T) {
    const R = G.rig, n = G.pack[0] + G.pack[1] + G.pack[2];
    switch (T.id) {
      case 'queen': { const q = G.boss, left = q ? Math.max(0, q.want - q.fed) : 0; return ['use', G.pack[0] ? `Feed the Queen your ore (${Math.min(G.pack[0], left)}): she wants ${left} more` : `The Queen wants ${left} more ore, and you are carrying none`]; }
      case 'throttle': if (R.done && !R.last && R.held === 6) { const want = G.boss && G.boss.want || 0; return ['use', R.ore >= want ? `Pay the Ferryman its fare: ${want} ore out of the hopper` : `The Ferryman wants ${want} ore and the hopper has ${R.ore}`]; }
        if (R.done && !R.last && R.held) return ['use', R.held === 7 ? 'The drop lever is locked: the Warden has the Rig clamped' : R.held === 8 ? 'The drop lever is locked: the Warden wants its test passed first' : R.held === 5 ? 'The drop lever is locked: the Ferryman is wrapped round the hull' : R.held === 2 ? 'The drop lever is locked: the Queen is sat on the hull' : R.held === 3 ? 'The drop lever is locked: the Broodmother has her roots round the hull' : R.held === 4 ? 'The drop lever is locked: the Broodmother wants the rot cut out of her' : 'The drop lever is locked: the Queen has hold of the hull'];
        if (R.done && !R.last) return ['use', R.drop > 0 ? `Call off the drop (${Math.ceil(R.drop)} s)` : 'Pull the drop lever: down to the next layer'];
        return ['use', `Throttle is ${THR[R.thr]}: set it to ${THR[(R.thr + 1) % 3]}`];
      case 'rewire': if (T.ward) return ['use', G.iAm !== 'pip' ? 'Its core is open: hit it! Only the engineer can rewire it' : G.holdT > 0 ? `Rewiring its core ${'#'.repeat(Math.ceil(G.holdT / 0.25))}` : 'Hold to rewire the Warden\'s core: it lets the Rig go, and fights for the crew'];
        return ['use', G.holdT > 0 ? `Rewiring ${'#'.repeat(Math.ceil(G.holdT / 0.25))}` : T.st === 1 && G.iAm !== 'pip' ? `The ${T.k} is awake: stun it first (a jackhammer, a boot), or get the engineer` : `Hold to rewire the ${T.k}${T.st === 1 ? ' while it is awake' : ''}: it will fight for the crew`];
      case 'raise': return ['use', G.holdT > 0 ? `Raising ${'#'.repeat(Math.ceil(G.holdT / 0.25))}` : `Hold to raise ${nameOf(T.pid)} from the dead`];
      case 'mend': return ['use', G.holdT > 0 ? `Patching ${'#'.repeat(Math.ceil(G.holdT / 0.25))}` : `Hold to patch ${nameOf(T.pid)}'s ${(T.l & 48) === 48 ? 'visor and air line' : T.l & 16 ? 'visor' : 'air line'}`];
      case 'screen': return ['use', hub.open ? 'Close the hub' : 'Open the hub'];
      case 'locker': return ['use', G.lockerOpen ? 'Close the locker' : 'Tool locker: change your belt and restock'];
      case 'chute': return ['use', n ? `Empty your pack down the chute (${n})` : 'Ore chute: your pack is empty'];
      case 'breaker': return ['use', R.brk ? 'Reset the breaker' : 'Breaker: fine'];
      case 'reactor': return ['use', R.fuel > 0.98 ? 'Reactor: full' : R.ore > 0 ? `Hold to stoke the reactor (${R.ore} ore in the hopper)` : 'Reactor: the hopper is empty'];
      case 'valve': return ['use', R.cool < RIG.TUNE.flushCool * 0.5 ? 'Coolant valve: the tanks are dry' : 'Flush the coolant'];
      case 'motor': return R.jam ? ['kick', 'Kick the motor'] : ['use', 'Drill motor: fine'];
    }
    const weld = heldId() === 'cutter';
    return ['use', G.holdT > 0 ? `${weld ? 'Welding' : 'Patching'} ${'#'.repeat(Math.ceil(G.holdT / (weld ? 0.1 : 0.2)))}` : weld ? 'Hold to weld the hull shut' : 'Hold to patch the hull'];
  }

  // draw false: a step nobody will see (a slow machine catching up on its clock, a hidden tab): everything but the picture
  G.frame = (dt, draw = true) => {
    if (!G.running) return;
    G.t += dt; const w = G.w, B = G.me, R = G.rig, rp = RIG.rigPx(R);
    // heartbeat: two thumps, felt more the closer you are. The planet's mood sets the pace (1.6 s when it is only watching), and every twelfth beat stumbles
    G.beatPh += dt / beatEvery(G.run.mood); const ph = G.beatPh % 1, bad = Math.floor(G.beatPh) % 12 === 11, pulse = bad ? 0.55 * Math.exp(-ph * 40) + 0.3 * Math.exp(-Math.abs(ph - 0.36) * 40) : Math.exp(-ph * 40) + 0.7 * Math.exp(-Math.abs(ph - 0.16) * 40); G.pulse = pulse;
    const hd = Math.hypot(B.x / TILE - w.heart.x, B.y / TILE - w.heart.y), near = Math.max(0, 1 - hd / 60);
    if (Math.floor(G.beatPh) !== G.beat) { G.beat = Math.floor(G.beatPh); if (near > 0.05) { sfx('thud', near * (bad ? 0.5 : 0.9), 0.55); setTimeout(() => G.running && sfx('thud', near * (bad ? 0.3 : 0.6), bad ? 0.42 : 0.5), bad ? 420 : 160); if (near > 0.6 && !bad) G.shake = Math.max(G.shake, near * 0.35); } }
    const aboard = RIG.insideRig(R, B.x, B.y - 13);

    // ---- me ----
    if (G.dead) ghostStep(dt, aboard);
    else {
      G.aim = aimNow();
      linePull(dt);
      const sat = camp.open || !!G.castOpen || !!G.bookOpen || !!G.momOpen || !!G.skOpen; if (sat) G.menuT = G.t + 0.3; // at the camp table, the roster, the log book or a moment of one's own: the buttons are the menu's
      if (!TEST && (G.momT = (G.momT || 0) + dt) >= 1) {
        G.momT = 0; const who = G.iAm, far = (x, y) => Math.hypot(x - B.x, y - B.y);
        // when each of the seven's own moment comes, and for how many seconds it has to hold
        const WHEN = {
          dutch: [4, () => G.run.logs.includes(0) && aboard],
          mo: [25, () => G.run.layer >= 1 && aboard && RIG.drilling(R)],
          pip: [1, () => G.spots.some(L => L.id > 0 && !scratched(L.id) && far(L.x, L.y) < 40)],
          juno: [3, () => G.run.layer >= 1 && !aboard && far(rp.x + rp.w / 2, rp.y + rp.h / 2) > 480],
          doc: [5, () => G.run.layer >= 1 && !aboard && B.ground && Math.abs(B.vx) < 5],
          boom: [4, () => G.run.logs.length >= 2 && aboard],
          ada: [6, () => !aboard && !G.lamp && ![...G.players.values()].some(P => P.id !== net.myId && P.s && !P.s.d && far(P.s.x, P.s.y) < 260)],
        }[who];
        if (!WHEN || G.run.flags[who] != null || sat || G.dead || G.over || G.intro || G.lockerOpen || hub.open || !logEl.hidden || G.callC || G.t < (G.momWait || 0) || !WHEN[1]()) G.momHold = 0;
        else if ((G.momHold = (G.momHold || 0) + 1) >= WHEN[0]) { G.momHold = 0; G.momWait = G.t + 25; net.send({ t: 'moment' }); }
      }
      if (G.callC && !sat) { if (input.pressed('aye')) castCall(0); else if (input.pressed('nay')) castCall(1); }
      if (!G.planetSaid && !G.intro && !G.castWant && !G.castOpen && !G.briefWant && !G.briefOpen && (G.plT = G.intro ? 0 : (G.plT || 0) + dt) > 2 && G.run.traits.length) { G.planetSaid = true; const p = planetName(G.run.seed); feed(`<b>${p.code}, "${p.nick}"</b>${G.run.deep ? ` <span class="poop">${DEEP_NAME[G.run.deep]}</span>` : ''}: ${G.run.traits.map(t => `<b>${TRAITS[t].name}</b> (${TRAITS[t].does.split(':')[0].toLowerCase()})`).join(', ')}`); } // (what this planet is like: once a layer)
      if (G.briefWant && !G.intro && !G.over && G.t > 1.5 && logEl.hidden && !G.bookOpen && !G.castOpen) { G.briefWant = false; openBrief(true); }
      if (G.castWant && !G.intro && !G.over && G.t > 1.5 && logEl.hidden && !G.bookOpen && !G.briefOpen && !G.briefWant) { G.castWant = false; openCast(true); }
      if (hub.open && !G.run.layer && !G.hubTold && !(G.run.tut >> JOB.hub & 1)) { G.hubTold = true; net.send({ t: 'tut', k: 'hub' }); }
      if (((G.shiftT = (G.shiftT || 0) + dt) > 0.5)) { G.shiftT = 0; paintShift();  const q = G.run.layer > 0 || G.run.tut === TUT_ALL || G.t > 300, H = document.getElementById('nk-hud'); if (H && H.classList.contains('kr-quiet') !== q) H.classList.toggle('kr-quiet', q); } // (the line of buttons at the bottom fades back once the crew knows them)
      let jump = input.pressed('jump') && G.t > G.menuT; if (G.hook && hookPre(dt, jump)) jump = false;
      const ev = stepBody(w, B, { mx: sat ? 0 : input.move.x, my: sat ? 0 : input.move.y, jump, jumpHeld: !sat && input.down('jump'), busy: G.burnOn, flat: G.burnOn && G.burnFlat, spd: G.my.speed * ((G.rallyT || 0) > G.t ? 1.25 : 1) * (1 - ANTI.slow * Math.min(ANTI.most, G.latched | 0)), jmp: Math.sqrt(G.my.jump), air: G.my.jumps, roll: !sat && G.t > G.menuT && G.t >= G.rollCd && input.pressed('roll') }, dt);
      if (ev.roll && G.latched > 0) net.send({ t: 'shake' });
      if (ev.roll) { G.dodgeT = G.t + ROLL_T + 0.05; G.rollCd = G.t + ROLL_CD; G.rolls = (G.rolls || 0) + 1; play('step', 0.5, 0.6); for (let k = 0; k < 6; k++) part(B.x - B.face * (2 + Math.random() * 6), B.y - 1, -B.face * (20 + Math.random() * 40), -10 - Math.random() * 20, [0.55, 0.5, 0.45], { t: 0.4, g: 60 }); }
      if (ev.air2) { play('field', 0.35, 1.8); for (let k = 0; k < 8; k++) part(B.x + (Math.random() - 0.5) * 8, B.y, (Math.random() - 0.5) * 80, 20 + Math.random() * 40, [1, 0.85, 0.3], { t: 0.35, g: 0, gl: true }); }
      if (G.hook) hookPost();
      lineStep(dt);
      // pinned under rubble: the first load hurts, then the suit gives a little at a time until it is dug or burnt away (the burner burns what lies on its own miner, whatever the aim)
      if (ev.buried) { if (!G.pinned) { G.pinned = true; if (ev.buried >= 14) hurt(0.25 * G.my.pin, 'sand'); feed(`<b>Pinned.</b> Hold ${input.glyph('dig')} with the burner in your hands and it burns you out.`); } G.suit -= dt * 0.09 * G.my.pin; if (G.suit <= 0 && !G.dead) die('sand'); } else G.pinned = false;
      if (ev.land > TILE * 7 && !B.swim) { G.suit -= (ev.land / TILE - 6) * 0.14 * G.my.fall; G.shake = 0.7; play('punch', 0.7, 0.7); input.rumble(1, 0.6, 180); if (G.suit <= 0) die('fall'); }
      else if (ev.land > TILE * 2) play('step', 0.5, 0.8);
      // air: the Rig's, aboard or down the line; otherwise what's in the suit (and a flooded helmet empties it fast)
      const rigAir = (aboard || G.line) && R.air > 0.02; let pod = null;
      if (!rigAir) for (const T of G.things.values()) if (T.k === BUILD.B.pod && T.a > 0 && Math.abs(T.x - B.x) < BUILD.POD_R && Math.abs(T.y - B.y) < BUILD.POD_R) { pod = T; break; }
      if (pod && G.tank < 0.995) { if ((G.podT = (G.podT || 0) + dt) > 0.5) { G.podT = 0; net.send({ t: 'pod', id: pod.id }); } }
      const fed = rigAir || !!pod;
      G.tank = fed ? Math.min(1, G.tank + dt * 0.3) : Math.max(0, G.tank - dt * (B.under ? 5.5 * G.my.under : G.blind > 0.5 ? 1 + 2 * G.my.murk : 1) * (G.wound.leak ? LEAK : 1) / tankS());
      if (G.tank <= 0 && !G.dead) { G.suit -= dt * 0.2; if (G.suit <= 0) die(B.under ? 'drown' : 'air'); }
      // lava cooks a suit in about two seconds (swim out, fast); a hound's embers scorch the boots of anyone standing in them
      { const inLava = lavaPx(w, B.x, B.y - 3) || lavaPx(w, B.x, B.y - 13); let emb = false; if (!inLava) for (const E of G.ents.values()) if (E.k === 'ember' && Math.abs(E.x - B.x) < 7 && Math.abs(E.y - B.y) < 7) { emb = true; break; }
        if ((inLava || emb) && !G.dead && !G.over) {
          G.suit -= dt * (inLava ? 0.5 : 0.14) * G.my.armor; G.shake = Math.max(G.shake, inLava ? 0.5 : 0.15);
          if (G.t > (G.burnT || 0)) { G.burnT = G.t + 0.45; play('punch', inLava ? 0.45 : 0.25, 1.6); input.rumble(0.5, 0.3, 120); }
          if (inLava && !G.said.lavaMe) { G.said.lavaMe = true; feed('<b>LAVA.</b> Out, out, out: jump.'); }
          if (G.suit <= 0) die(inLava ? 'lava' : 'burn');
        } }
      if (!G.dead && !G.pinned && G.tank > 0) G.suit = Math.min(1, G.suit + dt * ((aboard ? 0.1 : 0.006) + G.my.regen));
      if (B.y > HPX || B.x < 0 || B.x > WPX) respawn();
      // a cracked visor or a nicked line: a few seconds aboard the Rig patches both (Doc does it out in the caves)
      if (G.wound.crack || G.wound.leak) { if (aboard) { if ((G.patchT = (G.patchT || 0) + dt) >= PATCH_T) mended(''); } else G.patchT = 0; if (G.wound.leak && (G.hissT = (G.hissT || 0) + dt) > 1.7) { G.hissT = 0; play('field', 0.1, 2.8); } }
      // walk sound and frames
      if (B.ground && Math.abs(B.vx) > 20) { G.walkT += Math.abs(B.vx) * dt; if (G.walkT > 26) { G.walkT = 0; play('step', 0.22, aboard ? 1.3 : 1); } }
      if (input.pressed('lamp') && !sat) { G.lamp = !G.lamp; sfx('click', 0.4); }
      if (input.pressed('hub') && !sat) { hub.toggle(); sfx('click', 0.4); }
      if (input.pressed('skill') && !sat && G.t > G.menuT) useAct();
      // the belt: swap what's in my hands, then use it
      if (input.pressed('build') && !G.over) { G.bmode = G.bmode + 1 >= BUILD.BUILDS.length ? -1 : G.bmode + 1; G.hook = null; G.toolT = Math.max(G.toolT, 0.15); sfx('click', 0.4); paintBuild(); }
      if (input.pressed('swap') && !G.over) { if (G.bmode >= 0) G.bmode = -1; else G.held = (G.held + 1) % 3; G.hook = null; G.toolT = Math.max(G.toolT, 0.15); sfx('click', 0.4); paintBelt(); paintBuild(); }
      toolStep(dt, aboard);
      // kick
      G.kickT = Math.max(0, G.kickT - dt);
      if (input.pressed('kick') && G.kickT <= 0 && !G.over && !G.castOpen) { G.kickT = 0.32; if (G.latched > 0) net.send({ t: 'shake' }); net.send({ t: 'kick', x: r1(B.x), y: r1(B.y - 10), f: B.face, ax: Math.round(Math.cos(G.aim) * 10) / 10 }); play('punch', 0.55, 1.2); }
      // use: the station in reach; a hull breach takes a moment's holding; with nothing in reach, a taut air line unclips
      const T = G.near = G.over ? null : nearThing();
      if (T && T.hold) { if (input.down('use')) { G.holdT += dt; if (G.holdT >= (T.id === 'mend' ? MEND_T : T.id === 'raise' ? RAISE_T : T.id === 'rewire' ? (T.ward ? WARD.wire : G.iAm === 'pip' ? REWIRE_T / 2 : REWIRE_T) : heldId() === 'cutter' ? 0.5 : 1.2) * G.my.hold) { G.holdT = 0; net.send(T.id === 'mend' ? { t: 'mend', id: T.pid } : T.id === 'raise' ? { t: 'raise', id: T.pid } : T.id === 'rewire' ? { t: 'use', s: 'rewire', id: T.eid } : { t: 'use', s: T.id }); } } else G.holdT = 0; }
      else if (T && T.id === 'reactor' && input.down('use') && !input.pressed('use')) { G.holdT += dt; if (G.holdT > 0.22) { G.holdT = 0; if (R.ore > 0 && R.fuel < 0.98) net.send({ t: 'use', s: 'reactor' }); } }
      else { G.holdT = 0; if (input.pressed('use') && G.t > G.menuT) { if (!logEl.hidden) closeLog(); else if (!T && nearRelic()) net.send({ t: 'use', s: 'relic', id: nearRelic().id }); else if (!T && nearLog()) openLog(nearLog()); else if (!T) { if (G.line && G.taut > 2) unclip(); } else if (T.id === 'screen') { hub.toggle(); sfx('click', 0.4); } else if (T.id === 'locker') openLocker(!G.lockerOpen); else net.send({ t: 'use', s: T.id }); } }
      if (G.lockerOpen && (!T || T.id !== 'locker')) openLocker(false);
      G.anim = G.kickT > 0.1 ? 4 : B.cling || B.climb ? 5 : !B.ground && !B.swim ? 3 : Math.abs(B.vx) > 12 ? ((Math.floor(G.t * 7) & 1) ? 1 : 2) : 0;
    }
    if (G.dead) G.anim = 0;
    if ((G.sendT += dt) > 1 / CONFIG.tickRate) { G.sendT = 0; if (!net.host) { const s = myState(); net.send({ t: 'me', x: s[1], y: s[2], f: s[3], a: s[4], n: s[5], l: s[6], s: s[7], d: s[8], h: s[9], o: s[10], w: s[11], gx: s[12], gy: s[13] }, true); } }

    // ---- host: the world's rules, the Rig's, and the snapshots ----
    if (net.host) {
      critCtx.bodies.length = 0; for (const P of G.players.values()) { const s = posOf(P.id); if (s) critCtx.bodies.push([P.id, s.x, s.y, P.id === net.myId ? G.lamp : (s.l & 1), modOf(P.id).threat]); }
      for (const T of G.things.values()) if (T.k === BUILD.B.lamp) critCtx.bodies.push([null, T.x, T.y + 14, 1]);
      // boots on rock: a miner at a run can be heard a little way off (a slow walk, or standing still, can't)
      if ((G.stepT = (G.stepT || 0) + dt) > 0.25) { for (const P of G.players.values()) { const q = posOf(P.id); if (!q) continue; const o = P.heard; P.heard = [q.x, q.y]; if (o && !(P.id === net.myId ? G.dead : q.d)) { const v = Math.hypot(q.x - o[0], q.y - o[1]) / G.stepT; if (v > 75 && v < 900) noise(q.x, q.y - 13, 56); } } G.stepT = 0; }
      if ((G.tidyT += dt) > 1) { G.tidyT = 0; if (BUILD.tidy(w, G.things) || G.thingsDirty) { G.thingsDirty = false; sendThings(); } }
      for (const E of G.ents.values()) { if (CRITTER[E.k]) { if (G.simOff) continue; if (E.foam > 0) E.foam -= dt; else stepCritter(E, dt, critCtx); } else if (E.k === 'charge') tools.stepCharge(E, dt); else if (E.k === 'foam') tools.stepFoam(E, dt); else if (E.k === 'spore' || E.k === 'ember') { if ((E.life -= dt) <= 0) G.ents.delete(E.id); } else if (E.k === 'spike') stepSpike(E, dt); else if (E.k === 'bolt') stepBolt(E, dt); else if (E.k === 'flare') stepFlare(E, dt); else if (E.k === 'pod') stepPod(E, dt); else if (STILL[E.k]) { /* rooted */ } else { stepEnt(E, dt); if (E.shot != null) tools.stepShot(E); else if (E.k === 'boulder') { if (E.kicked != null) boulderHits(E); E.lx = E.x; E.ly = E.y; } } } // (lx, ly: where it was last frame)
      hostSour(dt); // (the crew's own spore clouds, and the kit turrets' batteries)
      hostQueen(dt); hostShatter(dt); hostFlood(dt); hostFin(dt); hostPlanet(dt);
      if (!G.simOff && !G.over && !G.calm && !G.fin) { if (G.calmT > 0) G.calmT -= dt; else director(G.dir, dt * (1 + G.run.mod.meaner) / raidEvery(G.run.mood) * G.tm.raid, critCtx); }
      if (G.msDirty && G.t > (G.msT || 0)) sendMastery(null, '', 0);
      G.w.now = G.t; if (!G.simOff && !G.over && (!TEST || G.healOn) && (G.healT = (G.healT || 0) + dt) >= 1) { G.healT = 0; healTick(); }
      // the planet's mood: it sours while the drill runs flat out, and comes round a little for every 20 s without a blast or a kill
      if (!G.simOff && !G.over) {
        if (R.thr === 2 && RIG.drilling(R)) moodBy(MOOD.full * dt, true);
        if ((G.quietT += dt) >= 20) { G.quietT = 0; moodBy(MOOD.quiet * G.tm.moodUp); }
        if ((G.storyT = (G.storyT || 0) + dt) > 3 && Math.abs(G.run.mood - G.moodSent) > 0.02) { G.storyT = 0; sendStory(); }
      }
      if (!G.simOff) {
        stepChips(w, dt);
        if (!G.over) { let outside = G.line ? 1 : 0; for (const P of G.players.values()) if (P.id !== net.myId && P.last && !P.last.d && (P.last.l & 2)) outside++; rigEvents(RIG.stepRig(w, R, dt, { outside, crew: net.players.size, sk: G.tm, oc: (G.ocT || 0) > G.t })); }
      }
      // the grains' rules run 30 times a second (and catch up a little after a slow frame)
      G.tickT += dt; for (let n = 0; G.tickT > 1 / 30 && n < 3; n++) { G.tickT -= 1 / 30; hostTick(); } if (G.tickT > 0.1) G.tickT = 0;
      if (net.online && (G.snapT += dt) > 1 / CONFIG.tickRate) { G.snapT = 0; hostSnap(); }
      if ((G.rigT += dt) > 0.5) sendRig();
    }

    // ---- the others, smoothly, 110 ms behind ----
    const lerp = (a, b, k) => ({ ...b, x: a.x + (b.x - a.x) * k, y: a.y + (b.y - a.y) * k });
    for (const P of G.players.values()) { if (P.id === net.myId) continue; const s = P.interp.sample(lerp); if (s) P.s = s; }
    if (!net.host) for (const E of G.ents.values()) { const s = E.interp.sample(lerp); if (s) { E.x = s.x; E.y = s.y; } }

    // ---- particles ----
    for (let k = G.parts.length - 1; k >= 0; k--) {
      const p = G.parts[k]; p.t -= dt; if (p.t <= 0) { G.parts.splice(k, 1); continue; }
      if (p.vx || p.vy) { p.vy += p.g * dt; const nx = p.x + p.vx * dt, ny = p.y + p.vy * dt; if (solidPx(w, nx, ny)) { if (p.stick) { p.vx = p.vy = 0; } else { p.vx *= -0.3; p.vy *= -0.3; } } else { p.x = nx; p.y = ny; } }
      else if (!solidPx(w, p.x, p.y + 1) && p.stick) { p.vy = 1; }
    }

    // ---- camera ----
    const fx0 = B.x, fy0 = B.y - 20 + B.lift;
    const look = input.device === 'kbm' && mouse.seen ? (() => { const p = view.toWorld(mouse.x, mouse.y); return [(p.x - B.x) * 0.18, (p.y - B.y) * 0.18]; })() : [Math.cos(G.aim) * 24, Math.sin(G.aim) * 16];
    let tx = fx0 + look[0] - view.vw / 2, ty = fy0 + look[1] - view.vh / 2, k = 1 - Math.exp(-dt * 8);
    // the opening: a look at the wreck, three lines, then the camera comes home to the bridge. Any button cuts it short
    if (G.intro) {
      const I = G.intro, S = w.site; I.t += dt;
      if (!I.skip && I.t > 0.6 && (Math.hypot(input.move.x, input.move.y) > 0.5 || ['jump', 'dig', 'use', 'kick'].some(a => input.pressed(a)))) I.skip = I.t;
      const home = I.skip ? Math.min(1, (I.t - I.skip) / 0.8) : Math.max(0, Math.min(1, (I.t - 7.5) / 3.5)), e = home * home * (3 - 2 * home);
      const wx = S.cx - view.vw / 2 + Math.min(I.t, 8) * 5 * -S.side, wy = S.cy - view.vh / 2 - 20;
      tx = wx + (tx - wx) * e; ty = wy + (ty - wy) * e; k = 1;
      const n = I.skip ? -1 : I.t < 0.8 ? -1 : I.t < 3.6 ? 0 : I.t < 6.4 ? 1 : I.t < 9.6 ? 2 : -1;
      if (n !== I.n) { I.n = n; capEl.hidden = n < 0; if (n >= 0) { capEl.textContent = say(['The Lucky Strike came down at 04:12.', 'The survey said the planet was dead.', 'This rock owes us a ship.'][n]); capEl.style.animation = 'none'; void capEl.offsetWidth; capEl.style.animation = ''; } }
      if (home >= 1) { G.intro = null; capEl.hidden = true; }
    }
    view.cam.x += (tx - view.cam.x) * k; view.cam.y += (ty - view.cam.y) * k;
    view.cam.x = Math.max(0, Math.min(WPX - view.vw, view.cam.x)); view.cam.y = Math.max(-40, Math.min(HPX - view.vh, view.cam.y));
    const camX = view.cam.x, camY = view.cam.y;
    if (G.shake > 0 && G.shakeOn) { view.cam.x += (Math.random() - 0.5) * G.shake * 5; view.cam.y += (Math.random() - 0.5) * G.shake * 5; }
    G.shake = Math.max(0, G.shake - dt * 2.5);

    // ---- lights ----
    const tx0 = Math.max(0, Math.floor(camX / TILE) - 6), ty0 = Math.max(0, Math.floor(camY / TILE) - 6), tx1 = Math.min(W, Math.ceil((camX + view.vw) / TILE) + 6), ty1 = Math.min(H, Math.ceil((camY + view.vh) / TILE) + 6);
    // glints: tiles with crystal, ore or ice showing at a cave wall
    for (let y = Math.max(1, ty0); y < Math.min(H - 1, ty1); y++) for (let x = Math.max(1, tx0); x < Math.min(W - 1, tx1); x++) {
      const t = y * W + x, g = t * 4; if (!(w.glow[g] | w.glow[g + 1] | w.glow[g + 2] | w.glow[g + 3])) continue;
      if (!(w.fill[t] < 16 || w.fill[t - 1] < 12 || w.fill[t + 1] < 12 || w.fill[t - W] < 12 || w.fill[t + W] < 12)) continue;
      const px = (x + 0.5) * TILE, py = (y + 0.5) * TILE;
      if (w.glow[g] >= 3) view.light(px, py, 5.5, [0.35, 0.8, 1], 0.2 + Math.min(0.4, w.glow[g] * 0.04));
      else if (w.glow[g + 1] >= 4) view.light(px, py, 2.5, [1, 0.7, 0.3], 0.3);
      else if (w.glow[g + 2] >= 6) view.light(px, py, 2.5, [0.6, 0.85, 1], 0.18);
      else if (w.glow[g + 3] >= 3) view.light(px, py, 4.5, [0.3, 1, 0.7], 0.16 + Math.min(0.34, w.glow[g + 3] * 0.03));
    }
    // the Works: the first people's strip lights along each hall's roof, still on after all this time; some flicker, some are dead
    for (const h of w.ward ? [...w.ruins, w.ward.box] : w.ruins || []) {
      if (h.x1 * CELL < camX - 60 || h.x0 * CELL > camX + view.vw + 60 || h.y1 * CELL < camY - 60 || h.y0 * CELL > camY + view.vh + 60) continue;
      for (let x = h.x0 + 6; x < h.x1 - 4; x += 12) {
        const r = hash(x, h.y0, 47); if (r < 0.25 || matPx(w, (x + 0.5) * CELL, (h.y0 + 1.5) * CELL) !== M.ALLOY) continue;
        const fl = r < 0.45 ? (Math.sin(G.t * 23 + x) > 0.2 && Math.sin(G.t * 3.1 + x * 7) > -0.6 ? 1 : 0.15) : 1;
        view.rect(x * CELL - 6, (h.y0 + 2) * CELL, 16, 2, fl > 0.5 ? [0.85, 1, 0.92] : [0.3, 0.38, 0.34], fl > 0.5); view.light((x + 0.5) * CELL, (h.y0 + 3) * CELL, 4.5, [0.75, 1, 0.9], 0.42 * fl);
      }
    }
    drawPlates();
    // the living layer: the whole place brightens with each beat, and here and there a knot in the wall glows
    if (G.bio.throb) {
      view.amb = G.bio.amb.map(v => v * (0.5 + pulse * 1.1));
      for (let y = Math.max(1, ty0); y < Math.min(H - 1, ty1); y++) for (let x = Math.max(1, tx0); x < Math.min(W - 1, tx1); x++) {
        const t = y * W + x; if (w.fill[t] >= 16 || w.fill[t] < 3 || hash(x, y, 91) > 0.13 || w.back[(y * 4 + 2) * CW + x * 4 + 2] !== M.FLESH) continue;
        view.light((x + 0.5) * TILE, (y + 0.5) * TILE, 4.5, [1, 0.22, 0.2], 0.1 + pulse * 0.45);
      }
    }
    view.light((w.heart.x + 0.5) * TILE, (w.heart.y + 0.5) * TILE, 10, [1, 0.15, 0.2], 0.5 + pulse * 0.9);
    if (G.hwarn && G.hwarn.t > G.t) { const q = G.hwarn, u = (q.t - G.t) / (q.s ? FIN.warn : 0.5); view.light(q.x, q.y, q.s ? 16 - 6 * u : 12, q.s ? [1, 0.2, 0.15] : [1, 0.75, 0.8], q.s ? 1.4 * (1 - u) + 0.3 * Math.sin(G.t * 40) : 0.6 * u); }
    { // the geologist hears what is alive through rock and dark; a sonar ping shows it to the whole crew for a few seconds
      const sr = G.my.sense * G.my.senseR, so = G.sonar && G.sonar.until > G.t ? G.sonar : null;
      if (sr || so || G.dead) for (const E of G.ents.values()) { if (!CRITTER[E.k]) continue; if (so && Math.hypot(E.x - so.x, E.y - so.y) < so.r) view.light(E.x, E.y - 3, 2.6, [0.3, 1, 0.9], 0.6 + 0.4 * Math.sin(G.t * 10 + E.id)); else if ((sr || G.dead) && Math.hypot(E.x - B.x, E.y - B.y) < (G.dead ? GHOST_SEE : sr)) view.light(E.x, E.y - 3, 2.2, G.dead ? [0.55, 0.85, 1] : [0.75, 0.5, 1], 0.55); }
      if (G.dead) { for (const L of G.spots) if (!G.run.logs.includes(L.id) && Math.hypot(L.x - B.x, L.y - B.y) < GHOST_SEE * 1.4) view.light(L.x, L.y - 6, 2.4, [0.55, 0.85, 1], 0.6 + 0.3 * Math.sin(G.t * 4 + L.id)); for (const E of G.ents.values()) if (E.k === 'relic' && Math.hypot(E.x - B.x, E.y - B.y) < GHOST_SEE * 1.4) view.light(E.x, E.y - 4, 3, [0.55, 0.85, 1], 0.7); } // (a ghost sees what is alive through the rock, and what is hidden in it)
      if (so && so.deep) for (const L of G.spots) if (!G.run.logs.includes(L.id) && Math.hypot(L.x - so.x, L.y - so.y) < so.r) view.light(L.x, L.y - 6, 2.4, [1, 0.8, 0.3], 0.8);
    }
    for (const E of G.ents.values()) { if (E.k === 'boulder' || E.k === 'foam') continue; if (E.k === 'spore') { view.light(E.x, E.y, 5, [0.55, 0.9, 0.35], 0.22); continue; } if (E.k === 'walker') { const sw = ((net.host ? critBits(E) : E.f | 0) >> 1) & 3; view.light(E.x, E.y - 6, sw ? 4 : 2.4, sw ? [0.9, 1, 0.4] : [0.4, 1, 0.75], sw ? 0.7 : 0.3); continue; } if (E.k === 'charge') { view.light(E.x, E.y, 3, [1, 0.4, 0.2], 0.5); continue; } if (E.k === 'queen') { const qf = net.host ? critBits(E) : E.f | 0, d = (qf & 1) ? -1 : 1, up = ((qf >> 1) & 7) !== 0; view.light(E.x + d * 32, E.y - 2, up ? 5.5 : 2.6, [1, 0.6, 0.25], up ? 0.65 : 0.25); view.light(E.x - d * 27, E.y - 2, 4, [1, 0.85, 0.45], 0.34); continue; } if (E.k === 'eater') view.light(E.x, E.y, 3.5, [1, 0.6, 0.25], 0.45); else if (E.k === 'crawler') { if (!((net.host ? critBits(E) : E.f | 0) & 16)) view.light(E.x, E.y - 6, 2.2, [0.5, 0.9, 1], 0.3); } else if (E.k === 'mite') view.light(E.x, E.y, 2, [0.6, 0.9, 1], 0.3); else view.light(E.x, E.y, 2.5, E.k === 'shard' ? [0.4, 0.85, 1] : E.k === 'ice' ? [0.6, 0.85, 1] : [1, 0.75, 0.35], E.k === 'ice' ? 0.25 : 0.45); }
    const rigSeen = rp.x < camX + view.vw + 140 && rp.x + rp.w > camX - 140 && rp.y < camY + view.vh + 140 && rp.y + rp.h + 40 > camY - 140;
    const blink = (G.t % 1.2) < 0.25, on = RIG.lit(R), turning = RIG.drilling(R), flick = 0.85 + 0.15 * Math.sin(G.t * 23) * Math.sin(G.t * 7.3);
    if (rigSeen) {
      for (const [lx, ly] of RIG.LAMPS) view.light(rp.x + lx, rp.y + ly + 8, 6.5, on ? [1, 0.84, 0.62] : [1, 0.16, 0.1], on ? 0.85 : blink ? 0.32 : 0.06);
      if (R.fuel > 0) view.light(rp.x + 72, rp.y + F3 - 30, 5, [1, 0.5 - R.heat * 0.25, 0.18], (0.45 + R.heat * 0.8) * flick);
      view.light(rp.x + sq(20) + 3, rp.y - 8, 9, [1, 0.2, 0.15], blink ? 1.1 : 0.15);       // the beacon on the roof
      for (let d = 0; d < 3; d++) { const a = doorPx(d); view.light(a.x + (d === 1 ? -10 : d === 2 ? 10 : 0), a.y - (d ? 14 : 8), 3.5, [0.4, 1, 0.6], 0.5); } // a green lamp at each airlock
      view.light(rp.x + rp.w * 0.25, rp.y + rp.h + 10, 6, [1, 0.8, 0.5], turning ? 0.55 * flick + (Math.random() < 0.3 ? 0.3 : 0) : 0.25); view.light(rp.x + rp.w * 0.75, rp.y + rp.h + 10, 6, [1, 0.8, 0.5], turning ? 0.55 * flick + (Math.random() < 0.3 ? 0.3 : 0) : 0.25);
      if (R.jam && blink) view.light(rp.x + 104, rp.y + F4 - 22, 5, [1, 0.2, 0.1], 0.8);
    }
    for (let k = G.flash.length - 1; k >= 0; k--) { const F = G.flash[k]; F.t -= dt; if (F.t <= 0) { G.flash.splice(k, 1); continue; } view.light(F.x, F.y, 16, [1, 0.8, 0.5], F.t * 9); }
    const miners = [];
    for (const P of G.players.values()) {
      const me = P.id === net.myId, s = me ? (G.dead ? { x: B.x, y: B.y, f: B.face, a: 0, n: 0, l: 0, s: 0, d: 1 } : { x: B.x, y: B.y, f: B.face, a: G.aim, n: G.anim, l: myFlags(), s: G.swing > 0 ? Math.ceil(G.swing / 0.07) : 0 }) : P.s || null;
      if (!s) { if (P.tag) P.tag.hidden = true; continue; }
      miners.push([P, s]);
      if (s.d) { view.light(s.x, s.y - 16, 7, [0.55, 0.85, 1], me ? 0.8 : 0.6); continue; } // (a ghost glows a little, and carries no lamp)
      const lampX = s.x + s.f * 7, lampY = s.y - 26;
      view.light(s.x, s.y - 14, 3.5, [0.75, 0.75, 0.85], me ? 0.6 : 0.4);
      if (s.l & 1) view.light(lampX, lampY, 14 * modOf(P.id).lamp * (me && G.wound.crack ? 1 - 0.22 * G.wound.crack : 1), [1, 0.9, 0.72], 1.6, [s.a, 0.55]);
    }

    // ---- sprites: the Rig's fittings, loose things, air lines, miners, particles ----
    if (rigSeen) drawRig(rp, on, turning, blink, flick);
    for (const T of G.things.values()) drawThing(T, null);
    for (const L of G.spots) {
      if (!L.id) continue; const found = G.run.logs.includes(L.id), bl = (G.t * 1.1 + L.id * 0.37) % 1 < 0.22;
      if (scratched(L.id)) { for (let k = 0; k < 11; k++) view.rect(L.x - 16 + k * 3, L.y - 38 + (k * 5) % 4, 1, 6 + (k * 3) % 4, [0.9, 0.86, 0.78]); view.rect(L.x - 17, L.y - 33, 33, 1, [0.9, 0.86, 0.78]); view.light(L.x, L.y - 32, 3.5, [0.85, 0.85, 1], found ? 0.2 : 0.45); continue; }
      view.sprite(L.x - 6, L.y - 9, SP.box[bl && !found ? 1 : 0]); if (found) view.light(L.x + 3, L.y - 5, 2, [0.3, 1, 0.5], 0.25); else if (bl) view.light(L.x + 3, L.y - 5, 3, [1, 0.72, 0.2], 0.8);
    }
    if (G.echoes) for (const E of G.echoes) if (E.st && E.st < 6) drawEcho(E, dt);
    if (G.pastSpot && G.run.past) { const L = G.pastSpot, bl = (G.t * 0.9) % 1 < 0.25; view.sprite(L.x - 6, L.y - 9, SP.box[bl && !G.pastHeard ? 1 : 0]); if (!G.pastHeard && bl) view.light(L.x + 3, L.y - 5, 3, [0.6, 0.85, 1], 0.8); else view.light(L.x + 3, L.y - 5, 2, [0.6, 0.85, 1], 0.3); }
    // the crash site: the recorder's light blinks, and what is left of the fires
    if (w.site) {
      const S = w.site, blinkB = (G.t * 1.4) % 1 < 0.25;
      if (S.box) { view.sprite(S.box.x - 6, S.box.y - 9, SP.box[blinkB ? 1 : 0]); if (blinkB) view.light(S.box.x + 3, S.box.y - 5, 2.5, [1, 0.25, 0.2], 0.7); }
      for (const [k, L] of (S.lamps || []).entries()) view.light(L.x, L.y, 7, [1, 0.42, 0.22], Math.sin(G.t * 23 + k * 2) > 0.92 || Math.sin(G.t * 1.7 + k) > 0.985 ? 0.1 : 0.5); // emergency lights, on their last legs
      for (const F of S.fires) {
        if (Math.abs(F.x - B.x) > 420) continue;
        const fl = 0.75 + Math.sin(G.t * 11 + F.x) * 0.12 + Math.random() * 0.14; view.light(F.x, F.y - 4, 8, [1, 0.55, 0.2], fl);
        if (Math.random() < dt * 22) part(F.x + (Math.random() - 0.5) * 8, F.y, (Math.random() - 0.5) * 14, -22 - Math.random() * 26, Math.random() < 0.5 ? [1, 0.62, 0.18] : [1, 0.85, 0.4], { t: 0.3 + Math.random() * 0.35, g: -40, gl: true, s: Math.random() < 0.35 ? 2 : 1 });
        if (Math.random() < dt * 7) part(F.x + (Math.random() - 0.5) * 6, F.y - 10, (Math.random() - 0.5) * 10 + 6, -16 - Math.random() * 14, [0.24, 0.22, 0.22], { t: 1.6 + Math.random() * 1.6, g: -14, s: 2 });
      }
    }
    if (G.ghost && G.bmode >= 0 && !G.dead) { const k = 0.75 + 0.25 * Math.sin(G.t * 12), good = G.ghost.ok && BUILD.canPay(G.pack, BUILD.costOf(BUILD.BUILDS[G.ghost.k], G.my.cost)); drawThing(G.ghost, good ? [0.45 * k, 1 * k, 0.55 * k] : [1 * k, 0.35 * k, 0.3 * k]); }
    paintHall(); paintFin(); for (let k = G.glints.length - 1; k >= 0; k--) { const q = G.glints[k]; if (G.t > q.t) { G.glints.splice(k, 1); continue; } const u = 1 - (q.t - G.t) / RIG.SHAT.glint; view.light(q.x, q.y, 2 + u * 3, [0.7, 1, 1], 0.4 + 0.5 * u * (0.6 + 0.4 * Math.sin(G.t * 40))); if (Math.random() < 0.4) part(q.x + (Math.random() - 0.5) * 8, q.y, 0, 20 + Math.random() * 30, [0.8, 1, 1], { t: 0.5, g: 60, gl: true }); } // (glass about to fall: it shines, and grit trickles off it)
    for (const E of G.ents.values()) {
      const K = KIND[E.k];
      if (E.k === 'charge') { const fz = net.host ? Math.ceil(E.fuse * 10) : E.f | 0, lit = ((G.t * (fz < 9 ? 14 : 5)) % 1) < 0.5; view.sprite(E.x - 4, E.y - 6, SP.charge[lit ? 1 : 0]); if (lit && (E.bipT || 0) < G.t) { E.bipT = G.t + 0.15; playAt('pop', E.x, E.y, 0.25, fz < 9 ? 2.4 : 1.9); } continue; }
      if (E.k === 'spore') { drawCloud(E, net.host ? E.life : E.f | 0); continue; }
      if (E.k === 'ember') { const fl = 0.6 + 0.4 * Math.sin(G.t * 17 + E.id * 3); for (let k = 0; k < 3; k++) view.rect(Math.round(E.x - 3 + k * 2 + ((E.id + k) & 1)), Math.round(E.y - 1 - ((E.id * 7 + k) % 3)), 1, 1, k === 1 ? [1, 0.85, 0.4] : [1, 0.42, 0.1], true); view.light(E.x, E.y - 2, 1.4, [1, 0.45, 0.12], 0.3 * fl); continue; }
      if (E.k === 'relic') { drawRelic(E); continue; }
      if (E.k === 'flare') { const left = net.host ? E.life : E.f | 0, fl = 0.75 + 0.25 * Math.sin(G.t * 23 + E.id), lit = left > 0.5; view.rect(Math.round(E.x) - 1, Math.round(E.y) - 1, 3, 2, [0.75, 0.2, 0.15]); if (lit) { view.rect(Math.round(E.x), Math.round(E.y) - 2, 1, 1, [1, 0.95, 0.8], true); view.light(E.x, E.y - 2, 11 * fl * Math.min(1, left / 3), [1, 0.45, 0.3], 1); if (Math.random() < 0.5) part(E.x, E.y - 2, (Math.random() - 0.5) * 30, -20 - Math.random() * 30, Math.random() < 0.5 ? [1, 0.5, 0.3] : [1, 0.9, 0.7], { t: 0.4, g: 60, gl: true }); } continue; }
      if (E.k === 'pod') { view.rect(Math.round(E.x) - 2, Math.round(E.y) - 2, 4, 4, [0.48, 0.66, 0.22]); view.rect(Math.round(E.x) - 1, Math.round(E.y) - 2, 2, 1, [0.9, 1, 0.6], true); continue; }
      if (E.k === 'heart') continue; // (the heart's own grains draw it)
      if (E.k === 'bolt') { const q = Math.hypot(E.vx || 0, E.vy || 0) || 1, ux = (E.vx || 0) / q, uy = (E.vy || 0) / q; for (let k = 0; k < 4; k++) view.rect(Math.round(E.x - ux * k * 2), Math.round(E.y - uy * k * 2), 1, 1, k ? [1, 0.45, 0.25] : [1, 0.95, 0.75], true); view.light(E.x, E.y, 1.8, [1, 0.5, 0.3], 0.6); continue; } // (a streak of light)
      if (E.k === 'knot') { const f = net.host ? stillBits(E) : E.f | 0, clench = Math.sin(G.t * 6 + E.id) > 0.4; view.sprite(E.x - 9, E.y - 9, K.frames[clench ? 1 : 0], false, f & 4 ? [1.6, 1.3, 1.3] : null); view.light(E.x, E.y, 3, [1, 0.35, 0.3], 0.45 + (clench ? 0.25 : 0)); continue; }
      if (!K.frames) { view.sprite(E.x - K.spr[2] / 2, E.y - K.spr[3] / 2, K.spr); continue; }
      if (E.k === 'brood') { drawBrood(E, net.host ? stillBits(E) : E.f | 0); continue; }
      if (E.k === 'ferry') { drawFerry(E, net.host ? stillBits(E) : E.f | 0); continue; }
      if (E.k === 'ward') { drawWard(E, net.host ? stillBits(E) : E.f | 0); continue; }
      if (E.k === 'coil') continue; // (drawn with the Ferryman's head)
      if (E.k === 'bulb') { drawBulb(E, net.host ? stillBits(E) : E.f | 0); continue; }
      if (E.k === 'queen') { drawQueen(E, net.host ? critBits(E) : E.f | 0); continue; }
      // creatures: two frames; an eater works its jaws faster on the hull, and you can hear it coming through the rock
      const f = net.host ? critBits(E) : E.f | 0, stuck = !!(f & 8) && !(f & 128), st = (f >> 1) & 3, chewing = st === 1 && !stuck && !(f & 128);
      if (f & 128) iced.push(E); // (frozen: drawn still, with the ice over it, below)
      if (E.k === 'crawler') { // still when it sleeps or listens; legs going when it's after something. It ticks as it comes
        const still = stuck || st === 0 || st === 3, fr = ((f & 16) ? K.bare : K.frames)[still ? 0 : (Math.floor(G.t * 12) + E.id) & 1];
        view.sprite(E.x - fr[2] / 2, E.y - fr[3] + 7, fr, !!(f & 1), stuck ? [0.8, 0.9, 0.6] : null);
        if (stuck) { view.sprite(E.x - 6, E.y - 1, SP.foam); view.sprite(E.x + 1, E.y - 4, SP.foam); continue; }
        if (st === 1 && (E.sndT || 0) < G.t) { E.sndT = G.t + 0.22; playAt('glass', E.x, E.y, 0.22, 2.2 + ((E.id * 7) % 5) * 0.08); }
        continue;
      }
      if (E.k === 'anti') { // it drifts, bobbing, arms working; latched on, it clamps shut and its tips go red
        if (st === 2) { onTop.push(E); continue; } // (hanging on a miner: drawn over them, below)
        const fr = K.frames[stuck ? 0 : (Math.floor(G.t * 4) + E.id) & 1], bob = stuck ? 0 : Math.round(Math.sin(G.t * 3 + E.id) * 1.5);
        view.sprite(E.x - 7, E.y - 7 + bob, fr, !!(f & 1), stuck ? [0.8, 0.9, 0.6] : null); view.light(E.x, E.y, 2.6, [1, 0.75, 0.8], 0.35);
        if (stuck) view.sprite(E.x - 4, E.y - 2, SP.foam);
        continue;
      }
      if (E.k === 'turret' || E.k === 'strider') { // the first people's machines: dark asleep, eye lit awake, green once the crew has rewired one
        const ally = !!(f & 32), up = !!(f & 64), awake = st !== 0, tint = stuck ? [0.8, 0.9, 0.6] : ally ? [0.7, 1.25, 0.85] : st === 2 ? [0.75, 0.75, 0.85] : null;
        if (E.k === 'turret') view.sprite(E.x - 9, E.y - 7, K.frames[(up ? 2 : 0) + (awake ? 1 : 0)], !!(f & 1), tint);
        else view.sprite(E.x - 8, E.y - 13, K.frames[!awake ? 0 : Math.abs(E.vx || 0) > 5 || !net.host ? 1 + ((Math.floor(G.t * 8) + E.id) & 1) : 1], !!(f & 1), tint);
        if (awake && st !== 2) view.light(E.x, E.y - 2, 2.2, ally ? [0.45, 1, 0.6] : [1, 0.45, 0.3], 0.45);
        if (st === 2 && Math.random() < 0.2) sparks(E.x, E.y - 4, 1, [0.6, 0.8, 1]); if (stuck) view.sprite(E.x - 4, E.y - 4, SP.foam);
        continue;
      }
      if (E.k === 'hound') { // it lopes, or runs flat out after someone; foamed, it is a lump of cold rock
        const fr = K.frames[stuck ? 0 : (Math.floor(G.t * (st === 1 ? 12 : 5)) + E.id) & 1]; view.sprite(E.x - 11, E.y - 7, fr, !!(f & 1), stuck ? [0.5, 0.65, 0.9] : null);
        if (stuck) view.sprite(E.x - 4, E.y - 4, SP.foam); else view.light(E.x, E.y - 2, 3.2, [1, 0.5, 0.15], (st === 1 ? 0.7 : 0.5) + 0.1 * Math.sin(G.t * 13 + E.id));
        continue;
      }
      if (E.k === 'eel') { // it swims with a wriggle, faster after someone; its lure glows
        const fr = K.frames[(Math.floor(G.t * (st === 1 ? 10 : 4)) + E.id) & 1]; view.sprite(E.x - 12, E.y - 5, fr, !!(f & 1), stuck ? [0.8, 0.9, 0.6] : null);
        view.light(E.x + ((f & 1) ? -10 : 10), E.y - 5, 2.2, [0.6, 1, 0.75], st === 1 ? 0.7 : 0.4); if (stuck) view.sprite(E.x - 4, E.y - 2, SP.foam);
        continue;
      }
      if (E.k === 'walker') { // it waddles; swelling, it stands and shakes
        const fr = K.frames[stuck ? 0 : st === 1 ? 2 : (Math.floor(G.t * 6) + E.id) & 1], jit = st === 1 && !stuck ? (Math.floor(G.t * 30) & 1) : 0;
        view.sprite(E.x - 8 + jit, E.y - 13, fr, !!(f & 1), stuck ? [0.8, 0.9, 0.6] : null);
        if (stuck) { view.sprite(E.x - 6, E.y - 1, SP.foam); view.sprite(E.x + 1, E.y - 4, SP.foam); }
        continue;
      }
      const fr = K.frames[stuck ? 0 : (Math.floor(G.t * (chewing ? 11 : 5)) + E.id) & 1];
      view.sprite(E.x - fr[2] / 2, E.y - fr[3] / 2, fr, !!(f & 1), stuck ? [0.8, 0.9, 0.6] : null);
      if (stuck) { view.sprite(E.x - 6, E.y - 1, SP.foam); view.sprite(E.x + 1, E.y - 4, SP.foam); continue; }
      if (E.k === 'eater' && (E.sndT || 0) < G.t) { E.sndT = G.t + (chewing ? 0.33 : 0.55); if (chewing) { playAt('metal', E.x, E.y, 0.7, 0.7); sparks(E.x + ((f & 1) ? -8 : 8), E.y, 3); } else playAt('soft', E.x, E.y, 0.5, 0.6); }
    }
    for (const [P, s] of miners) { if (s.d) continue; const L = P.id === net.myId ? G.line : (s.l & 2) ? P.line : null; if (L) drawLine(L, s.x - s.f * 4, s.y - 17, P.id === net.myId && G.taut > 0); }
    for (const [P, s] of miners) {
      if (s.d) { drawGhost(P, s, dt); continue; }
      const me = P.id === net.myId, duck = s.l & 4 ? 8 : 0; // ducked under something: eight px shorter
      const fr = s.n | 0, flip = s.f < 0, x = s.x - 9, y = s.y - 30 + duck + (me ? B.lift : 0), u = fr * MINER.cw + 3, v = P.row * MINER.ch + 2;
      if ((s.l & 32) && Math.random() < dt * 16) part(s.x - s.f * 6, y + 10, -s.f * (15 + Math.random() * 30), -8 - Math.random() * 14, [0.8, 0.9, 1], { t: 0.45, g: -25 }); // air out of a nicked line
      if (s.l & 8) { // rolling: tucked up, helmet over boots, a smear behind
        const ty = s.y - 17 + (me ? B.lift : 0); for (let k = 2; k >= 1; k--) view.sprite(x - s.f * k * 6, ty + 1, [u, v, 18, 15], flip, [0.28, 0.3, 0.36]);
        view.sprite(x, ty, [u, v, 18, 15], flip); view.sprite(x + s.f * 2, ty + 13, [u, v + 26, 18, 4], !flip);
        if (P.tag) { const p = view.toScreen(s.x, ty - 3); P.tag.hidden = false; P.tag.style.left = p.x + 'px'; P.tag.style.top = p.y + 'px'; }
        continue;
      }
      if (!duck) view.sprite(x, y, [u, v, 18, 30], flip);
      else { view.sprite(x, y, [u, v, 18, 15], flip); view.sprite(x, y + 15, [u, v + 17, 18, 3], flip); view.sprite(x, y + 18, [u, v + 26, 18, 4], flip); } // helmet and chest, the belt, the boots: knees out of sight
      const tool = me ? TIDX[heldId()] : (s.w | 0), chest = 13 - duck / 2;
      // the tool points where you aim; working, it kicks (the lance lunges, the jackhammer rattles, the burner shivers)
      const kick = s.s ? (tool === 3 ? 5 : tool === 1 ? (Math.floor(G.t * 30) & 1) * 2 : tool ? 1 : (Math.floor(G.t * 24) & 1)) : 0, f = ((Math.round((s.a / (Math.PI * 2)) * 16) % 16) + 16) % 16;
      const far = (tool ? 6 : 4) + kick, tx = s.x + Math.cos(s.a) * far, ty = s.y - chest + Math.sin(s.a) * far + (me ? B.lift : 0);
      if (!tool) { view.sprite(tx - 10, ty - 10, pickFrame(f)); if (s.s) drawBurn(P, s, me); }
      else { view.sprite(tx - 14, ty - 14, toolFrame(tool, f)); if (tool === 4 && s.s) drawBeam(s.x, s.y - 13, s.a); }
      // the grapple's rope: hooked into the rock, or the flash of a throw
      const hk = me ? G.hook || G.rope : s.gx ? { x: s.gx, y: s.gy } : null; if (hk) drawRope(s.x + s.f * 2, s.y - 14, hk.x, hk.y);
      if (P.tag) { const p = view.toScreen(s.x, y - 3); P.tag.hidden = false; P.tag.style.left = p.x + 'px'; P.tag.style.top = p.y + 'px'; }
    }
    if (G.arcs && G.arcs.length) { G.arcs = G.arcs.filter(q => q.t > G.t); for (const q of G.arcs) { let px = q.x0, py = q.y0; const n = 6; for (let k = 1; k <= n; k++) { const x = q.x0 + (q.x - q.x0) * k / n + (k < n ? (Math.random() - 0.5) * 8 : 0), y = q.y0 + (q.y - q.y0) * k / n + (k < n ? (Math.random() - 0.5) * 8 : 0), L = Math.max(1, Math.round(Math.hypot(x - px, y - py))); for (let j = 0; j < L; j += 1) view.rect(Math.round(px + (x - px) * j / L), Math.round(py + (y - py) * j / L), 1, 1, [0.75, 0.92, 1], true); px = x; py = y; } view.light(q.x, q.y, 4, [0.6, 0.85, 1], 0.8); } } // (the prod's arcs: a jagged line to everything it shocked)
    for (const E of iced) { const r = (KIND[E.k] && KIND[E.k].r) || 6; const x0 = Math.round(E.x - r - 1), y0 = Math.round(E.y - r - 1), z = r * 2 + 2, ic = [0.6, 0.85, 1]; view.rect(x0, y0, z, 1, ic, true); view.rect(x0, y0 + z - 1, z, 1, ic, true); view.rect(x0, y0, 1, z, ic, true); view.rect(x0 + z - 1, y0, 1, z, ic, true); for (let q = 2; q < z - 1; q += 3) view.rect(x0 + q, y0 + ((q * 7 + E.id) % (z - 2)) + 1, 1, 1, [0.85, 0.97, 1], true); view.rect(x0 + 2, y0 + 1, 2, 1, [1, 1, 1], true); view.light(E.x, E.y, 2.5, [0.55, 0.85, 1], 0.3); } iced.length = 0;
    for (const E of onTop) { view.sprite(E.x - 7, E.y - 7, KIND.anti.frames[2], !!(E.id & 1)); view.light(E.x, E.y, 2.6, [1, 0.3, 0.35], 0.4); } onTop.length = 0;
    if (!G.dead) { const T = target(); if (T) view.sprite(T.x - 8, T.y - 8, SP.aim); }
    for (const p of G.parts) view.rect(p.x, p.y, p.s, p.s, p.c, p.gl);
    // what the crew is saying: a bubble over each miner who spoke, gone after a few seconds
    for (let k = G.barks.length - 1; k >= 0; k--) {
      const b = G.barks[k], P = G.players.get(b.id), s = !P ? null : P.id === net.myId ? (G.dead ? null : B) : P.s && !P.s.d ? P.s : null; b.t -= dt;
      if (b.t <= 0 || !P) { b.el.remove(); G.barks.splice(k, 1); continue; }
      if (!s) { b.el.hidden = true; continue; }
      const p = view.toScreen(s.x, s.y - (P.id === net.myId ? 36 : 52)); b.el.hidden = false; b.el.style.left = Math.round(p.x) + 'px'; b.el.style.top = Math.round(p.y) + 'px'; b.el.style.opacity = b.t < 0.4 ? (b.t / 0.4).toFixed(2) : '1';
    }
    for (let k = G.pops.length - 1; k >= 0; k--) { const o = G.pops[k]; o.t -= dt; if (o.t <= 0) { o.el.remove(); G.pops.splice(k, 1); continue; } const p = view.toScreen(o.x, o.y - (1.6 - o.t) * 14); o.el.style.left = Math.round(p.x) + 'px'; o.el.style.top = Math.round(p.y) + 'px'; o.el.style.opacity = o.t < 0.5 ? (o.t / 0.5).toFixed(2) : '1'; }
    if (G.sayAt) { const S = G.sayAt, P = G.players.get(S.id), s = P && (P.id === net.myId ? B : P.s); const p = view.toScreen(s ? s.x : S.x, (s ? s.y : S.y) - 40); S.el.style.left = (p.x + 40) + 'px'; S.el.style.top = p.y + 'px'; }

    if (draw && !(DRAW > 1 && (G.drawN = (G.drawN || 0) + 1) % DRAW)) { view.render(w, G.t, pulse); G.lastDraws = renderer.info.render.calls; } else view.skip();

    // ---- HUD ----
    hud.bar('suit', { label: 'Suit', color: '#9dff5a' }).set(G.suit);
    hud.bar('air', { label: 'Air', color: '#8fdcff' }).set(G.tank);
    paintAmmo();
    const crew = []; for (const P of G.players.values()) { const me = P.id === net.myId, s = me ? B : P.s; if (!s) continue; const room = RIG.roomAt(R, s.x, s.y - 13), dx = s.x - (rp.x + rp.w / 2), dy = s.y - (rp.y + rp.h / 2); crew.push({ name: P.name, who: G.cast[P.id] ? whoOf(P.id).name : '', color: P.color, x: s.x, y: s.y, me, dead: me ? !!G.dead : !!s.d, air: me ? G.tank : (s.o ?? 100) / 100, suit: me ? G.suit : (s.h ?? 100) / 100, where: room ? room.name : RIG.insideRig(R, s.x, s.y - 13) ? 'Aboard' : `Outside, ${Math.round(Math.hypot(dx, dy) / 32)} m ${Math.abs(dy) > Math.abs(dx) ? (dy < 0 ? 'up' : 'down') : (dx < 0 ? 'left' : 'right')}` }); }
    if (G.callC) { const left = Math.max(0, Math.ceil(G.callC.left - (G.t - G.callC.at))); if (left !== G.callLeft) { G.callLeft = left; const i = callEl.querySelector('.kr-call-h i'); if (i) i.textContent = left + ' s'; callEl.classList.toggle('late', left <= 5); if (left <= 5 && left > 0) sfx('click', 0.3, 1.4); } }
    if (net.host && G.call && (G.call.left -= dt) <= 0) endCall();
    // the story on the hub: the planet's pulse, how much of the truth is dug up, and the way to the nearest recorder nobody has played
    let sig = '', sd = 1e9, pingD = 1e9; for (const L of G.spots) { if (G.run.logs.includes(L.id)) continue; const dx = L.x - B.x, dy = L.y - B.y, d = Math.hypot(dx, dy); if (d < sd) { sd = d; pingD = scratched(L.id) ? 1e9 : d; sig = d < 28 ? 'right here' : `${Math.round(d / 8)} m${Math.abs(dy) > Math.abs(dx) * 0.4 ? (dy > 0 ? ' down' : ' up') : ''}${Math.abs(dx) > Math.abs(dy) * 0.4 ? (dx > 0 ? ' right' : ' left') : ''}`; } }
    if (pingD < 190 && !G.dead && !G.over && (G.pingT = (G.pingT || 0) + dt) > 1.1 + pingD / 60) { G.pingT = 0; sfx('ping', 0.04 + 0.1 * (1 - pingD / 190), 0.9 + 0.3 * (1 - pingD / 190)); } // a recorder still calling: its pluck comes quicker and higher the closer you get
    hub.update(R, { t: G.t, pack: G.pack[0] + G.pack[1] + G.pack[2], packMax: packMax(), crew, depth0: G.run.depth, layer: G.run.layers > 1 ? `L${G.run.layer + 1}/${G.run.layers} · ` : '', story: { pulse: moodWord(G.run.mood), step: moodStep(G.run.mood), logs: G.run.logs.length, logN: LOG_N, signal: sig, here: G.spots.length, read: G.my.read ? `${G.run.mood > 0 ? '+' : ''}${Math.round(G.run.mood * 100)}${isFinite(healAfter(G.run.mood)) ? ', rock closes after ' + healAfter(G.run.mood) + ' s' : ', rock stays open'}` : '' } }, dt);
    if (!logEl.hidden) { const LOG = G.logText; G.logT += dt; const n = Math.min(LOG.length, 1 + Math.floor(G.logT / 1.5)); if (n !== G.logN) { for (let i = G.logN; i < n; i++) { const e = document.createElement('p'); if (!i) e.className = 'h'; e.textContent = say(LOG[i]); logEl.appendChild(e); } if (n >= LOG.length) { const e = document.createElement('small'); e.textContent = 'Use to close'; logEl.appendChild(e); } G.logN = n; if (n > 1) sfx('click', 0.25); } if (G.logAt && G.logAt.x != null && nearLog() !== G.logAt) closeLog(); }
    // the drop is counting: everyone gets told, and told again if they are not aboard
    // spores: inside a cloud a miner sees about as far as their own hands, and the suit's filters clog (the air goes three times as fast)
    { let inC = false; if (!G.dead && !G.over) for (const E of G.ents.values()) if (E.k === 'spore' && Math.hypot(E.x - B.x, (E.y - B.y + 14) / 0.8) < KIND.spore.r) { inC = true; break; }
      G.blind = Math.max(0, Math.min(G.my.murk, (G.blind || 0) + dt * (inC ? 2.5 : -1.2))); // (a clear visor: only half blind)
      if (G.blind > 0.01) { const p = view.toScreen(B.x, B.y - 14); sporeEl.hidden = false; sporeEl.style.opacity = G.blind.toFixed(2); sporeEl.style.background = `radial-gradient(circle at ${Math.round(p.x)}px ${Math.round(p.y)}px, rgba(110,140,50,0.3) 0, rgba(74,104,36,0.93) 9vmin, rgba(38,60,20,0.98) 24vmin)`; if (inC && G.blind > 0.5 && G.t - (G.sporeBarkT ?? -99) > 25) { G.sporeBarkT = G.t; net.send({ t: 'bark', k: 'spores' }); } if (inC && !G.sporeSaid) { G.sporeSaid = true; feed('<span class="poop">Spores.</span> You can\'t see and your filters are clogging. Get out of the cloud, or burn it off'); } }
      else if (!sporeEl.hidden) sporeEl.hidden = true; }
    if (R.drop > 0 && !G.over) { const out = !aboard && !G.dead, n = Math.ceil(R.drop), key = n + (out ? 'o' : 'i'); if (dropEl._k !== key) { dropEl._k = key; dropEl.className = 'kr-drop' + (out ? ' out' : ''); dropEl.innerHTML = `DROP IN ${n}<small>${out ? 'You are outside. Get aboard or get left behind' : 'Aboard. Hold on to something'}</small>`; } dropEl.hidden = false; } else if (!dropEl.hidden) { dropEl.hidden = true; dropEl._k = ''; }
    echoStep(dt);
    const T = G.near, nearHeart = hd < 4.5, nearRock = [...G.ents.values()].some(E => E.k === 'boulder' && Math.hypot(E.x - B.x, E.y - B.y + 10) < 26);
    if (G.intro) hud.prompt(null);
    else if (T) hud.prompt(...promptFor(T));
    else if (G.dead) { if (ghostsEnd() && nearHeart) hud.prompt('kick', 'Kick the heart, ghost'); else hud.prompt(null); }
    else if (!logEl.hidden) hud.prompt('use', 'Stop the recording');
    else if (nearRelic()) { const R2 = RELICS[nearRelic().rl]; hud.prompt('use', R2 ? `${R2.name}: ${R2.does.toLowerCase()}. Take it` : 'A relic: take it'); }
    else if (nearLog()) { const L = nearLog(); hud.prompt('use', L.past ? 'Your old crew\'s recorder: play it back' : !L.id ? 'Flight recorder: play it back' : scratched(L.id) ? 'Scratches on the wall: read them' : 'An old recorder: play it back'); }
    else if (G.line && G.taut > 2) hud.prompt('use', 'The air line is at full stretch: unclip it');
    else if (nearHeart) hud.prompt('kick', R.done ? 'Kick the heart' : 'The heart (the drill has to pin it first)');
    else if (nearRock) hud.prompt('kick', 'Kick the boulder');
    else hud.prompt(null);
  };

  // a dead miner: the top of them, pale and half there, bobbing, with a wisp where the legs were
  function drawGhost(P, s, dt) {
    const bob = Math.sin(G.t * 3 + P.row * 1.7) * 2, x = s.x - 9, y = s.y - 30 + bob, v = P.row * MINER.ch + 2;
    view.sprite(x, y, [3, v, 18, 21], s.f < 0, [0.62, 0.9, 1], true);
    for (let k = 0; k < 3; k++) view.rect(s.x - 3 + k + Math.round(Math.sin(G.t * 5 + k * 2) * 1.5), y + 21 + k * 2, 5 - k * 2, 2, [0.5, 0.8, 1], true);
    if (Math.random() < dt * 6) part(s.x + (Math.random() - 0.5) * 8, y + 22, (Math.random() - 0.5) * 10, 8 + Math.random() * 10, [0.55, 0.85, 1], { t: 0.6, g: -30, gl: true });
    if (P.tag) { const p = view.toScreen(s.x, y - 3); P.tag.hidden = false; P.tag.style.left = p.x + 'px'; P.tag.style.top = p.y + 'px'; }
  }
  // something the crew built (or, tinted, the ghost of what build mode would put there)
  function drawThing(T, ghost) {
    const K = BUILD.B;
    if (T.k === K.ladder) { for (let y = T.y + T.a; y > T.y + 0.5; y -= 8) { const h = Math.min(8, y - T.y); view.sprite(T.x, y - h, h === 8 ? RG.ladder : [RG.ladder[0], RG.ladder[1], 16, h], false, ghost); } return; }
    if (T.k === K.brace) { // the beam is grains; its posts are drawn
      const pl = T.b & 255, pr = T.b >> 8, c = ghost || [0.55, 0.58, 0.64], x1 = T.x + T.a * CELL, y = T.y + CELL;
      if (ghost) view.rect(T.x, T.y, T.a * CELL, CELL, ghost, true);
      for (const [px, len] of [[T.x + 1, pl], [x1 - 3, pr]]) { if (!len) continue; view.rect(px, y, 2, len, c, !!ghost); if (!ghost) for (let q = y + 5; q < y + len; q += 10) view.rect(px - 1, q, 4, 1, [0.3, 0.32, 0.36]); }
      return;
    }
    if (T.k === K.lamp) { view.sprite(T.x - 4, T.y - 4, SP.blamp, false, ghost); if (!ghost) view.light(T.x, T.y, 9, [1, 0.86, 0.6], 0.95); return; }
    if (T.k === K.pod) { const live = T.a > 0; view.sprite(T.x - 8, T.y - 22, RG.pod, false, ghost || (live ? null : [0.45, 0.45, 0.5])); if (!ghost) { view.rect(T.x - 1, T.y - 23, 2, 2, live ? [0.4, 1, 0.5] : [1, 0.2, 0.1], true); view.light(T.x, T.y - 12, 3.5, live ? [0.4, 1, 0.6] : [1, 0.2, 0.1], 0.45); } }
  }
  // ---------- the tool in my hands ----------
  function toolStep(dt, aboard) {
    const B = G.me, id = heldId(), cx = B.x, cy = B.y - 13, dx = Math.cos(G.aim), dy = Math.sin(G.aim), a = Math.round(G.aim * 100) / 100;
    const down = input.down('dig') && !G.over && !G.lockerOpen && G.t > G.menuT, pressed = down && input.pressed('dig');
    const send = (k, x = cx, y = cy) => net.send({ t: 'tool', k, x: r1(x), y: r1(y), a });
    G.swing = Math.max(0, G.swing - dt); G.toolT = Math.max(0, G.toolT - dt); G.beam = 0; G.burnOn = false; if (id !== 'pick' || !down || G.bmode >= 0) G.burnFlat = false;
    // the jackhammer cools and the cutter charges whatever is in my hands (the battery fills fast aboard)
    if (!(id === 'jack' && down && !G.hot)) G.heat = Math.max(0, G.heat - dt * 0.4); if (G.hot && G.heat < 0.3) G.hot = false;
    G.batt = Math.min(1, G.batt + dt * (aboard ? 0.25 : 0.01));
    if (G.rope && (G.rope.t -= dt) <= 0) G.rope = null;
    // build mode: the dig button places the piece where its ghost is
    if (G.bmode >= 0) {
      // with a mouse the piece goes under the pointer (as far as an arm reaches); otherwise at arm's length along the aim
      let far = BUILD.REACH; if (input.device === 'kbm' && mouse.seen) { const p = view.toWorld(mouse.x, mouse.y); far = Math.round(Math.hypot(p.x - cx, p.y - cy)); }
      const bx = r1(cx), by = r1(cy), def = BUILD.BUILDS[G.bmode], P = G.ghost = BUILD.plan(G.w, G.things, G.bmode, bx, by, Math.cos(a), Math.sin(a), [[net.myId, B.x, B.y]], far);
      if (pressed && G.toolT <= 0) {
        G.toolT = 0.3;
        if (!P.ok) { sfx('buzz', 0.3); feed(esc(P.why)); }
        else if (!BUILD.canPay(G.pack, BUILD.costOf(def, G.my.cost))) { sfx('buzz', 0.3); feed(`${def.name}: that takes ${BUILD.costText(BUILD.costOf(def, G.my.cost))} out of your pack`); }
        else net.send({ t: 'build', k: G.bmode, a, x: bx, y: by, d: far });
      }
      return;
    }
    switch (id) {
      case 'pick': { // the burner: for as long as the button is held, what is in front of me burns away
        if (!down) break;
        G.burnOn = true; G.swing = 0.1;
        if (G.toolT > 0) break;
        G.toolT = BURN_DT; net.send({ t: 'dig', a, x: r1(B.x), y: r1(B.y) });
        // what it is on, by my own copy of the grains: the sound of it, and whether a level tunnel is being cut (then the boots wait for the face)
        let n = 0, hard = 0, cry = -1; scanBurn(G.w, B.x, B.y - BURN_UP, dx, dy, (i, m) => { if (MAT[m].hard) n++; else hard++; if (m === M.CRYST) cry = (i / CW) | 0; });
        if (cry >= 0 && cry >> 1 !== G.burnNote) { G.burnNote = cry >> 1; sfx('bell0', 0.28, noteOf(G.run.seed, G.run.layer, cry)); } // (crystal rings under the burner too)
        G.burnFlat = n > 0 && burnKind(dx, dy) === 0;
        if ((G.humT || 0) < G.t) {
          G.humT = G.t + 0.3; play('burn', n ? 0.5 : 0.22, n ? 1 : 1.5);
          if (n) { play('soft', 0.16, 2.3); input.rumble(0.15, 0.25, 160); } else if (hard) { play('metal', 0.3, 1.9); sparks(cx + dx * 12, cy + dy * 12, 5, [0.9, 0.9, 1]); }
        }
        break;
      }
      case 'jack': // ten bites a second until it overheats
        if (!down || G.toolT > 0) break;
        if (G.hot) { if (pressed) sfx('buzz', 0.3); break; }
        G.toolT = 0.1; G.swing = 0.14; G.heat += 0.034 * G.my.heat;
        if (G.heat >= 1) { G.hot = true; steam(cx + dx * 14, cy + dy * 14, 14); play('field', 0.6, 0.5); }
        { const T = target(), x = T ? T.x : cx + dx * 22, y = T ? T.y : cy + dy * 22; send('jack', x, y); play(T ? 'mine' : 'metal', T ? 0.5 : 0.2, 1.5); if (T) { debris(T.x, T.y, T.m, 2, 3); sparks(T.x, T.y, 2); G.shake = Math.max(G.shake, 0.16); input.rumble(0.3, 0.5, 70); } }
        break;
      case 'lance': // a slow, long thrust
        if (!down || G.toolT > 0) break;
        G.toolT = 0.6 * G.my.lanceRate; G.swing = 0.28; send('lance'); B.vx -= dx * 70; play('metalH', 0.55, 1.6); G.shake = Math.max(G.shake, 0.3); input.rumble(0.6, 0.4, 120);
        break;
      case 'cutter': // a beam for as long as the battery lasts
        if (!down) break;
        if (G.batt <= 0.01) { if (pressed) sfx('buzz', 0.3); break; }
        G.beam = 1; G.swing = 0.1; G.batt = Math.max(0, G.batt - dt / 7 * G.my.batt);
        if (G.toolT <= 0) { G.toolT = 0.1; send('cut'); if ((G.humT || 0) < G.t) { G.humT = G.t + 0.22; play('field', 0.2, 2.2); } }
        break;
      case 'charge': // one press, one stick
        if (!pressed || G.toolT > 0) break;
        G.toolT = 0.45; if (G.ammo.charge > 0) { G.ammo.charge--; G.swing = 0.22; send('charge'); play('soft', 0.5, 1.4); } else sfx('buzz', 0.3);
        break;
      case 'foam':
        if (!down || G.toolT > 0) break;
        G.toolT = 0.11; if (G.ammo.foam > 0) { G.ammo.foam--; G.swing = 0.1; send('foam'); play('slime', 0.2, 1.9); } else if (pressed) sfx('buzz', 0.3);
        break;
      case 'launcher': // fires what's in the pack
        if (!down || G.toolT > 0) break;
        G.toolT = 0.33; if (G.pack[0] + G.pack[1] + G.pack[2] > 0) { G.swing = 0.16; send('shot'); play('pop', 0.8, 0.55); B.vx -= dx * 30; } else if (pressed) sfx('buzz', 0.3);
        break;
      case 'grapple': // press to throw the hook; hold to reel in; jump lets go
        if (!pressed || G.toolT > 0 || G.hook) break;
        G.toolT = 0.35; G.swing = 0.2; play('metal', 0.5, 1.7); fireHook(cx, cy, dx, dy);
        break;
      // the gadgets (unlocks.js): the host does the work (hostGadget)
      case 'flare': // one press, one flare
        if (!pressed || G.toolT > 0) break;
        G.toolT = 0.5; if (G.ammo.flare > 0) { G.ammo.flare--; G.swing = 0.2; send('flare'); play('pop', 0.7, 0.8); B.vx -= dx * 20; } else sfx('buzz', 0.3);
        break;
      case 'pod': // one press, one pod
        if (!pressed || G.toolT > 0) break;
        G.toolT = 0.6; if (G.ammo.pod > 0) { G.ammo.pod--; G.swing = 0.24; send('pod'); play('slime', 0.5, 0.8); } else sfx('buzz', 0.3);
        break;
      case 'fork': // a note, then a wait while it stops ringing
        if (!pressed || G.toolT > 0) break;
        if ((G.forkT || 0) > G.t) { sfx('buzz', 0.3); break; }
        G.toolT = 0.3; G.forkT = G.t + 2.2 * G.my.forkRate; G.swing = 0.25; send('fork'); sfx('bell0', 0.6, noteOf(G.run.seed, G.run.layer, Math.floor(B.y / CELL))); input.rumble(0.3, 0.5, 200);
        break;
      case 'prod': // a shock: a sixth of the battery
        if (!pressed || G.toolT > 0) break;
        if (G.batt < 0.16 * G.my.prodBatt) { sfx('buzz', 0.3); break; }
        G.toolT = 0.7; G.batt = Math.max(0, G.batt - 0.16 * G.my.prodBatt); G.swing = 0.18; send('prod'); play('field', 0.6, 2.6); input.rumble(0.5, 0.3, 150);
        break;
      case 'cryo': // a spray for as long as it is held and the tank lasts
        if (!down || G.toolT > 0) break;
        G.toolT = 0.12; if (G.ammo.cryo > 0) { G.ammo.cryo--; G.swing = 0.1; send('cryo'); play('field', 0.15, 3); for (let k = 0; k < 3; k++) part(cx + dx * (10 + Math.random() * 20), cy + dy * (10 + Math.random() * 20), dx * 80 + (Math.random() - 0.5) * 30, dy * 80 + (Math.random() - 0.5) * 30, [0.8, 0.95, 1], { t: 0.35, g: 40, gl: true }); } else if (pressed) sfx('buzz', 0.3);
        break;
      case 'kit': // one press sets a turret down
        if (!pressed || G.toolT > 0) break;
        G.toolT = 1; if (G.ammo.kit > 0) { G.ammo.kit--; G.swing = 0.3; send('kit'); play('metalH', 0.5, 1.2); } else sfx('buzz', 0.3);
        break;
    }
  }
  // the hook flies along the aim: a loose thing or a crewmate comes to me; rock holds, and I go to it
  function fireHook(cx, cy, dx, dy) {
    let got = null;
    const HR = HOOK_RANGE * G.my.hook;
    for (let d = 8; d <= HR && !got; d += 3) {
      const x = cx + dx * d, y = cy + dy * d;
      for (const E of G.ents.values()) { if (E.k === 'foam' || E.k === 'spore' || E.k === 'ember') continue; /* (a cloud is 54 px of nothing to hold on to: a miner inside one could not hook the rock to get out) */ if (Math.hypot(E.x - x, E.y - y) < KIND[E.k].r + 4) { got = { e: E.id, x: E.x, y: E.y }; break; } }
      if (!got) for (const P of G.players.values()) { const s = P.s; if (P.id === net.myId || !s || s.d) continue; if (Math.abs(s.x - x) < 7 && Math.abs(s.y - 13 - y) < 14) { got = { p: P.id, x: s.x, y: s.y - 13 }; break; } }
      if (!got && bodyPx(G.w, x, y)) got = { rock: 1, x, y };
    }
    if (!got) { G.rope = { x: cx + dx * HR, y: cy + dy * HR, t: 0.14 }; return; }
    if (got.rock) { G.hook = { x: got.x, y: got.y, len: Math.hypot(got.x - cx, got.y - cy) }; sparks(got.x, got.y, 5, [0.9, 0.95, 1]); playAt('metal', got.x, got.y, 0.7, 1.2); net.send({ t: 'tool', k: 'hook', rock: 1, x: r1(cx), y: r1(cy), a: 0 }); return; }
    G.rope = { x: got.x, y: got.y, t: 0.22 }; net.send({ t: 'tool', k: 'hook', e: got.e, p: got.p, x: r1(cx), y: r1(cy), a: 0 });
  }
  // hanging from the hook, before I move: let go, reel in, or pay out. Answers true if it used up the jump
  function hookPre(dt, jump) {
    const H = G.hook, B = G.me;
    if (!bodyPx(G.w, H.x, H.y)) { G.hook = null; return false; } // what it was hooked into is gone
    if (jump) { G.hook = null; B.vy = Math.min(B.vy, -240); play('pop', 0.4, 1.4); return true; }
    if (heldId() === 'grapple' && input.down('dig') && G.t > G.menuT) H.len = Math.max(14, H.len - 215 * G.my.reel * dt);
    else if (input.move.y < -0.5 && !B.ground) H.len = Math.min(HOOK_RANGE * G.my.hook, H.len + 110 * dt);
    return false;
  }
  // after I move: the rope is only so long
  function hookPost() {
    const H = G.hook, B = G.me, w = G.w, ddx = H.x - B.x, ddy = H.y - (B.y - 13), d = Math.hypot(ddx, ddy);
    if (d > HOOK_RANGE * G.my.hook + 60) { G.hook = null; return; }
    if (d <= H.len) return;
    const ux = ddx / d, uy = ddy / d, y0 = B.y; let went = false;
    for (let st = Math.min(d - H.len, 10), first = true; (first || st >= 1) && !went; st *= 0.5, first = false) { // as far as there is room for: the whole pull, or half of it, or a quarter (the first try whatever its size: at 60 frames a second a hanging miner is a quarter of a pixel past the rope each frame, nothing was tried for less than a whole one, and the rope paid out by itself until the hook let go)
      const nx = B.x + ux * st, ny = B.y + uy * st;
      if (!isBlocked(w, nx, ny)) { B.x = nx; B.y = ny; went = true; } else if (Math.abs(uy * st) >= 0.5 && !isBlocked(w, B.x, ny)) { B.y = ny; went = true; } else if (Math.abs(ux * st) >= 0.5 && !isBlocked(w, nx, B.y)) { B.x = nx; went = true; }
    }
    if (!went) H.len = d;
    if (B.y < y0) B.ground = false; // lifted off the floor: or the boots would be put back down on it every frame (they stick to small drops)
    const vr = B.vx * ux + B.vy * uy; if (vr < 0) { B.vx -= ux * vr; B.vy -= uy * vr; }
    B.peakY = B.y;
  }
  function drawRope(x0, y0, x1, y1) { const len = Math.hypot(x1 - x0, y1 - y0), n = Math.max(1, Math.floor(len / 3)); for (let i = 0; i <= n; i++) { const u = i / n; view.rect(x0 + (x1 - x0) * u - 1, y0 + (y1 - y0) * u - 1, 2, 2, (i & 3) === 3 ? [0.4, 0.38, 0.34] : [0.88, 0.86, 0.76]); } view.sprite(x1 - 3, y1 - 3, SP.hook); }
  // the burner at work, on any machine, from that machine's own grains: the rock glows where it is burning, a hot line
  // or two from the nozzle to it, embers and smoke; in thin air, a short flame
  const burnPts = [];
  function drawBurn(P, s, me) {
    const ax = Math.cos(s.a), ay = Math.sin(s.a), cy = s.y - BURN_UP, nx = s.x + ax * 12, ny = s.y - 13 + ay * 12, T = burnPts; T.length = 0;
    let hard = 0; scanBurn(G.w, s.x, cy, ax, ay, (i, m, far, gx, gy) => { if (MAT[m].hard) T.push(gx * CELL, gy * CELL, m); else hard++; });
    const n = T.length / 3, fl = Math.floor(G.t * 30);
    for (let k = 0; k < n; k++) {
      const gx = T[k * 3], gy = T[k * 3 + 1], m = T[k * 3 + 2], h = hash(gx / CELL, gy / CELL, fl);
      if (h < 0.55) view.rect(gx + (h < 0.2 ? 1 : 0), gy + (h < 0.2 ? 1 : 0), h < 0.2 ? 2 : CELL, h < 0.2 ? 2 : CELL, h < 0.2 ? [1, 1, 0.85] : h < 0.38 ? [1, 0.72, 0.25] : [0.95, 0.38, 0.1], true);
      if (h > 0.985) part(gx + 2, gy + 2, (Math.random() - 0.5) * 70 - ax * 40, -20 - Math.random() * 70, [1, 0.7, 0.25], { t: 0.25 + Math.random() * 0.4, gl: true, g: 120 });                                                     // an ember
      else if (h > 0.97) part(gx + 2, gy + 2, (Math.random() - 0.5) * 16, -8 - Math.random() * 18, m === M.FLESH ? [0.4, 0.22, 0.22] : [0.34, 0.32, 0.36], { t: 0.7 + Math.random() * 0.8, g: -22, s: 2 });                          // smoke
      else if (h > 0.962 && m === M.FLESH && G.gore) part(gx + 2, gy + 2, (Math.random() - 0.5) * 120 - ax * 60, -Math.random() * 120, [0.62, 0.02, 0.05], { s: Math.random() < 0.3 ? 2 : 1, stick: true, t: 10 + Math.random() * 8 }); // the living layer spits
      else if (h > 0.962 && m === M.FUNGUS) part(gx + 2, gy + 2, (Math.random() - 0.5) * 30, -10 - Math.random() * 30, [0.6, 1, 0.75], { t: 1 + Math.random(), g: -12, gl: true });
    }
    const line = (x1, y1, c) => { const d = Math.hypot(x1 - nx, y1 - ny), q = Math.max(1, Math.floor(d / 2)); for (let j = 0; j <= q; j++) view.rect(nx + (x1 - nx) * j / q - 1, ny + (y1 - ny) * j / q - 1, 2, 2, c, true); };
    if (n) {
      // two lines that jump about the face, to rock that is further out than the nozzle
      for (let j = 0; j < 2; j++) { const k = Math.floor(hash(fl, j, n) * n), gx = T[k * 3] + 2, gy = T[k * 3 + 1] + 2; if ((gx - s.x) * ax + (gy - cy) * ay > 11) line(gx, gy, j ? [1, 0.6, 0.2] : [1, 0.95, 0.7]); }
      const k = Math.floor(hash(fl, 7, n) * n); view.light(T[k * 3] + 2, T[k * 3 + 1] + 2, 5, [1, 0.55, 0.2], 0.9 + (fl & 1) * 0.2);
    } else {
      let end = REACH; for (let d = 12; d <= REACH; d += 2) if (solidPx(G.w, s.x + ax * d, s.y - 13 + ay * d)) { end = d; break; }
      for (let d = 12; d < end; d += 2) view.rect(s.x + ax * d - 1, s.y - 13 + ay * d - 1, 2, 2, d < 20 ? [1, 0.95, 0.7] : d < 26 ? [1, 0.6, 0.2] : [0.8, 0.3, 0.1], true);
      view.light(nx, ny, 3, [1, 0.55, 0.2], 0.7);
      if (hard && (fl & 1)) sparks(s.x + ax * end, s.y - 13 + ay * end, 1, [0.9, 0.9, 1]);
    }
    view.rect(nx - 1, ny - 1, 2, 2, [1, 1, 0.9], true);
    // someone else's burner, heard from here
    if (!me && (P.humT || 0) < G.t) { P.humT = G.t + 0.3; playAt('burn', s.x, s.y, n ? 0.45 : 0.2, n ? 1 : 1.5); }
  }
  // the plasma cutter's beam: from the nozzle to the first solid thing, with a hot spot where it lands
  function drawBeam(cx, cy, a) {
    const dx = Math.cos(a), dy = Math.sin(a); let end = CUT_REACH; for (let d = 4; d <= CUT_REACH; d += 2) if (solidPx(G.w, cx + dx * d, cy + dy * d)) { end = d; break; }
    for (let d = 16; d < end; d += 2) view.rect(cx + dx * d - 1, cy + dy * d - 1, 2, 2, (d & 2) ? [0.7, 0.95, 1] : [1, 1, 1], true);
    const ex = cx + dx * end, ey = cy + dy * end; view.rect(ex - 2, ey - 2, 4, 4, [1, 1, 1], true); view.light(ex, ey, 4, [0.6, 0.9, 1], 0.9);
    if (Math.random() < 0.5) sparks(ex, ey, 1, [0.7, 0.95, 1]);
  }

  // the Rig's machines, lamps and ladders: sprites that ride with the hull, with a few live parts drawn over them
  function drawRig(p, on, turning, blink, flick) {
    const R = G.rig, x0 = p.x, y0 = p.y, t = G.t, S = (spr, x, y, tint) => view.sprite(x0 + x, y0 + y, spr, false, tint), glow = (x, y, w, h, c) => view.rect(x0 + x, y0 + y, w, h, c, true);
    const dim = on ? null : [0.3, 0.3, 0.34];
    for (const L of G.w.ladders) for (let y = L.y0; y < L.y1; y += 8) view.sprite(L.x0 - 2, y, RG.ladder, false, dim);
    for (const [lx, ly] of RIG.LAMPS) S(RG.lamp, lx - 6, ly - 4, on ? null : blink ? [0.9, 0.15, 0.1] : [0.2, 0.05, 0.05]);
    S(RG.beacon, sq(20), -10);
    // bridge: the throttle lever, the console, the wall screen with the five vitals on it
    S(RG.console, 91, F1 - 22, dim); S(RG.lever, 67, F1 - 22, dim); view.rect(x0 + 70 + R.thr * 5, y0 + F1 - 16, 2, 8, [0.7, 0.72, 0.78]); glow(69 + R.thr * 5, F1 - 20, 4, 4, R.thr === 2 ? [1, 0.3, 0.2] : R.thr ? [0.6, 1, 0.4] : [1, 0.75, 0.3]);
    S(RG.screen, 93, F1 - 52); if (R.fuel > 0) { const V = [[R.fuel, [1, 0.7, 0.3]], [R.heat, [1, 0.35, 0.3]], [R.cool, [0.55, 0.85, 1]], [R.air, [0.8, 0.95, 1]], [R.hull, [0.6, 1, 0.4]]]; V.forEach(([v, c], k) => { const h = Math.max(1, Math.round(v * 11)); glow(98 + k * 4, F1 - 52 + 16 - h, 3, h, c); }); }
    // airlock: the ore chute, the air tanks
    S(RG.air, 60, F2 - 40, dim); glow(64, F2 - 12, 3, 3, R.air > 0.3 ? [0.4, 1, 0.5] : blink ? [1, 0.2, 0.1] : [0.3, 0.05, 0.05]);
    S(RG.chute, 96, F2 - 26, dim);
    S(RG.locker, 168, F2 - 34, dim);
    // reactor: its window glows with the fuel and the heat; the breaker's lamp
    S(RG.reactor, 50, F3 - 56); if (R.fuel > 0) { const c = [1, 0.55 - R.heat * 0.3, 0.15 + (1 - R.heat) * 0.1].map(v => v * flick); glow(67, F3 - 35, 10, 10, c); glow(69, F3 - 37, 6, 14, c); }
    S(RG.breaker, 21, F3 - 38, dim); glow(26, F3 - 33, 4, 4, R.brk ? (blink ? [1, 0.2, 0.1] : [0.3, 0.05, 0.05]) : R.fuel > 0 ? [0.4, 1, 0.5] : [0.15, 0.2, 0.15]);
    // coolant: the level in the two tubes, the flush valve
    S(RG.tanks, 114, F3 - 56, dim); { const h = Math.round(R.cool * 42); if (h > 0) for (const o of [3, 20]) glow(114 + o + 1, F3 - 56 + 50 - h, 11, h, [0.22, 0.62 + 0.1 * Math.sin(t * 3 + o), 0.95]); }
    S(RG.valve, 177, F3 - 32, dim);
    // drill deck: the motor, its wheel turning (or a red lamp when it's jammed)
    S(RG.motor, 72, F4 - 40, dim); if (turning) { const a = t * 9; for (let k = 0; k < 3; k++) view.rect(x0 + 103 + Math.cos(a + k * 2.1) * 8, y0 + F4 - 23 + Math.sin(a + k * 2.1) * 8, 3, 3, [0.92, 0.94, 1]); } else if (R.jam) glow(102, F4 - 24, 5, 5, blink ? [1, 0.2, 0.1] : [0.3, 0.05, 0.05]);
    // the drill head, turning
    for (let k = 0; k < 13; k++) view.sprite(x0 + k * 16, y0 + p.h, drillFrame(turning ? Math.floor(t * 14) + k : k));
    if (turning && Math.random() < 0.5) { const sx = x0 + Math.random() * p.w, sy = y0 + p.h + RIG.BIT * CELL; if (bodyPx(G.w, sx, sy + 2)) { sparks(sx, sy, 2); if (Math.random() < 0.3) debris(sx, sy, matPx(G.w, sx, sy + 2), 2, 2); } }
    if (turning) { // the drill sings: the voice of what is under the bit, and a note for each pair of rows of crystal it goes through
      const cx = Math.floor((x0 + p.w / 2) / CELL), r0 = Math.floor((y0 + p.h) / CELL) + RIG.BIT; let row = r0, m = 0;
      for (; row < r0 + 4 && row < CH; row++) { m = G.w.mat[row * CW + cx]; if (m) break; }
      const v = voiceOf(m, G.run.seed, G.run.layer, row), B = G.me, near = B ? Math.max(0, 1 - Math.hypot(B.x - x0 - p.w / 2, B.y - y0 - p.h) / 420) : 0;
      if (v && v[0] === 'bell') { if (row >> 1 !== G.noteRow && near > 0) { G.noteRow = row >> 1; sfx('bell0', 0.45 * near, v[1]); } if ((G.grindT || 0) < t) { G.grindT = t + 0.3; playAt('glass', x0 + p.w / 2, y0 + p.h, 0.18, 0.7); } }
      else if ((G.grindT || 0) < t) { G.grindT = t + 0.42; const [k, rate] = v || ['mine', 0.55]; playAt(k, x0 + p.w / 2, y0 + p.h, k === 'mine' ? 0.22 : 0.17, rate); }
    }
    if (R.heat > 0.8 && Math.random() < 0.3) steam(x0 + 132, y0 + F3 - 50, 1);
    // holes in the hull
    for (const b of R.breaches) { const q = RIG.breachPx(R, b); view.sprite(q.x - 6, q.y - 8, RG.breach); if (Math.random() < 0.2) steam(q.x, q.y, 1); }
    // pings: an arrow bobbing over whatever POOP's list wants looked at
    const bob = Math.round(Math.sin(t * 5) * 2);
    for (const item of hub.list) { if (!item.where || item.sev < 2) continue; let q = null; if (RIG.STATIONS[item.where]) { q = RIG.stationPx(R, item.where); q = { x: q.x, y: q.y - 50 }; } else { const b = R.breaches.find(b => 'breach' + b[0] === item.where); if (b) { q = RIG.breachPx(R, b); q = { x: q.x, y: q.y - 22 }; } } if (q) view.sprite(q.x - 4, q.y + bob, RG.ping); }
  }
  // an air line: door, bends, miner. A little sag in each run; drawn tight and pale when it's at full stretch
  function drawLine(L, ex, ey, taut) {
    const a = doorPx(L.d), c0 = taut ? [1, 0.9, 0.6] : [0.82, 0.8, 0.7], c1 = [0.35, 0.33, 0.3]; let px = a.x, py = a.y, n = 0;
    const run = (x0, y0, x1, y1) => { const len = Math.hypot(x1 - x0, y1 - y0), steps = Math.max(1, Math.floor(len / 3)), sag = taut ? 0 : Math.min(6, len * 0.05); for (let i = 0; i < steps; i++, n++) { const u = i / steps; view.rect(x0 + (x1 - x0) * u - 1, y0 + (y1 - y0) * u - 1 + Math.sin(u * Math.PI) * sag, 2, 2, (n & 3) === 3 ? c1 : c0); } };
    for (let k = 0; k < L.p.length; k += 2) { run(px, py, L.p[k], L.p[k + 1]); px = L.p[k]; py = L.p[k + 1]; }
    run(px, py, ex, ey);
  }
  G.onSettings = S => { G.shakeOn = S.shake; G.volume = S.volume; if (music) music.volume = 0.22 * S.volume; };
  G.onQuality = () => view.resize(); // (a quality level is a pixel ratio: the canvas has a new size in pixels)
  G.resize = () => view.resize();
  return G;
}
