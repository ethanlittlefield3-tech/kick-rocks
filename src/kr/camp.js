// ---------- camp night: the break between two layers ----------
// The Rig has stopped and the crew is in the galley. POOP reads the layer back to them, everyone votes on dinner (it
// changes the next layer a little), anyone can say something, the host's browser saves the descent, and when the crew
// is ready the host drills on. The host owns all of it and sends the state whole; this file is only the screen.
import { crewById } from './crew.js';
import { MINER } from './art.js';

// dinner: what it does all through the next layer. dig: the burner's heat, armor: suit damage, air: tank size, pack: pack size
export const MEALS = {
  chili: { name: 'Hopper chili', does: 'Burners burn a quarter hotter', dig: 1.25 },
  icecream: { name: 'Coolant ice cream', does: 'Suits take a quarter less damage', armor: 0.75 },
  stew: { name: 'Mystery stew', does: 'A suit tank lasts 40% longer', air: 1.4 },
  rations: { name: 'Double rations', does: 'Packs hold two more chunks', pack: 2 },
};
export const mealOf = id => MEALS[id] || {};
// things a miner can say at the table
export const TOASTS = [
  'To the Lucky Strike. She was a shitbox, and she was ours.',
  'Next layer, somebody else carries the ore.',
  'I am not dying down here. Again.',
  'Whatever is beating down there, I am going to kick it.',
  'Pass the salt. And the dynamite.',
  'Same time tomorrow, you beautiful idiots.',
];

const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const hex = c => '#' + (c >>> 0).toString(16).padStart(6, '0').slice(-6);
const SW = 256, SH = 88;

// o: { net, input, pix (the sprite sheet's pixels), rowOf(color), say(text): the language switch, on: { vote(i), ready(on), toast(i), go(), keep() }, quick }
export function createCamp(o) {
  let root = null, S = null, shown = 0, t0 = 0, raf = 0, talkT = -9, talker = null, lastSaid = 0;
  const cache = new Map();
  // a miner out of the sprite sheet, as a little canvas (the sheet keeps heights in alpha, so that is squared off here)
  function miner(row) {
    if (cache.has(row)) return cache.get(row);
    const cv = document.createElement('canvas'); cv.width = MINER.w; cv.height = MINER.h; const g = cv.getContext('2d'), im = g.createImageData(MINER.w, MINER.h), W = 512;
    if (o.pix) for (let y = 0; y < MINER.h; y++) for (let x = 0; x < MINER.w; x++) { const s = ((row * MINER.ch + 2 + y) * W + 3 + x) * 4, d = (y * MINER.w + x) * 4, a = o.pix[s + 3]; if (!a) continue; const k = a >= 191 ? 1.15 : 0.72 + (a / 178) * 0.42; im.data[d] = Math.min(255, o.pix[s] * k); im.data[d + 1] = Math.min(255, o.pix[s + 1] * k); im.data[d + 2] = Math.min(255, o.pix[s + 2] * k); im.data[d + 3] = 255; }
    g.putImageData(im, 0, 0); cache.set(row, cv); return cv;
  }
  // the galley, drawn small and scaled up with hard pixels
  function scene(g, t) {
    const R = (x, y, w, h, c) => { g.fillStyle = c; g.fillRect(x, y, w, h); };
    R(0, 0, SW, SH, '#12151a');
    for (let x = 0; x < SW; x += 32) { R(x + 1, 3, 30, 60, '#1a1e25'); R(x, 3, 1, 60, '#0b0d10'); R(x + 1, 3, 30, 1, '#232832'); for (const y of [6, 59]) { R(x + 3, y, 1, 1, '#333a46'); R(x + 28, y, 1, 1, '#333a46'); } }
    R(0, 10, SW, 3, '#3a404a'); R(0, 10, SW, 1, '#5a6270'); for (let x = 14; x < SW; x += 44) { R(x, 8, 3, 7, '#262b33'); R(x, 8, 3, 1, '#4a515d'); }
    R(0, 63, SW, 2, '#2a2f38'); R(0, 65, SW, 23, '#0b0c0f'); for (let x = 0; x < SW; x += 6) R(x, 67, 1, 21, '#15181d'); R(0, 65, SW, 1, '#1d2128');
    // POOP's wall screen
    R(12, 20, 44, 28, '#2b3038'); R(14, 22, 40, 24, '#06120b'); const on = Math.floor(t * 2) % 2;
    g.fillStyle = '#58e08a'; for (const [x, y, w] of [[17, 25, 22], [17, 29, 30], [17, 33, 14], [17, 37, 26]]) g.fillRect(x, y, w, 1); if (on) g.fillRect(17, 41, 3, 2); R(30, 48, 8, 2, '#2b3038');
    // a shelf of tins
    R(74, 30, 46, 2, '#3a404a'); for (let k = 0; k < 6; k++) { R(77 + k * 7, 23 + (k % 3 === 1 ? 2 : 0), 5, 7 - (k % 3 === 1 ? 2 : 0), ['#8a3b32', '#b8a25a', '#48708a', '#8a8f98', '#6a8a48', '#8a3b32'][k]); R(77 + k * 7, 25 + (k % 3 === 1 ? 2 : 0), 5, 1, '#e9e1c9'); }
    // the stove and the pot, and its steam
    R(200, 44, 36, 21, '#2b3038'); R(200, 44, 36, 1, '#4a515d'); R(204, 50, 12, 8, '#0b0c0f'); R(206, 53, 8, 4, Math.floor(t * 6) % 2 ? '#ff8a3a' : '#ffb04a'); R(222, 50, 9, 2, '#16191e'); R(222, 54, 9, 2, '#16191e');
    R(208, 34, 20, 10, '#555c68'); R(208, 34, 20, 1, '#7d8592'); R(206, 36, 2, 3, '#555c68'); R(228, 36, 2, 3, '#555c68'); R(210, 33, 16, 1, '#8a3b32');
    for (let k = 0; k < 5; k++) { const p = (t * 0.35 + k * 0.2) % 1, x = 214 + Math.sin(k * 2.1 + t * 1.3) * 3 + k * 1.4, y = 32 - p * 20; g.fillStyle = `rgba(220,226,235,${0.34 * (1 - p)})`; g.fillRect(Math.round(x), Math.round(y), 2 + (p > 0.5 ? 1 : 0), 2); }
    // the lamp over the table, swinging a little
    const lx = 128 + Math.sin(t * 0.9) * 2.5; g.strokeStyle = '#3a404a'; g.lineWidth = 1; g.beginPath(); g.moveTo(128.5, 13); g.lineTo(lx + 0.5, 24); g.stroke();
    R(Math.round(lx) - 5, 24, 11, 3, '#4a515d'); R(Math.round(lx) - 3, 27, 7, 2, '#fff2c4');
    // the crew, along the far side of the table
    const crew = S ? S.crew : [], n = crew.length, span = Math.min(150, 26 * n), x0 = 128 - span / 2;
    crew.forEach((c, i) => {
      const x = Math.round(x0 + (n > 1 ? span * i / (n - 1) : span / 2) - 9), hop = talker === c.id && t - talkT < 0.5 ? -2 : 0, nod = Math.floor(t * 0.8 + i * 1.7) % 7 === 0 ? 1 : 0;
      g.drawImage(miner(o.rowOf(c.color)), x, 33 + hop + nod);
      if (S.ready && S.ready.includes(c.id)) { R(x + 7, 28 + hop, 4, 1, '#9dff5a'); R(x + 8, 27 + hop, 2, 3, '#9dff5a'); }
    });
    // the table, the mugs and bowls on it, the bench this side
    R(40, 52, 176, 4, '#6a4a32'); R(40, 52, 176, 1, '#8a6444'); R(40, 56, 176, 1, '#3a2a1e'); for (const x of [48, 204]) R(x, 57, 4, 9, '#3a2a1e');
    crew.forEach((c, i) => { const x = Math.round(x0 + (n > 1 ? span * i / (n - 1) : span / 2)); R(x - 6, 49, 5, 3, '#c9ced4'); R(x - 6, 49, 5, 1, '#e9eef4'); R(x + 3, 48, 3, 4, '#8a8f98'); R(x + 6, 49, 1, 2, '#8a8f98'); });
    R(52, 66, 152, 3, '#4a3626'); R(52, 66, 152, 1, '#6a4a32');
    // warm light under the lamp, dark at the edges
    let gr = g.createRadialGradient(lx, 30, 4, lx, 44, 120); gr.addColorStop(0, 'rgba(255,214,140,0.30)'); gr.addColorStop(0.5, 'rgba(255,170,90,0.08)'); gr.addColorStop(1, 'rgba(0,0,0,0)');
    g.globalCompositeOperation = 'lighter'; g.fillStyle = gr; g.fillRect(0, 0, SW, SH); g.globalCompositeOperation = 'source-over';
    gr = g.createRadialGradient(128, 40, 60, 128, 44, 170); gr.addColorStop(0, 'rgba(0,0,0,0)'); gr.addColorStop(1, 'rgba(0,0,0,0.62)'); g.fillStyle = gr; g.fillRect(0, 0, SW, SH);
  }
  const $ = q => root.querySelector(q);
  function build() {
    root = document.createElement('div'); root.className = 'kr-camp'; root.id = 'kr-camp';
    root.innerHTML = `<div class="kr-camp-in">
      <div class="kr-camp-head"><b>CAMP NIGHT</b><span class="kr-camp-where"></span><i class="kr-camp-saved"></i></div>
      <canvas class="kr-camp-scene" width="${SW}" height="${SH}"></canvas>
      <div class="kr-camp-cols">
        <div class="kr-camp-left"><div class="kr-camp-talk" aria-live="polite"></div><div class="kr-cv"></div></div>
        <div class="kr-camp-side">
          <h4>Dinner <small>most votes wins, and lasts the next layer</small></h4><div class="kr-meals"></div>
          <h4>Say something</h4><div class="kr-toasts"></div>
          <div class="kr-camp-row"><button class="kr-ready" data-default></button><button class="nk-main kr-go">Drill on</button></div>
          <div class="kr-camp-foot"><span class="kr-camp-who"></span><button class="kr-skbtn"></button><button class="kr-keep">Keep a save file</button></div>
        </div>
      </div></div>`;
    root.addEventListener('click', e => {
      const b = e.target.closest('button'); if (!b || b.disabled) return;
      if (b.dataset.cv !== undefined) o.on.cvote(+b.dataset.cv); else if (b.dataset.meal !== undefined) o.on.vote(+b.dataset.meal); else if (b.dataset.toast !== undefined) o.on.toast(+b.dataset.toast);
      else if (b.classList.contains('kr-ready')) o.on.ready(!(S.ready || []).includes(o.net.myId)); else if (b.classList.contains('kr-go')) o.on.go(); else if (b.classList.contains('kr-keep')) o.on.keep(); else if (b.classList.contains('kr-skbtn')) o.on.skills && o.on.skills();
    });
    document.body.appendChild(root);
    const g = $('.kr-camp-scene').getContext('2d'); g.imageSmoothingEnabled = false;
    const tick = now => { if (!root) return; raf = requestAnimationFrame(tick); const t = (now - t0) / 1000; scene(g, t); reveal(t); };
    t0 = performance.now(); raf = requestAnimationFrame(tick);
  }
  // POOP's lines come one at a time; what the crew says shows as soon as it's said
  function reveal(t) {
    const want = o.quick ? S.lines.length : Math.min(S.lines.length, 1 + Math.floor(t / 2.4));
    const box = $('.kr-camp-talk'); let added = false;
    while (shown < want) { const L = S.lines[shown++]; line(box, 'POOP', null, o.say(L), true); added = true; }
    while (lastSaid < S.said.length) { const q = S.said[lastSaid++], c = S.crew.find(c => c.id === q.id); if (!c) continue; line(box, c.who ? `${crewById(c.who).name} (${c.name})` : c.name, c.color, o.say(TOASTS[q.i] || ''), false); talker = c.id; talkT = t; added = true; }
    if (added) box.scrollTop = box.scrollHeight;
  }
  function line(box, who, color, text, poop) { const p = document.createElement('p'); p.className = poop ? 'poop' : ''; p.innerHTML = `<b${color != null ? ` style="color:${hex(color)}"` : ''}>${esc(who)}:</b> ${esc(text)}`; box.appendChild(p); }
  function paint() {
    const me = o.net.myId, host = o.net.host, votes = S.votes || {}, ready = S.ready || [], mine = votes[me];
    $('.kr-camp-where').textContent = `${S.name} is behind you · ${S.depth} m down · next: ${S.next} (layer ${S.layer + 2} of ${S.layers})${S.pulse ? ' · the planet is ' + S.pulse.toLowerCase() : ''}${S.planet ? ' · ' + S.planet : ''}`;
    $('.kr-camp-saved').textContent = S.saved ? 'Saved on the host’s machine' : 'Not saved';
    // the crew's vote: two ways to go, a dot for every hand up, a star on the foreman's (it breaks a tie)
    const V = S.vote, cv = S.cv || {}, fore = S.crew.find(c => c.id === S.fore);
    put($('.kr-cv'), !V ? '' : `<h4>Crew vote: ${esc(V.title)} <small>most hands wins${fore ? `, ${esc(fore.who ? crewById(fore.who).name : fore.name)} breaks a tie` : ''}</small></h4><p>${esc(o.say(V.text))}</p><div class="kr-cv-o">` + V.opts.map((q, i) => { const who = S.crew.filter(c => cv[c.id] === i); return `<button data-cv="${i}" class="${cv[me] === i ? 'on' : ''}"><b>${esc(q.name)}</b><small>${esc(o.say(q.does))}</small><span>${who.map(c => `<i style="background:${hex(c.color)}"${c.id === S.fore ? ' class="f"' : ''}></i>`).join('')}</span></button>`; }).join('') + '</div>');
    put($('.kr-meals'), S.meals.map((id, i) => { const M = mealOf(id), who = S.crew.filter(c => votes[c.id] === i); return `<button data-meal="${i}" class="${mine === i ? 'on' : ''}"><b>${esc(M.name)}</b><small>${esc(M.does)}</small><span>${who.map(c => `<i style="background:${hex(c.color)}"></i>`).join('')}</span></button>`; }).join(''));
    const used = S.said.filter(q => q.id === me).length;
    put($('.kr-toasts'), TOASTS.map((tx, i) => `<button data-toast="${i}"${used >= 2 ? ' disabled' : ''}>${esc(o.say(tx))}</button>`).join(''));
    const rb = $('.kr-ready'); rb.textContent = ready.includes(me) ? 'Not ready' : 'Ready'; rb.classList.toggle('on', ready.includes(me));
    $('.kr-go').hidden = !host; $('.kr-keep').hidden = !host;
    $('.kr-camp-who').textContent = `${ready.length} of ${S.crew.length} ready` + (host ? '' : ' · the host drills on');
    const pts = o.points ? o.points() : 0, sb = $('.kr-skbtn'); sb.textContent = pts ? `Skills: ${pts} point${pts === 1 ? '' : 's'} to spend` : 'Skills'; sb.classList.toggle('on', pts > 0);
    // (busy: the skills screen is open on top, and the buttons are its. Only when the menu is not the table's already: handing it over again forgets which button a controller stands on)
    if (o.input && !(o.busy && o.busy()) && o.input._menu !== root) o.input.menu(root);
  }
  // Somebody votes, toasts or readies up all the time, and every change is painted. A button stays the same element and
  // only what changed in it is written: built anew each time, a controller's ring jumped back to Ready (so A pressed
  // Ready, not the dinner it stood on) and a finger already down on a button lost its tap.
  function put(box, html) { if (box._h === html) return; box._h = html; const t = box.cloneNode(false); t.innerHTML = html; same(box, t); }
  function same(a, b) {
    const n = a.children.length; let fit = n > 0 && n === b.children.length; for (let i = 0; fit && i < n; i++) fit = a.children[i].tagName === b.children[i].tagName;
    if (!fit) { if (a.innerHTML !== b.innerHTML) a.innerHTML = b.innerHTML; return; }
    for (let i = 0; i < n; i++) {
      const x = a.children[i], y = b.children[i], foc = x.classList.contains('nk-foc');
      for (const at of [...x.attributes]) if (!y.hasAttribute(at.name)) x.removeAttribute(at.name);
      for (const at of [...y.attributes]) if (x.getAttribute(at.name) !== at.value) x.setAttribute(at.name, at.value);
      if (foc) x.classList.add('nk-foc'); same(x, y);
    }
  }
  return {
    get open() { return !!root; }, get state() { return S; },
    show(state) { const fresh = !root; S = state; if (fresh) { shown = 0; lastSaid = 0; build(); } paint(); },
    focus() { if (root && o.input) o.input.menu(root); }, repaint() { if (root) paint(); },
    close() { if (!root) return; if (o.snap && S) { try { o.snap($('.kr-camp-scene').toDataURL('image/png'), S.layer); } catch (e) { } } cancelAnimationFrame(raf); root.remove(); root = null; S = null; cache.clear(); if (o.input) o.input.menu(null); },
  };
}

// what POOP makes of the layer: rows are [{ name, s: that layer's stats }]. Answers lines of text
export function banter({ name, depth, rows, left, lever, hull, n, mood = 2, logs = 0, logN = 12, vote = null, diary = [] }) {
  const L = [], sum = k => rows.reduce((a, r) => a + (r.s[k] || 0), 0), top = k => rows.reduce((a, r) => (r.s[k] || 0) > (a ? a.s[k] || 0 : 0) ? r : a, null);
  const deaths = sum('deaths'), ore = sum('ore'), pick = a => a[Math.floor(Math.random() * a.length)];
  L.push(pick([`${name} is behind us. ${depth} metres of rock, ${ore} ore through the hopper, ${deaths} dead ${deaths === 1 ? 'miner' : 'miners'}. I have seen worse. Not often.`, `That was ${name}. ${depth} metres down and the hull is at ${Math.round(hull * 100)} percent. Sit. Eat. Try not to bleed on the table.`]));
  const d = top('deaths'); if (d && d.s.deaths > 1) L.push(pick([`${d.name} died ${d.s.deaths} times. The suit printer has filed a complaint.`, `${d.name}: ${d.s.deaths} deaths. I am running out of ${d.name}.`])); else if (!deaths) L.push('Nobody died. I checked twice. Suspicious.');
  const h = top('ore'); if (h && h.s.ore > 0 && n > 1) L.push(pick([`${h.name} hauled ${h.s.ore} ore. The rest of you: that is what arms are for.`, `${h.name} fed me ${h.s.ore} ore. ${h.name} eats first.`]));
  const b = top('built'); if (b && b.s.built > 0) L.push(pick([`${b.name} built ${b.s.built} ${b.s.built === 1 ? 'thing' : 'things'} on a planet that eats ships. Optimist.`, `${b.name} put up ${b.s.built} ${b.s.built === 1 ? 'piece' : 'pieces'} of scaffolding. It was almost civilised down there.`]));
  const k = top('kills'); if (k && k.s.kills > 0) L.push(pick([`${k.name} killed ${k.s.kills} of the locals. They will remember that.`, `${k.name}: ${k.s.kills} kills. Wash before you sit down.`]));
  const f = top('fixes'); if (f && f.s.fixes > 2) L.push(`${f.name} fixed ${f.s.fixes} things I broke. We do not talk about who broke them.`);
  if (left && left.length) L.push(pick([`${left.join(' and ')} missed the drop. We scraped what we could off the hull.`, `${lever || 'Somebody'} pulled the lever with ${left.join(' and ')} still outside. Cold. I liked it.`]));
  L.push(['The pulse is fast and hard. It is furious with us, and everything down there is coming for the drill. Proud of yourselves?', 'The pulse is quick. It is angry. That is what the blasting and the killing bought us.', 'The pulse is steady. It is watching us. It has not made its mind up.', 'The pulse has slowed right down. It is calm. I did not know you lot had "gentle" in you.', 'The pulse is slow and soft. I think it is curious about us. I do not like being interesting.'][mood] || 'Something down there is beating.');
  if (diary.length) { const a = pick(diary), b = pick(diary); L.push(pick([`I keep a diary. Today's page: "${a}."${b !== a ? ` And: "${b}."` : ''} I am not making this up.`, `For the record, and I do keep one: "${a}."${b !== a ? ` Also: "${b}."` : ''}`])); }
  if (logs) L.push(pick([`You have dug up ${logs} of the ${logN} recordings the earlier crews left. Read them in the log book. I have. I did not sleep.`, `${logs} of ${logN} recordings found. Every one is a crew that sat where you are sitting.`]));
  if (vote) L.push(`One thing to settle before we drop. ${vote.text} ${vote.opts[0].name}, or ${vote.opts[1].name.toLowerCase()}? Hands up.`);
  L.push('Vote, pick your dinner, say your piece, and tell me when you are ready. We drill at dawn. There is no dawn.');
  return L;
}
