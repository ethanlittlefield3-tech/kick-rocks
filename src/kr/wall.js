// ---------- the Wall of Crews: every crew this browser has gone down with, how deep it got, how it ended, its best moment ----------
// Kept in this browser (each miner's own, written when a dig ends) and read back field by field: localStorage is something
// anyone can edit, so nothing on the wall is trusted until it has been cleaned, and the screen escapes all of it.
const KEY = 'kr-wall', MOST = 40;
const str = (v, n) => typeof v === 'string' ? v.replace(/[\u0000-\u001f]/g, ' ').slice(0, n) : '';
const cleanEntry = e => {
  if (!e || typeof e !== 'object') return null;
  const crew = Array.isArray(e.crew) ? e.crew.slice(0, 7).map(c => ({ name: str(c && c.name, 24), who: str(c && c.who, 12) })).filter(c => c.name) : [];
  const depth = Number.isFinite(e.depth) ? Math.max(0, Math.min(99999, Math.round(e.depth))) : 0;
  const at = /^\d{4}-\d{2}-\d{2}$/.test(e.at) ? e.at : '';
  if (!crew.length) return null; // (a crew of nobody was never a crew)
  return { at, planet: str(e.planet, 60), crew, depth, layer: Number.isInteger(e.layer) ? Math.max(0, Math.min(16, e.layer)) : 0, layers: Number.isInteger(e.layers) ? Math.max(1, Math.min(16, e.layers)) : 1, end: str(e.end, 40), won: !!e.won, best: str(e.best, 140) };
};
export function readWall() { try { const a = JSON.parse(localStorage.getItem(KEY) || '[]'); return Array.isArray(a) ? a.map(cleanEntry).filter(Boolean).slice(0, MOST) : []; } catch (e) { return []; } }
export function addToWall(entry) { const e = cleanEntry(entry); if (!e) return readWall(); const w = [e, ...readWall()].slice(0, MOST); try { localStorage.setItem(KEY, JSON.stringify(w)); } catch (x) { } return w; }

// the line from the crew's diary the wall remembers them by: the most telling thing that happened, else the last thing
const TELLING = [/landed the last kick/, /ghosts/i, /raised .* from the dead/, /should have died/, /Queen/, /Broodmother/, /glass/i, /combo|together/i, /left .* behind|still outside/, /quaked/];
export function bestMoment(diary) {
  const lines = (Array.isArray(diary) ? diary : []).map(d => typeof d === 'string' ? d : d && d.x).filter(x => typeof x === 'string' && x);
  for (const re of TELLING) { const hit = lines.filter(x => re.test(x)).pop(); if (hit) return hit; }
  return lines[lines.length - 1] || '';
}
