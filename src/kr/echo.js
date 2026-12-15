// ---------- KICK ROCKS: echoes ----------
// At an older crew's recording niche, and at the wreck of one of your own lost crews, faint figures replay their last
// minutes: they stand where they stood, one of them sets off for what they found (through the rock: the planet has healed
// their tunnel) and waits for whoever follows, and then they die the way that layer kills people, and fade.
// Every machine plays its own echoes for its own miner: nothing here goes over the network. They are visions.
import { hash } from './world.js';

// near: how close a miner comes before it starts. speed: how fast the one in front goes (px/s). wait: how far behind the
// follower may fall before the echo stops for them. gap: how far apart the others trail. far: a target further off than this
// is not worth leading to. most: seconds the leading may take in all. rec, look, die, fade: how long each part lasts.
export const ECHO = { near: 120, speed: 30, wait: 170, gap: 15, far: 3200, most: 240, rec: 4.5, out: 3.5, look: 2.4, die: 2.6, fade: 2.6, plain: 0.5 };

// how a layer of each kind killed them, what that looks like (see drawEcho in game.js), and what is said
export const DIED = {
  crust: { k: 'buried', say: 'The roof came down on them' },
  fungal: { k: 'spores', say: 'The spores got into their suits' },
  crystal: { k: 'glass', say: 'The glass came down' },
  flooded: { k: 'drowned', say: 'The water came up, and they went under' },
  hot: { k: 'burned', say: 'The heat cooked them in their suits' },
  ruins: { k: 'shot', say: 'The machines woke up' },
  living: { k: 'eaten', say: 'The planet itself ate them' },
};
export const howOf = biome => DIED[biome] || DIED.crust;

// an echo at a niche: one to three of an older crew, the planet's own (seed, layer and niche pick who and how many),
// leading to tgt ({ x, y } or null). An echo at an old crew's wreck: that crew, everyone in it, leading nowhere.
export function echoAt(x, y, o) {
  const { seed = 0, layer = 0, i = 0, tgt = null, biome = 'crust', crew = null } = o;
  const n = crew ? Math.max(1, Math.min(7, crew.length)) : 1 + Math.floor(hash(i + 3, layer + 11, (seed | 0) + 4093) * 3);
  const rows = crew ? crew.map(c => c.row | 0).slice(0, n) : Array.from({ length: n }, (_, k) => Math.floor(hash(i * 7 + k, layer + 5, (seed | 0) + 911) * 7));
  const far = tgt && Math.hypot(tgt.x - x, tgt.y - y);
  const figs = rows.map((row, k) => ({ x: x + (crew ? (k - (n - 1) / 2) * 3 : (k ? (k & 1 ? -1 : 1) * (8 + 6 * (k >> 1)) : 0)), y, f: k & 1 ? -1 : 1, row, mv: 0, down: 0 }));
  return { x, y, past: !!crew, names: crew ? crew.map(c => c.name).slice(0, n) : [], how: howOf(biome).k, say: howOf(biome).say, tgt: tgt && far > 24 && far < ECHO.far ? { x: tgt.x, y: tgt.y } : null, figs, st: 0, t: 0, lead: 0, waiting: false, a: 0 };
}

// one step of an echo for a watcher at me ({ x, y }: the middle of the miner). Answers what happened, if anything:
// 'start', 'go' (the one in front sets off), 'wait' (stops for the follower), 'on' (goes on), 'here' (has got there),
// 'die', 'gone'; or ''. st: 0 waiting for somebody, 1 standing where they stood (a wreck's crew climbs out), 2 leading,
// 3 there, 4 dying, 5 fading, 6 gone. a is how much of them can be seen, 0 to 1.
export function stepEcho(E, me, dt) {
  if (E.st >= 6) return '';
  if (E.st === 0) { if (me && Math.hypot(me.x - E.x, me.y - E.y) < ECHO.near) { E.st = 1; E.t = 0; return 'start'; } return ''; }
  E.t += dt;
  const L = E.figs[0], gone = (to, k = 0) => { E.st = to; E.t = 0; return k; };
  if (E.st <= 3) E.a = Math.min(1, E.a + dt / 1.2);
  if (E.st === 1) {
    if (E.past) E.figs.forEach((F, k) => { const n = E.figs.length, want = E.x + (k - (n - 1) / 2) * 18; F.mv = Math.abs(want - F.x) > 1 ? 1 : 0; F.x += Math.sign(want - F.x) * Math.min(Math.abs(want - F.x), 22 * dt); if (F.mv) F.f = Math.sign(want - F.x) || F.f; });
    if (E.t >= (E.past ? ECHO.out : ECHO.rec)) { if (E.tgt) { gone(2); return 'go'; } gone(4); return 'die'; }
    return '';
  }
  if (E.st === 2) {
    E.lead += dt;
    const far = me ? Math.hypot(me.x - L.x, me.y - L.y) : 0, dx = E.tgt.x - L.x, dy = E.tgt.y - L.y, d = Math.hypot(dx, dy);
    let said = '';
    if (!E.waiting && far > ECHO.wait) { E.waiting = true; said = 'wait'; }
    else if (E.waiting && far < ECHO.wait * 0.7) { E.waiting = false; said = 'on'; }
    if (E.waiting) { L.mv = 0; if (me) L.f = me.x < L.x ? -1 : 1; }
    else { const s = Math.min(d, ECHO.speed * dt); L.x += dx / (d || 1) * s; L.y += dy / (d || 1) * s; L.mv = 1; if (Math.abs(dx) > 1) L.f = dx < 0 ? -1 : 1; }
    trail(E, dt);
    if (d < 4) { gone(3); return 'here'; }
    if (E.lead > ECHO.most) { gone(4); return 'die'; }
    return said;
  }
  if (E.st === 3) { for (const F of E.figs) F.mv = 0; trail(E, dt); if (E.t >= ECHO.look) { gone(4); return 'die'; } return ''; }
  if (E.st === 4) { for (const F of E.figs) { F.mv = 0; F.down = Math.min(1, E.t / ECHO.die); } if (E.t >= ECHO.die) { gone(5); } return ''; }
  if (E.st === 5) { E.a = Math.max(0, 1 - E.t / ECHO.fade); if (E.t >= ECHO.fade) { E.st = 6; E.a = 0; return 'gone'; } }
  return '';
}
// the others follow the one in front, each a little behind the one before
function trail(E, dt) {
  for (let k = 1; k < E.figs.length; k++) {
    const F = E.figs[k], A = E.figs[k - 1], dx = A.x - F.x, dy = A.y - F.y, d = Math.hypot(dx, dy);
    if (d > ECHO.gap) { const s = Math.min(d - ECHO.gap, ECHO.speed * 1.15 * dt); F.x += dx / d * s; F.y += dy / d * s; F.mv = 1; if (Math.abs(dx) > 1) F.f = dx < 0 ? -1 : 1; }
    else F.mv = 0;
  }
}
// where an echo at a niche leads: the vault if this niche's coin says so (or there is nothing else), else the nearest
// other niche. spots: [{ x, y }] the other niches; vault: { x, y } or null. Answers { x, y } or null.
export function echoTarget(x, y, o) {
  const { seed = 0, layer = 0, i = 0, spots = [], vault = null } = o;
  const near = spots.filter(s => Math.hypot(s.x - x, s.y - y) > 24).sort((a, b) => Math.hypot(a.x - x, a.y - y) - Math.hypot(b.x - x, b.y - y))[0] || null;
  const toVault = vault && (!near || hash(i + 1, layer + 3, (seed | 0) + 77) < ECHO.plain);
  return toVault ? { x: vault.x, y: vault.y } : near;
}
