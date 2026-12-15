// ---------- saving a descent ----------
// After every camp night the host's browser keeps the descent: the planet's seed, which layer comes next, the Rig's
// numbers, what the last meal did, how deep the crew is and each miner's running tally (by the name they play under).
// The host can also keep it as a file and load it on another machine: whoever holds the file can host next time.
// The story rides along: the planet's mood, the recordings found, and what the crew's last vote did to the layer below.
// So do each character's skills and the points they have left to spend.
import { cleanMod, cleanLogs, cleanDiary, cleanFlags } from './story.js';
import { cleanSkills } from './skills.js';
import { cleanDeep } from './deeper.js';
import { cleanMastery } from './mastery.js';
import { cleanCombos } from './combos.js';
import { cleanRelics } from './relics.js';
import { cleanEntry } from './wall.js';
const KEY = 'kr-save', V = 1;
const num = v => typeof v === 'number' && isFinite(v);

// is this a save this build can load? Answers the save, or null
export function check(S) {
  if (!S || typeof S !== 'object' || S.v !== V || S.game !== 'kick-rocks') return null;
  if (!num(S.seed) || !num(S.layer) || !num(S.layers) || S.layer < 1 || S.layer >= S.layers || S.layers > 16) return null;
  if (!S.rig || typeof S.rig !== 'object') return null;
  return {
    v: V, game: 'kick-rocks', at: num(S.at) ? S.at : 0, seed: S.seed >>> 0, layer: S.layer | 0, layers: S.layers | 0,
    depth: num(S.depth) ? Math.max(0, Math.round(S.depth)) : 0, buff: typeof S.buff === 'string' ? S.buff.slice(0, 16) : '',
    rig: Object.fromEntries(Object.entries(S.rig).filter(([k, v]) => /^[a-z]{1,10}$/i.test(k) && num(v)).slice(0, 24)),
    tally: S.tally && typeof S.tally === 'object' ? Object.fromEntries(Object.entries(S.tally).slice(0, 32).map(([n, t]) => [String(n).slice(0, 16), Object.fromEntries(Object.entries(t || {}).filter(([, v]) => num(v)).slice(0, 12))])) : {},
    hits: num(S.hits) ? S.hits : 0,
    mood: num(S.mood) ? Math.max(-1, Math.min(1, S.mood)) : 0, logs: cleanLogs(S.logs), mod: cleanMod(S.mod), diary: cleanDiary(S.diary), flags: cleanFlags(S.flags), deep: cleanDeep(S.deep), sk: cleanSkills(S.sk), ms: cleanMastery(S.ms), combos: cleanCombos(S.combos), rl: cleanRelics(S.rl), past: cleanEntry(S.past),
  };
}
export const makeSave = S => ({ v: V, game: 'kick-rocks', at: Date.now(), ...S });
export function writeSave(S) { try { localStorage.setItem(KEY, JSON.stringify(S)); return true; } catch (e) { return false; } }
export function readSave() { try { return check(JSON.parse(localStorage.getItem(KEY) || 'null')); } catch (e) { return null; } }
export function clearSave() { try { localStorage.removeItem(KEY); } catch (e) { } }

// the save as a file the host keeps
export function downloadSave(S) {
  const a = document.createElement('a'), url = URL.createObjectURL(new Blob([JSON.stringify(S)], { type: 'application/json' }));
  a.href = url; a.download = `kick-rocks-layer-${S.layer + 1}.json`; document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(url), 2000);
}
// a save file the host picked: answers the save, or null if it isn't one
export async function loadFile(file) { try { if (!file || file.size > 200000) return null; return check(JSON.parse(await file.text())); } catch (e) { return null; } }

const ago = at => { const m = Math.round((Date.now() - at) / 60000); return !at ? '' : m < 1 ? 'just now' : m < 60 ? `${m} min ago` : m < 1440 ? `${Math.round(m / 60)} h ago` : `${Math.round(m / 1440)} days ago`; };
export const describe = S => `Layer ${S.layer + 1} of ${S.layers} · ${S.depth} m down${S.at ? ' · saved ' + ago(S.at) : ''}`;
