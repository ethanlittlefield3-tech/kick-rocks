// ---------- the hub: the Rig's pixel screen ----------
// Two parts. The strip (always on, top left) is the wrist screen: depth, the five vitals, the hopper, and the top
// of POOP's to-do list. The hub (Tab, the View button, HUB on a phone, or the wall screen on the bridge) is the
// big one: a blueprint with every room green, amber or red, the whole to-do list, and where everyone is.
import { CELL } from './world.js';
import { PLAN, SQ, ROOMS, STATIONS, BIT, todo, roomState, depthFrac, drilling, lit } from './rig.js';

const esc = s => String(s).replace(/[&<>"']/g, c => '&#' + c.charCodeAt(0) + ';');
const el = (html, parent = document.body) => { const t = document.createElement('template'); t.innerHTML = html.trim(); const n = t.content.firstChild; parent.appendChild(n); return n; };
const GAUGES = [['fuel', 'FUEL', '#ffb347', 0], ['heat', 'HEAT', '#ff5a4a', 1], ['cool', 'COOL', '#8fdcff', 0], ['air', 'AIR', '#c8f0ff', 0], ['hull', 'HULL', '#9dff5a', 0]];
const THR = ['OFF', 'SLOW', 'FULL'];
const PX = 4; // one plan square on the blueprint

export function createHub({ say = t => t } = {}) {
  const strip = el(`<div class="kr-strip" hidden><div class="kr-depth"></div><div class="kr-gs">${GAUGES.map(([k, l, c]) => `<div class="kr-g" data-k="${k}" style="--c:${c}"><span>${l}</span><i><u></u></i></div>`).join('')}</div><div class="kr-hop"></div><div class="kr-todo"></div></div>`);
  const hub = el(`<div class="kr-hub" hidden><div class="kr-hub-in"><div class="kr-hub-h">RIG HUB <small>Primary Onboard Operations Processor</small></div><div class="kr-hub-b"><canvas class="kr-bp" width="${PLAN[0].length * PX + 16}" height="${PLAN.length * PX + 28}"></canvas><div class="kr-hub-r"><div class="kr-vit"></div><p class="kr-story"></p><div class="kr-hub-t">POOP'S TO-DO LIST</div><ol class="kr-list"></ol><div class="kr-hub-t">CREW</div><div class="kr-crew"></div></div></div></div></div>`);
  const $ = (root, q) => root.querySelector(q);
  const depthEl = $(strip, '.kr-depth'), hopEl = $(strip, '.kr-hop'), todoEl = $(strip, '.kr-todo'), bars = {}; for (const g of strip.querySelectorAll('.kr-g')) bars[g.dataset.k] = g;
  const vit = $(hub, '.kr-vit'), story = $(hub, '.kr-story'), list = $(hub, '.kr-list'), crewEl = $(hub, '.kr-crew'), cv = $(hub, '.kr-bp'), c2 = cv.getContext('2d');
  const H = { open: false, list: [] }; let acc = 1, cache = {};
  const set = (node, key, html) => { if (cache[key] !== html) { cache[key] = html; node.innerHTML = html; } };
  H.show = on => { strip.hidden = !on; if (!on) { hub.hidden = true; H.open = false; } };
  H.toggle = (on = !H.open) => { H.open = on; hub.hidden = !on; acc = 1; };

  // info: { t, pack, packMax, crew: [{ name, who (which of the seven), color, x, y, air, suit, dead, me, where }],
  //   story: { pulse (the planet's mood, a word), step (0 to 4), read (the geologist's skill: the number behind the word), logs, logN,
  //   signal (the way to the nearest recorder not yet played), here } }
  H.update = (R, info, dt) => {
    acc += dt; if (acc < 0.16) return; acc = 0;
    const L = H.list = todo(R), top = L[0];
    const d0 = info.depth0 || 0, m = d0 + Math.round((R.cy - R.cy0) * 0.5), total = d0 + Math.round((R.stopCy - R.cy0) * 0.5); // metres, counting the layers above
    set(depthEl, 'depth', `${info.layer || ''}DEPTH <b>${m}</b> / ${total} m <i><u style="width:${(depthFrac(R) * 100).toFixed(1)}%"></u></i> <em class="t${R.thr}">${R.dead ? 'SCRAP' : R.drop > 0 ? 'DROP ' + Math.ceil(R.drop) : R.done ? (R.last ? 'THROUGH' : 'FLOOR') : R.jam ? 'JAMMED' : R.scram ? 'TOO HOT' : THR[R.thr]}</em>`);
    for (const [k, , , high] of GAUGES) { const v = Math.max(0, Math.min(1, R[k])), b = bars[k], w = Math.round(v * 100); if (b._w !== w) { b._w = w; b.querySelector('u').style.width = w + '%'; b.classList.toggle('warn', high ? v > 0.72 : v < 0.25); b.classList.toggle('bad', high ? v > 0.88 : v < 0.1); } }
    set(hopEl, 'hop', `HOPPER <b>${R.ore}</b> ore · PACK <b>${info.pack}</b>/${info.packMax}${R.shards ? ` · SHARDS <b>${R.shards}</b>` : ''}`);
    set(todoEl, 'todo', top ? `<span class="s${top.sev}">${top.sev >= 3 ? '!!' : top.sev === 2 ? '!' : '&gt;'} ${esc(say(top.text))}</span>${L.length > 1 ? ` <small>+${L.length - 1}</small>` : ''}` : '<span class="s0">All good. Keep digging.</span>');
    if (!H.open) return;
    set(vit, 'vit', GAUGES.map(([k, l, c, high]) => { const v = Math.max(0, Math.min(1, R[k])); return `<div class="kr-g big${(high ? v > 0.72 : v < 0.25) ? ' warn' : ''}${(high ? v > 0.88 : v < 0.1) ? ' bad' : ''}" style="--c:${c}"><span>${l}</span><i><u style="width:${Math.round(v * 100)}%"></u></i><b>${Math.round(v * 100)}</b></div>`; }).join('') + `<p>THROTTLE <b>${THR[R.thr]}</b> · HOPPER <b>${R.ore}</b> ore · LIGHTS <b>${lit(R) ? 'ON' : 'OFF'}</b> · DRILL <b>${R.done ? 'THROUGH' : R.jam ? 'JAMMED' : R.scram ? 'SHUT DOWN' : drilling(R) ? 'TURNING' : 'STOPPED'}</b></p>`);
    if (info.story) { const q = info.story; set(story, 'story', `PULSE <b class="m${q.step}">${q.pulse}</b>${q.read ? ` <small>${esc(q.read)}</small>` : ''} · RECORDINGS <b>${q.logs}</b> of ${q.logN}${q.signal ? ` · SIGNAL <b>${esc(q.signal)}</b>` : q.here ? ' · no more signals in this layer' : ''}`); }
    set(list, 'list', L.length ? L.map(x => `<li class="s${x.sev}">${esc(say(x.text))}</li>`).join('') : '<li class="s0">Nothing. Suspicious.</li>');
    set(crewEl, 'crew', info.crew.map(p => `<div${p.dead ? ' class="dead"' : ''}><i style="background:#${p.color.toString(16).padStart(6, '0')}"></i><span>${esc(p.name)}${p.me ? ' (you)' : ''}${p.who ? ` <small>${esc(p.who)}</small>` : ''}</span><em>${p.dead ? 'DOWN' : esc(p.where)}</em><b class="${p.air < 0.3 ? 'bad' : ''}">AIR ${Math.round(p.air * 100)}</b><b class="${p.suit < 0.3 ? 'bad' : ''}">SUIT ${Math.round(p.suit * 100)}</b></div>`).join(''));
    // ---- the blueprint ----
    const blink = Math.floor(info.t * 3) & 1, ox = 8, oy = 6, W = cv.width, Hh = cv.height;
    c2.fillStyle = '#06100b'; c2.fillRect(0, 0, W, Hh);
    const state = {}; for (const room of ROOMS) state[room.id] = roomState(R, room.id);
    const roomOf = (k, j) => { for (const room of ROOMS) { const [a, b, c, d] = room.r; if (j >= a && j < b && k >= c && k < d) return room.id; } return null; };
    for (let j = 0; j < PLAN.length; j++) for (let k = 0; k < PLAN[j].length; k++) {
      const ch = PLAN[j][k]; let col;
      if (ch === '#') col = '#3d6b52'; else if (ch === 'D') col = '#d9a520';
      else { const s = state[roomOf(k, j)] || 0; col = s === 2 ? (blink ? '#5a1512' : '#32100e') : s === 1 ? '#3d3310' : '#0e2a1b'; }
      c2.fillStyle = col; c2.fillRect(ox + k * PX, oy + j * PX, PX, PX);
    }
    // the drill head
    c2.fillStyle = drilling(R) ? (blink ? '#c8d0d8' : '#7b8590') : '#4a5560'; for (let k = 0; k < PLAN[0].length; k += 2) { c2.fillRect(ox + k * PX + 1, oy + PLAN.length * PX, PX * 2 - 2, 3 + ((k / 2 + (drilling(R) ? blink : 0)) & 1) * 3); }
    // stations: a dot each, flashing when the to-do list points at it
    const want = new Set(L.map(x => x.where));
    for (const [id, s] of Object.entries(STATIONS)) { const x = ox + s.x / (SQ * CELL) * PX, y = oy + s.y / (SQ * CELL) * PX - 3; c2.fillStyle = want.has(id) ? (blink ? '#ffe14a' : '#7a6a10') : '#5fd08a'; c2.fillRect(Math.round(x) - 1, Math.round(y) - 1, 3, 3); }
    for (const b of R.breaches) { c2.fillStyle = blink ? '#ff4a3a' : '#ffd0c0'; c2.fillRect(b[1] < 0 ? ox - 2 : ox + PLAN[0].length * PX - 2, oy + b[2] / (SQ * CELL) * PX - 2, 4, 4); }
    // the crew: a dot each; off the edge of the plan, an arrow toward them
    for (const p of info.crew) {
      if (p.dead) continue; let x = ox + (p.x - R.cx * CELL) / (SQ * CELL) * PX, y = oy + (p.y - 12 - R.cy * CELL) / (SQ * CELL) * PX;
      x = Math.max(1, Math.min(W - 3, x)); y = Math.max(1, Math.min(Hh - 3, y));
      c2.fillStyle = '#000'; c2.fillRect(Math.round(x) - 2, Math.round(y) - 2, 5, 5); c2.fillStyle = '#' + p.color.toString(16).padStart(6, '0'); c2.fillRect(Math.round(x) - 1, Math.round(y) - 1, 3, 3);
      if (p.me && blink) { c2.fillStyle = '#fff'; c2.fillRect(Math.round(x), Math.round(y), 1, 1); }
    }
  };
  H.bit = BIT;
  return H;
}
