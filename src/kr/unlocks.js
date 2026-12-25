// ---------- KICK ROCKS: unlocks (gadgets won from the guardians, kept between descents) ----------
// A gadget is a tool like the eight on the rack and goes on the belt the same way. Each layer's guardian or disaster
// holds one: when the crew beats it or gets past it, the host tells everyone ({ t: 'unlock', k }) and every machine in
// the crew adds it to its own list (kr-unlocks in localStorage), for this descent and every one after. Unlocks widen
// the choice and add no power: a gadget is a different tool, not a better one, and a new player's rack has the same eight.
export const GADGETS = {
  flare: { from: 'crust', by: 'the Queen' },
  pod: { from: 'fungal', by: 'the Broodmother' },
  fork: { from: 'crystal', by: 'the Glass\'s last hall' },
  prod: { from: 'flooded', by: 'the Ferryman' },
  cryo: { from: 'hot', by: 'the Furnace Gate' },
  kit: { from: 'ruins', by: 'the Warden' },
};
export const GADGET_IDS = Object.keys(GADGETS);
export const isGadget = id => typeof id === 'string' && Object.hasOwn(GADGETS, id);
export const gadgetOf = biome => GADGET_IDS.find(id => GADGETS[id].from === biome) || null;
const KEY = 'kr-unlocks';
// what this browser has unlocked, in the table's order (anything else in storage is dropped: it is a stranger's to edit)
export function readUnlocks() { try { const a = JSON.parse(localStorage.getItem(KEY) || '[]'); return Array.isArray(a) ? GADGET_IDS.filter(id => a.includes(id)) : []; } catch (e) { return []; } }
// unlock one; answers true if it was new
export function addUnlock(id) {
  if (!isGadget(id)) return false; const a = readUnlocks(); if (a.includes(id)) return false;
  a.push(id); try { localStorage.setItem(KEY, JSON.stringify(a)); } catch (e) { } return true;
}
