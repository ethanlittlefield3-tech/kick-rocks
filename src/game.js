// ---------- KICK ROCKS, phase 1: the dig ----------
// The Lucky Strike is wrecked in a crater on a planet that pulled it down. Up to 7 miners dig, kick and swim their
// way down through one cave, find the thing that's thumping down there, and kick it.
//
// Host-authoritative: each player moves their own miner and sends where it is. The host owns the tiles (digging,
// falling sand, flowing water), the loose things (boulders, ore, crystal shards), the team's haul and the heart.
import { CONFIG, TEST } from './kit/config.js';
import { Interp } from './kit/net.js';
import { showResults } from './kit/ui.js';
import { sfx, loadSound } from './kit/audio.js';
import { W, H, TILE, M, MAT, SOLID, createWorld, step, hit, pack, unpack, checksum, solidPx, solidAt, waterPx, idx, inside, FULL } from './kr/world.js';
import { createView } from './kr/render.js';
import { SP, MINER, pickFrame } from './kr/art.js';
import { createBody, stepBody, BH } from './kr/miner.js';

export const ACTIONS = {
  jump: { keys: ['Space'], pad: 'A', touch: 'JUMP' },
  dig: { keys: ['KeyJ'], mouse: 0, pad: 'RT', touch: 'DIG' },
  kick: { keys: ['KeyE', 'KeyK'], mouse: 2, pad: 'X', touch: 'KICK' },
  lamp: { keys: ['KeyF', 'KeyL'], pad: 'Y', touch: 'LAMP' },
  pause: { keys: ['Escape'], pad: 'MENU' },
};
export const hints = input => input.device === 'touch' ? '' : input.device === 'pad'
  ? `<kbd class="gp gs">LS</kbd> move, hold up on a wall to climb · <kbd class="gp gs">RS</kbd> aim · ${input.glyph('dig')} dig · ${input.glyph('kick')} kick · ${input.glyph('jump')} jump · ${input.glyph('lamp')} lamp`
  : `<kbd>A</kbd><kbd>D</kbd> move · <kbd>W</kbd> climb · <kbd>Mouse</kbd> aim · ${input.glyph('dig')} dig · ${input.glyph('kick')} kick · ${input.glyph('jump')} jump · ${input.glyph('lamp')} lamp`;

const QUOTA = 25, HEART_KICKS = 5, REACH = 36, ORE_VALUE = { ore: 1, shard: 3 };
const r1 = v => Math.round(v * 10) / 10;
const esc = s => String(s).replace(/[&<>"']/g, c => '&#' + c.charCodeAt(0) + ';');

// POOP: the Primary Onboard Operations Processor. Foul-mouthed by default; the Language switch cleans it up
const POOP = {
  start: ['Primary Onboard Operations Processor, online. We crashed. On a rock. That pulled us down on purpose. Dig.', 'Morning, meat. The planet ate our ship. Go down there and find out why.'],
  ore: ['Ore. Shiny. Marginally less useless.', 'Keep it coming. The quota does not suck itself.', 'Ka-ching, motherfucker.'],
  fall: ['{n} found the bottom the fast way. Scrape them up.', 'Gravity: still undefeated. Sorry, {n}.'],
  sand: ['{n} got buried. Dig them out or hold a funeral, your call.', 'That is a {n}-shaped sandcastle now.'],
  boulder: ['{n} got flattened by a rock. A rock, {n}.', 'Pancake {n}. Extra crispy.'],
  drown: ['{n} drank the lake. Dumbass.', '{n} forgot suits need air. Shit happens.'],
  water: ['Water breach. Hope you lot can swim, you damp bastards.'],
  heart: ['That thumping? Yeah. The fucking planet has a heart.', 'Proximity alert: something big and alive. Kick it.'],
  kick: ['It flinched. Again.', 'Harder, {n}. Like it owes you money.', 'The rock is pissed now.'],
  quota: ['Quota met. Look at you, actually earning your oxygen.'],
};
const MILD = [[/motherfucker/gi, 'my friend'], [/fucking/gi, 'flipping'], [/fuck/gi, 'heck'], [/shit/gi, 'crud'], [/bitch/gi, 'jerk'], [/bastards?/gi, 'pals'], [/dumbass/gi, 'genius'], [/ass\b/gi, 'butt'], [/damn/gi, 'dang'], [/pissed/gi, 'cross'], [/suck/gi, 'fill']];

export function createGame({ renderer, net, input, quality, hud, settings }) {
  const colors = CONFIG.colors;
  const view = createView(renderer, colors);
  const G = { running: false, view, players: new Map(), ents: new Map(), parts: [], team: { ore: 0, hits: 0, found: false, quota: false }, stats: {}, t: 0, tickT: 0, sendT: 0, snapT: 0, entId: 1, aim: 0, lamp: true, suit: 1, dead: 0, swing: 0, kickT: 0, walkT: 0, over: false, gore: localStorage.getItem('kr-gore') !== 'mild', shake: 0, shakeOn: true, beat: 0, pulse: 0 };
  window.KR = G; // the console and the tests
  G.checksum = () => checksum(G.w);
  // test hooks: a spot to dig from, loose things on demand, the sand and water rules paused
  G.spawnEnt = (k, x, y) => spawnEnt(k, x, y).id;
  G.digSpot = () => { const w = G.w; for (let ty = 30; ty < H - 4; ty++) for (let tx = 4; tx < W - 5; tx++) { const i = idx(tx, ty); if (!w.mat[i] && !w.mat[i - W] && !w.water[i] && !w.water[i - W] && SOLID[w.mat[i + W]] && w.mat[i + 1] === M.DIRT && w.back[i]) { G.me = createBody((tx + 0.5) * TILE, (ty + 1) * TILE); G.me.face = 1; return i + 1; } } return -1; };

  // ---------- page bits: team panel, name tags, speech bubble, death notice ----------
  const div = (cls, parent = document.body) => { const d = document.createElement('div'); d.className = cls; parent.appendChild(d); return d; };
  const team = div('kr-team'), tags = div('kr-tags'), deadEl = div('kr-dead'); team.hidden = deadEl.hidden = true;
  const say = text => G.gore ? text : MILD.reduce((s, [a, b]) => s.replace(a, b), text);
  const poop = (k, n = '') => { const l = POOP[k]; return l[Math.floor(Math.random() * l.length)].replace(/\{n\}/g, n); };
  const feed = html => hud.feed(html);
  // pause menu: a Language and gore switch beside the kit's buttons
  const goreBtn = document.createElement('button'); const paintGore = () => { goreBtn.textContent = G.gore ? 'Gore + language: full' : 'Gore + language: mild'; };
  goreBtn.onclick = () => { G.gore = !G.gore; localStorage.setItem('kr-gore', G.gore ? 'full' : 'mild'); paintGore(); }; paintGore();
  const prow = document.querySelector('#nk-pause .nk-row'); if (prow) prow.insertBefore(goreBtn, prow.lastChild);
  { const c = document.createElement('p'); c.className = 'nk-hint'; c.textContent = 'Music: Pascal Belisle (Warped Caves by Luis Zuno). Sounds and font: Kenney.'; const pp = document.querySelector('#nk-pause .nk-panel'); if (pp) pp.appendChild(c); }

  // ---------- sounds ----------
  const SND = { mine: 5, punch: 2, soft: 2, glass: 2, metal: 1, metalH: 1, step: 4, bell: 1, pop: 1, poop: 2, boom: 1, slime: 1, field: 1 };
  if (!TEST) {
    const F = { mine: k => `impactMining_00${k}`, punch: k => `impactPunch_heavy_00${k}`, soft: k => `impactSoft_heavy_00${k}`, glass: k => `impactGlass_light_00${k}`, metal: () => 'impactMetal_light_000', metalH: () => 'impactMetal_heavy_000', step: k => `footstep_concrete_00${k}`, bell: () => 'impactBell_heavy_000', pop: () => 'impactGeneric_light_000', poop: k => ['computerNoise_000', 'computerNoise_002'][k], boom: () => 'lowFrequency_explosion_000', slime: () => 'slime_000', field: () => 'forceField_000' };
    for (const [k, n] of Object.entries(SND)) for (let i = 0; i < n; i++) loadSound(k + i, `assets/sounds/${F[k](i)}.ogg`).catch(() => { });
  }
  const play = (k, gain = 1, rate = 1) => sfx(k + Math.floor(Math.random() * (SND[k] || 1)), gain, rate * (0.92 + Math.random() * 0.16));
  const playAt = (k, x, y, gain = 1, rate = 1) => { const B = G.me; if (!B) return; const d = Math.hypot(x - B.x, y - B.y); if (d < 420) play(k, gain * (1 - d / 420), rate); };
  const HIT_SND = { soft: 'soft', rock: 'mine', glass: 'glass', metal: 'metal', flesh: 'slime' };
  const music = TEST ? null : Object.assign(new Audio('assets/music/warped-caves-loop.ogg'), { loop: true });
  const startMusic = () => { if (!music || !G.running) return; music.volume = 0.22 * (G.volume ?? 0.8); music.play().catch(() => { }); };
  for (const ev of ['pointerdown', 'keydown']) addEventListener(ev, () => { if (music && music.paused && G.running) startMusic(); });

  // ---------- the mouse: aiming in a 2D game wants the cursor, not pointer lock ----------
  const mouse = { x: innerWidth / 2, y: innerHeight / 2, seen: false };
  renderer.domElement.addEventListener('mousemove', e => { mouse.x = e.clientX; mouse.y = e.clientY; mouse.seen = true; });

  // ---------- players ----------
  const rowOf = color => Math.max(0, colors.indexOf(color));
  function addPlayer(p) {
    const P = { id: p.id, name: p.name, color: p.color, row: rowOf(p.color), interp: new Interp(110), s: null, tag: null, last: null };
    if (p.id !== net.myId) { P.tag = div('', tags); P.tag.textContent = p.name; P.tag.style.color = '#' + p.color.toString(16).padStart(6, '0'); }
    G.players.set(p.id, P); G.stats[p.id] ||= { ore: 0, dug: 0, kicks: 0, deaths: 0 }; return P;
  }
  function dropPlayer(id) { const P = G.players.get(id); if (!P) return; P.tag && P.tag.remove(); G.players.delete(id); }
  const syncRoster = () => { for (const p of net.players.values()) { const P = G.players.get(p.id); if (!P) addPlayer(p); else if (P.color !== p.color) { P.color = p.color; P.row = rowOf(p.color); } } for (const id of [...G.players.keys()]) if (!net.players.has(id)) dropPlayer(id); };
  const nameOf = id => (net.players.get(id) || G.players.get(id) || {}).name || 'Someone';

  // ---------- loose things (host simulates; everyone else draws them from snapshots) ----------
  const KIND = { boulder: { r: 7, spr: SP.boulder }, ore: { r: 4, spr: SP.ore }, shard: { r: 4, spr: SP.shard } };
  function spawnEnt(k, x, y, vx = 0, vy = 0) { const E = { id: G.entId++, k, x, y, vx, vy, r: KIND[k].r, age: 0 }; G.ents.set(E.id, E); return E; }
  function stepEnt(E, dt) {
    const w = G.w, r = E.r; E.age += dt;
    const wet = waterPx(w, E.x, E.y) > 6;
    E.vy = Math.min(E.vy + (wet ? 220 : 700) * dt, wet ? 90 : 600); if (wet) E.vx *= 1 - 2 * dt;
    const nx = E.x + E.vx * dt, side = Math.sign(E.vx) || 1;
    if (solidPx(w, nx + side * r, E.y - 1) || solidPx(w, nx + side * r, E.y - r + 1)) {
      if (E.k === 'boulder' && Math.abs(E.vx) > 150) { const tx = Math.floor((nx + side * r) / TILE), ty = Math.floor((E.y - 1) / TILE); smash(tx, ty, 2, E); }
      E.vx *= -0.35;
    } else E.x = nx;
    const ny = E.y + E.vy * dt;
    if (E.vy > 0 && (solidPx(w, E.x - r + 1, ny + r) || solidPx(w, E.x + r - 1, ny + r))) {
      E.y = Math.floor((ny + r) / TILE) * TILE - r - 0.01;
      if (E.k === 'boulder' && E.vy > 330) smash(Math.floor(E.x / TILE), Math.floor((E.y + r + 2) / TILE), 1, E);
      E.vy = E.vy > 90 ? -E.vy * 0.28 : 0; E.vx *= 1 - (E.k === 'boulder' ? 1.2 : 5) * dt;
    } else if (E.vy < 0 && solidPx(w, E.x, ny - r)) E.vy = 0; else E.y = ny;
    if (Math.abs(E.vx) < 2) E.vx = 0;
    if (solidPx(w, E.x, E.y)) E.y -= TILE; // buried by sand: pop out on top
  }
  // a fast boulder breaks soft things it hits
  function smash(tx, ty, power, E) { if (!inside(tx, ty)) return; const i = idx(tx, ty), m = G.w.mat[i]; if (!MAT[m].hard || MAT[m].hard > 4) return; const r = hit(G.w, i, power); net.broadcast({ t: 'fx', k: r.res, i, m: r.m }); if (r.res === 'break') dropFrom(r.m, tx, ty); }
  function dropFrom(m, tx, ty) { const d = MAT[m].drop; if (!d) return; const n = d === 'ore' ? 1 + (Math.random() < 0.35) : 1; for (let k = 0; k < n; k++) spawnEnt(d, (tx + 0.5) * TILE, (ty + 0.5) * TILE, (Math.random() - 0.5) * 90, -80 - Math.random() * 60); }

  // ---------- network ----------
  net.on('msg', (from, m) => {
    if (!G.running || !net.host) return;
    if (m.t === 'me') { const P = G.players.get(from); if (P && from !== net.myId) { P.interp.push(m); P.last = m; } return; }
    if (m.t === 'dig') return hostDig(from, m.i);
    if (m.t === 'kick') return hostKick(from, m);
    if (m.t === 'died') { G.stats[from] && G.stats[from].deaths++; net.broadcast({ t: 'gore', id: from, x: m.x, y: m.y, why: m.why }); net.broadcast({ t: 'feed', poop: 1, text: poop(m.why in POOP ? m.why : 'fall', nameOf(from)) }); }
  });
  net.on('hostmsg', m => {
    if (!G.running) return;
    switch (m.t) {
      case 'tiles': if (!net.host) applyTiles(m.d); return;
      case 'sync': if (!net.host) { applyTiles(m.d, true); G.team = m.team; G.stats = m.stats; } return;
      case 'snap': if (!net.host) gotSnap(m); return;
      case 'fx': fx(m); return;
      case 'feed': feed(m.poop ? `<span class="poop">POOP:</span> ${esc(say(m.text))}` : m.html); if (m.poop) sfx('poop' + (Math.random() < 0.5 ? 0 : 1), 0.35); return;
      case 'team': G.team = m.team; if (m.stats) G.stats = m.stats; return;
      case 'hurt': hurt(m.a, m.why); return;
      case 'shoved': if (G.me && !G.dead) { G.me.vx += m.vx; G.me.vy = Math.min(G.me.vy, m.vy); G.me.ground = false; } return;
      case 'gore': gore(m); return;
      case 'beat': if (m.big) { G.shake = 1.2; } return;
      case 'end': endDig(m); return;
    }
  });
  net.on('roster', () => G.running && syncRoster());
  net.on('join', id => {
    if (!G.running || !net.host || !net.started) return;
    net.sendTo(id, { t: 'start', seed: G.w.seed });
    // every tile changed since the cave was made, in pieces (one big message can be too big for a data channel)
    const all = pack(G.w, G.w.edited); for (let k = 0; k < all.length || k === 0; k += 4 * 2500) net.sendTo(id, { t: 'sync', d: all.slice(k, k + 4 * 2500), team: G.team, stats: G.stats });
    net.broadcast({ t: 'feed', html: `<b>${esc(nameOf(id))}</b> climbed out of the wreck` });
  });
  net.on('leave', id => G.running && net.host && net.broadcast({ t: 'feed', html: `${esc(G.players.get(id) ? G.players.get(id).name : 'A miner')} left` }));

  function applyTiles(d, all) {
    const got = unpack(G.w, d), list = [];
    for (const [i, was] of got) { list.push(i); if (!all && SOLID[was] && !SOLID[G.w.mat[i]] && was !== M.SAND) debris(i, was, 5); }
    view.syncTiles(G.w, list);
  }
  function gotSnap(m) {
    const now = performance.now();
    for (const s of m.p) { const [id] = s; if (id === net.myId) continue; const P = G.players.get(id); if (P) P.interp.push(unS(s), now); }
    const seen = new Set();
    for (const [id, k, x, y] of m.e) { seen.add(id); let E = G.ents.get(id); if (!E) { E = { id, k, x, y, interp: new Interp(110) }; G.ents.set(id, E); } E.interp.push({ x, y }, now); }
    for (const id of [...G.ents.keys()]) if (!seen.has(id)) { const E = G.ents.get(id); if (E.k !== 'boulder') sparkle(E.x, E.y, E.k); G.ents.delete(id); }
  }
  const unS = ([, x, y, f, a, n, l, s, d]) => ({ x, y, f, a: a / 100, n, l, s, d });

  // ---------- host rules ----------
  function hostDig(from, i) {
    if (G.over || !(i >= 0 && i < W * H)) return; const P = G.players.get(from), st = G.stats[from];
    const r = hit(G.w, i, 1); net.broadcast({ t: 'fx', k: r.res, i, m: r.m, by: from });
    if (r.res !== 'break') return; st && st.dug++;
    const tx = i % W, ty = (i / W) | 0; dropFrom(r.m, tx, ty);
    // dug into a pool: POOP has opinions
    if (!G.wetSaid && [i - 1, i + 1, i - W].some(j => G.w.water[j] >= FULL)) { G.wetSaid = true; net.broadcast({ t: 'feed', poop: 1, text: poop('water') }); }
    void P;
  }
  function hostKick(from, m) {
    if (G.over) return; const st = G.stats[from]; st && st.kicks++;
    const kx = m.x + m.f * 12, ky = m.y;
    for (const E of G.ents.values()) { const d = Math.hypot(E.x - kx, E.y - ky); if (d > 20 + E.r) continue; const heavy = E.k === 'boulder'; E.vx = m.f * (heavy ? 250 : 320) + (m.ax || 0) * 60; E.vy = heavy ? -150 : -200; E.kicked = from; }
    for (const P of G.players.values()) { if (P.id === from) continue; const s = P.id === net.myId ? { x: G.me.x, y: G.me.y } : P.last; if (!s) continue; if (Math.abs(s.x - kx) < 16 && Math.abs(s.y - 13 - ky) < 20) net.sendTo(P.id, { t: 'shoved', vx: m.f * 260, vy: -190 }); }
    // the heart: kick it enough times and this dig is over
    const hx = (G.w.heart.x + 0.5) * TILE, hy = (G.w.heart.y + 0.5) * TILE;
    if (Math.abs(kx - hx) < TILE * 2.9 && Math.abs(ky - hy) < TILE * 2.9) {
      G.team.hits++; net.broadcast({ t: 'team', team: G.team }); net.broadcast({ t: 'beat', big: 1 }); net.broadcast({ t: 'fx', k: 'heart', x: kx, y: ky });
      if (G.team.hits >= HEART_KICKS) { G.over = true; net.broadcast({ t: 'end', by: from, rows: rowsNow() }); }
      else net.broadcast({ t: 'feed', poop: 1, text: poop('kick', nameOf(from)) });
    }
  }
  function hostTick() {
    const w = G.w, landed = G.simOff ? [] : step(w);
    // sand that lands on a miner hurts; so does a boulder rolling over one
    const bodies = []; for (const P of G.players.values()) { const s = P.id === net.myId ? (G.dead ? null : G.me) : P.last && !P.last.d ? P.last : null; if (s) bodies.push([P.id, s.x, s.y]); }
    for (const i of landed) { const x = (i % W) * TILE, y = ((i / W) | 0) * TILE; for (const [id, bx, by] of bodies) if (bx + 5 > x && bx - 5 < x + TILE && by > y && by - BH < y + TILE) { net.sendTo(id, { t: 'hurt', a: 0.18, why: 'sand' }); } }
    for (const E of G.ents.values()) {
      for (const [id, bx, by] of bodies) {
        const d = Math.hypot(E.x - bx, E.y - (by - 12));
        if (E.k !== 'boulder' && d < 15 && E.age > 0.5) { G.ents.delete(E.id); const v = ORE_VALUE[E.k]; G.team.ore += v; G.stats[id] && (G.stats[id].ore += v); net.broadcast({ t: 'fx', k: 'pick', x: E.x, y: E.y, e: E.k, by: id }); if (!G.team.quota && G.team.ore >= QUOTA) { G.team.quota = true; net.broadcast({ t: 'feed', poop: 1, text: poop('quota') }); } else if (Math.random() < 0.18) net.broadcast({ t: 'feed', poop: 1, text: poop('ore') }); net.broadcast({ t: 'team', team: G.team, stats: G.stats }); break; }
        if (E.k === 'boulder' && d < 14 && Math.hypot(E.vx, E.vy) > 160 && (E.hurtT || 0) < G.t) { E.hurtT = G.t + 0.6; net.sendTo(id, { t: 'hurt', a: 0.4, why: 'boulder' }); }
      }
    }
    // somebody got near the heart: POOP notices
    if (!G.team.found) for (const [, bx, by] of bodies) if (Math.hypot(bx / TILE - G.w.heart.x, by / TILE - G.w.heart.y) < 16) { G.team.found = true; net.broadcast({ t: 'team', team: G.team }); net.broadcast({ t: 'feed', poop: 1, text: poop('heart') }); break; }
    if (w.changed.size) { const d = pack(w, w.changed); for (let k = 0; k < d.length; k += 4 * 2500) net.broadcast({ t: 'tiles', d: d.slice(k, k + 4 * 2500) }, { self: false }); view.syncTiles(w, w.changed); w.changed.clear(); }
  }
  function hostSnap() {
    const p = [];
    for (const P of G.players.values()) { if (P.id === net.myId) p.push(myState()); else if (P.last) { const s = P.last; p.push([P.id, s.x, s.y, s.f, s.a, s.n, s.l, s.s, s.d]); } }
    const e = []; for (const E of G.ents.values()) e.push([E.id, E.k, r1(E.x), r1(E.y)]);
    net.broadcast({ t: 'snap', p, e }, { fast: true, self: false });
  }
  const rowsNow = () => [...net.players.values()].map(p => { const s = G.stats[p.id] || { ore: 0, dug: 0, kicks: 0, deaths: 0 }; return { id: p.id, name: p.name, color: p.color, score: s.ore * 3 + s.dug + s.kicks * 2, stats: { Ore: s.ore, Dug: s.dug, Kicks: s.kicks, Deaths: s.deaths } }; });

  // ---------- effects ----------
  const tileColor = m => ({ [M.DIRT]: [0.5, 0.3, 0.2], [M.ROCK]: [0.38, 0.35, 0.42], [M.SAND]: [0.75, 0.6, 0.38], [M.ORE]: [0.85, 0.6, 0.25], [M.CRYST]: [0.4, 0.85, 1], [M.ICE]: [0.75, 0.9, 1], [M.METAL]: [0.6, 0.62, 0.68], [M.HEART]: [0.7, 0.1, 0.15], [M.BED]: [0.2, 0.2, 0.25] }[m] || [0.5, 0.5, 0.5]);
  function part(x, y, vx, vy, c, o = {}) { if (G.parts.length > 900) G.parts.shift(); G.parts.push({ x, y, vx, vy, c, t: o.t ?? 0.6 + Math.random() * 0.5, s: o.s || 1, gl: !!o.gl, stick: !!o.stick, g: o.g ?? 500 }); }
  function debris(i, m, n = 6) { const x = (i % W) * TILE, y = ((i / W) | 0) * TILE, c = tileColor(m); for (let k = 0; k < n; k++) part(x + 4 + Math.random() * 8, y + 4 + Math.random() * 8, (Math.random() - 0.5) * 140, -Math.random() * 140, c.map(v => v * (0.7 + Math.random() * 0.5)), { s: Math.random() < 0.4 ? 2 : 1 }); }
  function sparks(x, y, n, c = [1, 0.85, 0.5]) { for (let k = 0; k < n; k++) part(x, y, (Math.random() - 0.5) * 220, -Math.random() * 170, c, { t: 0.25 + Math.random() * 0.25, gl: true, g: 300 }); }
  function sparkle(x, y, k) { for (let j = 0; j < 8; j++) part(x, y, (Math.random() - 0.5) * 80, -40 - Math.random() * 80, k === 'shard' ? [0.5, 0.9, 1] : [1, 0.85, 0.4], { t: 0.5, gl: true, g: 100 }); }
  function fx(m) {
    if (m.k === 'hit' || m.k === 'break' || m.k === 'bounce') {
      const x = (m.i % W + 0.5) * TILE, y = (((m.i / W) | 0) + 0.5) * TILE, mine = m.by === net.myId;
      if (m.k === 'break') { if (!mine) playAt(HIT_SND[MAT[m.m].snd] || 'mine', x, y, 0.8, 0.8); debris(m.i, m.m, 10); }
      else if (!mine) playAt(m.k === 'bounce' ? 'metal' : HIT_SND[MAT[m.m].snd] || 'mine', x, y, 0.6);
      return;
    }
    if (m.k === 'pick') { sparkle(m.x, m.y, m.e); if (m.by === net.myId) play('pop', 0.7, m.e === 'shard' ? 1.5 : 1.1); else playAt('pop', m.x, m.y, 0.5); return; }
    if (m.k === 'heart') { playAt('bell', m.x, m.y, 1, 0.55); playAt('slime', m.x, m.y, 0.9); for (let k = 0; k < 30; k++) part(m.x, m.y, (Math.random() - 0.5) * 300, -Math.random() * 260, [0.9, 0.1, 0.18], { gl: Math.random() < 0.3, stick: true, t: 8 }); return; }
  }
  function gore(m) {
    const P = G.players.get(m.id), col = P ? [(P.color >> 16 & 255) / 255, (P.color >> 8 & 255) / 255, (P.color & 255) / 255] : [1, 0.5, 0.2];
    const blood = G.gore ? [[0.55, 0.02, 0.04], [0.78, 0.05, 0.07], [0.4, 0.01, 0.03]] : [[0.5, 0.48, 0.45], [0.6, 0.58, 0.55]];
    for (let k = 0; k < (G.gore ? 70 : 25); k++) part(m.x, m.y - 14, (Math.random() - 0.5) * 320, -Math.random() * 300, blood[k % blood.length], { s: Math.random() < 0.3 ? 2 : 1, stick: true, t: 20 + Math.random() * 10 });
    for (let k = 0; k < 9; k++) part(m.x, m.y - 14, (Math.random() - 0.5) * 260, -100 - Math.random() * 200, k < 2 ? [0.55, 0.85, 1] : col, { s: k < 2 ? 2 : 3, stick: true, t: 25, gl: k < 2 });
    playAt('slime', m.x, m.y, 1); playAt('punch', m.x, m.y, 0.8, 0.7);
  }

  // ---------- my suit: hurt, die, come back at the wreck ----------
  function hurt(a, why) {
    if (G.dead || G.over) return; G.suit -= a; G.shake = Math.max(G.shake, 0.6); input.rumble(0.8, 0.5, 200); play('punch', 0.6, 0.9);
    if (G.suit <= 0) die(why);
  }
  function die(why) {
    G.dead = 3.5; G.suit = 0; const B = G.me; net.send({ t: 'died', x: r1(B.x), y: r1(B.y), why });
    deadEl.innerHTML = `${{ fall: 'SPLAT', sand: 'BURIED', boulder: 'FLATTENED', drown: 'DROWNED' }[why] || 'DEAD'}<small>Back at the wreck in a moment</small>`; deadEl.hidden = false;
  }
  function respawn() { const s = G.w.spawn; G.me = createBody(s.x + (Math.random() - 0.5) * 40, s.y); G.suit = 1; G.dead = 0; deadEl.hidden = true; play('field', 0.6); }

  // ---------- start: everyone builds the same world from the seed ----------
  G.start = ({ seed }) => {
    showResults.close && showResults.close(); document.querySelectorAll('.kr-say').forEach(e => e.remove());
    G.w = createWorld(seed); G.ents.clear(); G.parts.length = 0; G.sayAt = null; G.entId = 1; G.over = false; G.wetSaid = false;
    G.team = { ore: 0, hits: 0, found: false, quota: false }; G.stats = {}; for (const P of G.players.values()) P.tag && P.tag.remove(); G.players.clear();
    if (net.host) for (const b of G.w.boulders) spawnEnt('boulder', b.x, b.y);
    view.syncTiles(G.w); syncRoster();
    const seat = Math.max(0, [...net.players.keys()].indexOf(net.myId)), s = G.w.spawn;
    G.me = createBody(s.x - 40 + seat * 12, s.y); G.suit = 1; G.dead = 0; G.lamp = true; G.aim = 0;
    view.cam.x = G.me.x - view.vw / 2; view.cam.y = G.me.y - view.vh / 2;
    G.running = true; document.body.classList.add('nk-ingame'); input.wantLock = false; input.showTouch(true); team.hidden = false; deadEl.hidden = true;
    if (net.host) setTimeout(() => G.running && net.broadcast({ t: 'feed', poop: 1, text: poop('start') }), 1200);
    startMusic();
  };
  G.stop = () => { G.running = false; document.body.classList.remove('nk-ingame'); input.showTouch(false); team.hidden = true; tags.innerHTML = ''; if (music) music.pause(); };

  async function endDig(m) {
    if (G.ended === G.w.seed) return; G.ended = G.w.seed; G.over = true;
    play('boom', 1); G.shake = 2;
    // the last kicker says it
    const P = G.players.get(m.by), S = P && (P.id === net.myId ? G.me : P.s);
    const b = document.createElement('div'); b.className = 'kr-say'; b.textContent = 'Kick rocks, bubba.'; document.body.appendChild(b); G.sayAt = { el: b, id: m.by, x: S ? S.x : G.me.x, y: S ? S.y : G.me.y };
    await new Promise(r => setTimeout(r, 2600));
    input.unlockPointer();
    const pick = await showResults({ title: 'Kick rocks, bubba.', subtitle: `The heart cracked · ${G.team.ore} ore hauled${G.team.ore >= QUOTA ? ' (quota met)' : ` of ${QUOTA}`}`, rows: m.rows, input, canReplay: net.host, you: net.myId, mvpLabel: 'Miner of the dig' });
    if (pick === 'again' && net.host) net.broadcast({ t: 'start', seed: Math.floor(Math.random() * 1e9) });
    else if (pick === 'leave') { net.leave(); location.href = location.pathname; }
  }

  // ---------- each frame ----------
  const myState = () => { const B = G.me; return [net.myId, r1(B.x), r1(B.y), B.face, Math.round(G.aim * 100), G.anim | 0, G.lamp ? 1 : 0, G.swing > 0 ? Math.ceil(G.swing / 0.07) : 0, G.dead ? 1 : 0]; };
  const padAxes = () => { try { const gp = (navigator.getGamepads ? navigator.getGamepads() : [])[input.padIndex]; return gp ? gp.axes : null; } catch (e) { return null; } };
  function aimNow() {
    const B = G.me, cx = B.x, cy = B.y - 16;
    if (input.device === 'kbm' && mouse.seen) { const p = view.toWorld(mouse.x, mouse.y); return Math.atan2(p.y - cy, p.x - cx); }
    if (input.device === 'pad') { const a = padAxes(); if (a && Math.hypot(a[2] || 0, a[3] || 0) > 0.3) return Math.atan2(a[3], a[2]); }
    if (Math.hypot(input.move.x, input.move.y) > 0.35) return Math.atan2(-input.move.y, input.move.x);
    return B.face > 0 ? 0 : Math.PI;
  }
  // the tile my pickaxe would hit: the first solid tile along the aim, within reach
  function target() {
    const B = G.me, cx = B.x, cy = B.y - 16, dx = Math.cos(G.aim), dy = Math.sin(G.aim);
    for (let d = 4; d <= REACH; d += 2) { const tx = Math.floor((cx + dx * d) / TILE), ty = Math.floor((cy + dy * d) / TILE); if (solidAt(G.w, tx, ty)) return inside(tx, ty) ? idx(tx, ty) : -1; }
    return -1;
  }

  G.frame = dt => {
    if (!G.running) return;
    G.t += dt; const w = G.w, B = G.me;
    // heartbeat: two thumps every 1.6 s, felt more the closer you are
    const ph = (G.t % 1.6) / 1.6, pulse = Math.exp(-ph * 40) + 0.7 * Math.exp(-Math.abs(ph - 0.16) * 40); G.pulse = pulse;
    const hd = Math.hypot(B.x / TILE - w.heart.x, B.y / TILE - w.heart.y), near = Math.max(0, 1 - hd / 60);
    if (Math.floor(G.t / 1.6) !== G.beat) { G.beat = Math.floor(G.t / 1.6); if (near > 0.05) { sfx('thud', near * 0.9, 0.55); setTimeout(() => G.running && sfx('thud', near * 0.6, 0.5), 160); if (near > 0.6) G.shake = Math.max(G.shake, near * 0.35); } }

    // ---- me ----
    if (G.dead) { G.dead -= dt; if (G.dead <= 0) respawn(); }
    else {
      G.aim = aimNow();
      const ev = stepBody(w, B, { mx: input.move.x, my: input.move.y, jump: input.pressed('jump'), jumpHeld: input.down('jump') }, dt);
      if (ev.land > TILE * 7 && !B.swim) { G.suit -= (ev.land / TILE - 6) * 0.14; G.shake = 0.7; play('punch', 0.7, 0.7); input.rumble(1, 0.6, 180); if (G.suit <= 0) die('fall'); }
      else if (ev.land > TILE * 2) play('step', 0.5, 0.8);
      if (B.air <= 0) { G.suit -= dt * 0.22; if (G.suit <= 0) die('drown'); }
      if (!G.dead) G.suit = Math.min(1, G.suit + dt * (w.back[idx(Math.floor(B.x / TILE), Math.floor((B.y - 8) / TILE))] === M.METAL ? 0.12 : 0.008));
      if (B.y > H * TILE || B.x < 0 || B.x > W * TILE) respawn();
      // walk sound and frames
      if (B.ground && Math.abs(B.vx) > 20) { G.walkT += Math.abs(B.vx) * dt; if (G.walkT > 26) { G.walkT = 0; play('step', 0.22); } }
      if (input.pressed('lamp')) { G.lamp = !G.lamp; sfx('click', 0.4); }
      // dig: hold to keep swinging
      G.swing = Math.max(0, G.swing - dt);
      if (input.down('dig') && G.swing <= 0 && !G.over) {
        G.swing = 0.26; const i = target();
        if (i >= 0) {
          const m = w.mat[i], x = (i % W + 0.5) * TILE, y = (((i / W) | 0) + 0.5) * TILE, hx = x - Math.cos(G.aim) * 7, hy = y - Math.sin(G.aim) * 7;
          net.send({ t: 'dig', i }); play(MAT[m].hard ? HIT_SND[MAT[m].snd] || 'mine' : 'metal', 0.75);
          if (MAT[m].hard) { debris(i, m, 3); if (m === M.ROCK || m === M.ORE || m === M.CRYST) sparks(hx, hy, 4); } else sparks(hx, hy, 7, [0.9, 0.9, 1]);
          G.shake = Math.max(G.shake, 0.12); input.rumble(0.25, 0.35, 60);
        }
      }
      // kick
      G.kickT = Math.max(0, G.kickT - dt);
      if (input.pressed('kick') && G.kickT <= 0 && !G.over) { G.kickT = 0.32; net.send({ t: 'kick', x: r1(B.x), y: r1(B.y - 10), f: B.face, ax: Math.round(Math.cos(G.aim) * 10) / 10 }); play('punch', 0.55, 1.2); }
      G.anim = G.kickT > 0.1 ? 4 : B.cling ? 5 : !B.ground && !B.swim ? 3 : Math.abs(B.vx) > 12 ? ((Math.floor(G.t * 7) & 1) ? 1 : 2) : 0;
    }
    if (G.dead) G.anim = 0;
    if ((G.sendT += dt) > 1 / CONFIG.tickRate) { G.sendT = 0; if (!net.host) { const s = myState(); net.send({ t: 'me', x: s[1], y: s[2], f: s[3], a: s[4], n: s[5], l: s[6], s: s[7], d: s[8] }, true); } }

    // ---- host: the world's rules and the snapshots ----
    if (net.host) {
      for (const E of G.ents.values()) stepEnt(E, dt);
      if ((G.tickT += dt) > 0.05) { G.tickT = 0; hostTick(); }
      if (net.online && (G.snapT += dt) > 1 / CONFIG.tickRate) { G.snapT = 0; hostSnap(); }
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
    const fx0 = B.x, fy0 = B.y - 20 - B.lift;
    const look = input.device === 'kbm' && mouse.seen ? (() => { const p = view.toWorld(mouse.x, mouse.y); return [(p.x - B.x) * 0.18, (p.y - B.y) * 0.18]; })() : [Math.cos(G.aim) * 24, Math.sin(G.aim) * 16];
    const tx = fx0 + look[0] - view.vw / 2, ty = fy0 + look[1] - view.vh / 2, k = 1 - Math.exp(-dt * 8);
    view.cam.x += (tx - view.cam.x) * k; view.cam.y += (ty - view.cam.y) * k;
    view.cam.x = Math.max(0, Math.min(W * TILE - view.vw, view.cam.x)); view.cam.y = Math.max(-40, Math.min(H * TILE - view.vh, view.cam.y));
    const camX = view.cam.x, camY = view.cam.y;
    if (G.shake > 0 && G.shakeOn) { view.cam.x += (Math.random() - 0.5) * G.shake * 5; view.cam.y += (Math.random() - 0.5) * G.shake * 5; }
    G.shake = Math.max(0, G.shake - dt * 2.5);

    // ---- lights ----
    const tx0 = Math.max(0, Math.floor(camX / TILE) - 6), ty0 = Math.max(0, Math.floor(camY / TILE) - 6), tx1 = Math.min(W, Math.ceil((camX + view.vw) / TILE) + 6), ty1 = Math.min(H, Math.ceil((camY + view.vh) / TILE) + 6);
    for (let y = ty0; y < ty1; y++) for (let x = tx0; x < tx1; x++) {
      const i = y * W + x, m = w.mat[i]; if (m < M.ORE || m === M.METAL) continue;
      if (!(!SOLID[w.mat[i - 1]] || !SOLID[w.mat[i + 1]] || !SOLID[w.mat[i - W]] || !SOLID[w.mat[i + W]])) continue;
      const px = (x + 0.5) * TILE, py = (y + 0.5) * TILE;
      if (m === M.CRYST) view.light(px, py, 5.5, [0.35, 0.8, 1], 0.55);
      else if (m === M.ORE) view.light(px, py, 2.5, [1, 0.7, 0.3], 0.3);
      else if (m === M.ICE) view.light(px, py, 2.5, [0.6, 0.85, 1], 0.18);
      else if (m === M.HEART) view.light(px, py, 9, [1, 0.15, 0.2], 0.25 + pulse * 0.45);
    }
    const blink = (G.t % 1.2) < 0.25;
    view.light(w.beacon.x, w.beacon.y, 9, [1, 0.2, 0.15], blink ? 1.1 : 0.15);
    for (const L of w.lamps) view.light(L.x, L.y, 7, [1, 0.8, 0.55], 0.8);
    for (const E of G.ents.values()) if (E.k !== 'boulder') view.light(E.x, E.y, 2.5, E.k === 'shard' ? [0.4, 0.85, 1] : [1, 0.75, 0.35], 0.45);
    const miners = [];
    for (const P of G.players.values()) {
      const s = P.id === net.myId ? (G.dead ? null : { x: B.x, y: B.y - B.lift * 0, f: B.face, a: G.aim, n: G.anim, l: G.lamp, s: G.swing > 0 ? Math.ceil(G.swing / 0.07) : 0 }) : P.s && !P.s.d ? P.s : null;
      if (!s) { if (P.tag) P.tag.hidden = true; continue; }
      miners.push([P, s]);
      const lampX = s.x + s.f * 7, lampY = s.y - 26;
      view.light(s.x, s.y - 14, 3.5, [0.75, 0.75, 0.85], P.id === net.myId ? 0.6 : 0.4);
      if (s.l) view.light(lampX, lampY, 14, [1, 0.9, 0.72], 1.6, [s.a, 0.55]);
    }

    // ---- sprites ----
    for (const E of G.ents.values()) { const K = KIND[E.k]; view.sprite(E.x - K.spr[2] / 2, E.y - K.spr[3] / 2, K.spr); }
    for (const [P, s] of miners) {
      const fr = s.n | 0, flip = s.f < 0, x = s.x - 9, y = s.y - 30 - (P.id === net.myId ? B.lift : 0);
      view.sprite(x, y, [fr * MINER.cw + 3, P.row * MINER.ch + 2, 18, 30], flip);
      // the pickaxe: resting on the shoulder, or swung from up high down to where you aim
      const hx = s.x + s.f * 6, hy = y + 17; let ang;
      if (s.s) { const p = Math.min(1, s.s / 4); ang = s.a - s.f * 1.7 * p; } else ang = -Math.PI / 2 + s.f * 0.75;
      const f = ((Math.round((ang / (Math.PI * 2)) * 16) % 16) + 16) % 16; view.sprite(hx - 10, hy - 10, pickFrame(f));
      if (P.tag) { const p = view.toScreen(s.x, y - 3); P.tag.hidden = false; P.tag.style.left = p.x + 'px'; P.tag.style.top = p.y + 'px'; }
    }
    if (!G.dead) { const i = target(); if (i >= 0) view.sprite((i % W) * TILE, ((i / W) | 0) * TILE, SP.aim); }
    for (const p of G.parts) view.rect(p.x, p.y, p.s, p.s, p.c, p.gl);
    if (G.sayAt) { const S = G.sayAt, P = G.players.get(S.id), s = P && (P.id === net.myId ? B : P.s); const p = view.toScreen(s ? s.x : S.x, (s ? s.y : S.y) - 40); S.el.style.left = (p.x + 40) + 'px'; S.el.style.top = p.y + 'px'; }

    view.render(w, G.t, pulse);
    G.lastDraws = renderer.info.render.calls;

    // ---- HUD ----
    hud.bar('suit', { label: 'Suit', color: '#9dff5a' }).set(G.suit);
    const air = hud.bar('air', { label: 'Air', color: '#8fdcff' }); air.set(B.air); air.el.style.display = B.air < 0.999 ? '' : 'none';
    const depth = Math.max(0, Math.round((B.y / TILE - w.depth0) * 2));
    const html = `ORE <b>${G.team.ore}</b> / ${QUOTA}<br>DEPTH <b>${depth}</b> m${G.team.found || G.team.hits ? `<br><span class="hb">HEART ${'#'.repeat(G.team.hits)}${'-'.repeat(HEART_KICKS - G.team.hits)}</span>` : ''}`;
    if (html !== G._team) { G._team = html; team.innerHTML = html; }
    const nearHeart = hd < 4.5, nearRock = [...G.ents.values()].some(E => E.k === 'boulder' && Math.hypot(E.x - B.x, E.y - B.y + 10) < 26);
    hud.prompt(G.dead ? null : nearHeart ? 'kick' : nearRock ? 'kick' : null, nearHeart ? 'Kick the heart' : 'Kick the boulder');
  };
  G.onSettings = S => { G.shakeOn = S.shake; G.volume = S.volume; if (music) music.volume = 0.22 * S.volume; };
  G.onQuality = () => { };
  G.resize = () => view.resize();
  return G;
}
