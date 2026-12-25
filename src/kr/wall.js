// ---------- the Wall of Crews: every crew this browser has gone down with, how deep it got, how it ended, its best moment ----------
// Kept in this browser (each miner's own, written when a dig ends) and read back field by field: localStorage is something
// anyone can edit, so nothing on the wall is trusted until it has been cleaned, and the screen escapes all of it.
const KEY = 'kr-wall', MOST = 40, CARDS = 8, CARD_MAX = 64000; // (postcards only on the newest CARDS crews: a browser's storage is about 5 MB)
const str = (v, n) => typeof v === 'string' ? v.replace(/[\u0000-\u001f]/g, ' ').slice(0, n) : '';
export const cleanEntry = e => {
  if (!e || typeof e !== 'object') return null;
  const crew = Array.isArray(e.crew) ? e.crew.slice(0, 7).map(c => ({ name: str(c && c.name, 24), who: str(c && c.who, 12) })).filter(c => c.name) : [];
  const depth = Number.isFinite(e.depth) ? Math.max(0, Math.min(99999, Math.round(e.depth))) : 0;
  const at = /^\d{4}-\d{2}-\d{2}$/.test(e.at) ? e.at : '';
  if (!crew.length) return null; // (a crew of nobody was never a crew)
  return { at, planet: str(e.planet, 60), crew, depth, layer: Number.isInteger(e.layer) ? Math.max(0, Math.min(16, e.layer)) : 0, layers: Number.isInteger(e.layers) ? Math.max(1, Math.min(16, e.layers)) : 1, end: str(e.end, 40), won: !!e.won, deep: Number.isInteger(e.deep) ? Math.max(0, Math.min(3, e.deep)) : 0, best: str(e.best, 140), cards: Array.isArray(e.cards) ? e.cards.slice(-3).filter(c => c && typeof c.u === 'string' && c.u.length < CARD_MAX && /^data:image\/png;base64,[A-Za-z0-9+/=]+$/.test(c.u)).map(c => ({ u: c.u, l: Number.isInteger(c.l) ? Math.max(0, Math.min(16, c.l)) : 0 })) : [] };
};
export function readWall() { try { const a = JSON.parse(localStorage.getItem(KEY) || '[]'); return Array.isArray(a) ? a.map(cleanEntry).filter(Boolean).slice(0, MOST) : []; } catch (e) { return []; } }
export function addToWall(entry) {
  const e = cleanEntry(entry); if (!e) return readWall();
  const all = [e, ...readWall()].slice(0, MOST);
  for (const keep of [CARDS, 1, 0]) { const w = all.map((x, i) => i < keep ? x : { ...x, cards: [] }); try { localStorage.setItem(KEY, JSON.stringify(w)); return w; } catch (x) { } } // (if it will not fit, fewer postcards)
  return all;
}

// the line from the crew's diary the wall remembers them by: the most telling thing that happened, else the last thing
const TELLING = [/landed the last kick/, /ghosts/i, /raised .* from the dead/, /should have died/, /Queen/, /Broodmother/, /glass/i, /combo|together/i, /left .* behind|still outside/, /quaked/];
export function bestMoment(diary) {
  const lines = (Array.isArray(diary) ? diary : []).map(d => typeof d === 'string' ? d : d && d.x).filter(x => typeof x === 'string' && x);
  for (const re of TELLING) { const hit = lines.filter(x => re.test(x)).pop(); if (hit) return hit; }
  return lines[lines.length - 1] || '';
}

// ---------- your old crews come back: the newest crew on the host's wall that lost its Rig lies wrecked in a new descent ----------
// The host picks it as a descent starts (pickPast) and it rides in every start message after that, so every machine
// builds the wreck into the same layer (pastLayer: where that crew went down, never the first, at most the last).
// (without its postcards: nothing draws them, and three pictures rode in every start message and every save)
export const pickPast = wall => { const e = (Array.isArray(wall) ? wall : []).find(e => e && !e.won); return e ? { ...e, cards: [] } : null; };
export const pastLayer = run => run && run.past && run.layers >= 2 ? Math.max(1, Math.min(run.layers - 1, run.past.layer)) : -1;
// what their recorder says, in their own names
export function pastLines(P) {
  const nm = c => c.who ? `${c.who} (${c.name})` : c.name, crew = P.crew, lead = crew[0], last = crew[crew.length - 1];
  const out = [`RIG RECORDER · YOUR OLD CREW${P.at ? ' · ' + P.at : ''}`,
    `Recorder on. ${nm(lead)} here. Our dig was ${P.planet ? P.planet.replace(/:.*/, '') : 'some other rock'}.`,
    `We made it ${P.depth} metres down. Layer ${P.layer + 1} of ${P.layers}. ${P.end || 'The Rig was lost'}.`,
    crew.length > 1 ? `Crew: ${crew.map(nm).join(', ')}.` : 'Just me. Always was.'];
  if (P.best) out.push(`What we'll be remembered for: ${P.best}.`);
  out.push('Same planet or not, it pulls you down the same way. Take what is in the hold. We will not be needing it.');
  if (crew.length > 1) out.push(`${nm(last)}: Tell them we were close.`);
  return out;
}
