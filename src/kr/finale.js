// ---------- the heart's final fight: three phases, then the kick ----------
// 1 its defences: nerve knots grow on the chamber's wall and hold a sheath of bone round the heart; antibodies pour out of the walls
//   while any knot lives. Anything that hurts a creature hurts a knot, fire most.
// 2 the heart: the sheath falls away and the heart takes harm from anything that hurts a creature, and from a boot. It beats faster
//   the less of it is left, and every third beat it swells and heaves a shockwave through the chamber: a roll goes through it.
// 3 it stops: the crew votes on what the kick is for, and has a while to land the kicks. Miss the window and it starts again.
// The planet's mood (-1 wrath to +1 mercy) sets how hard it fights and which endings are open. The host runs all of it (game.js).
import { CELL, solidPx } from './world.js';

export const FIN = {
  knots: n => 3 + Math.floor(Math.max(1, n) / 3),           // nerve knots: 3 for one or two miners, 5 for seven
  knotHp: n => 6 + Math.max(1, n), fire: 1.5,               // and what each takes; fire (the burner, the cutter, a blast) counts half again
  hp: n => 36 + 10 * Math.max(1, n), kickDmg: 3,            // the heart itself, and what a boot does to it
  wave: m => Math.max(8, Math.min(26, 15 * (1 + 0.5 * m))), // seconds between waves of antibodies (an angry planet sends them faster)
  waveMost: n => 5 + Math.max(1, n),                        // and never more than this many at once
  beat: (m, f) => Math.max(0.7, (1.5 - 0.6 * (1 - f)) * (1 + 0.25 * m)), // seconds a beat, by mood and how much heart is left (f, 1 to 0)
  heaveEvery: 3, warn: 0.7,                                 // every third beat it heaves, after swelling this long
  heave: m => 0.12 * (1 - 0.4 * m), heaveR: 175, shove: 240, // what the shockwave takes off a suit, how far it carries, how hard it throws
  stall: 30, kicks: 5, restart: 0.3,                        // stopped: seconds to land the kicks, how many, and how much of it beats again if they don't
};
// the endings this build has. The last line is always "Kick rocks, bubba"; what it means is here
export const ENDINGS = {
  crack: { name: 'Crack it', line: 'The heart shattered. The crew rode the blast up and out and went home rich, and the planet went dark behind them.' },
  wake: { name: 'Wake it', line: 'The kick did not kill the heart. It woke it. The planet rose out of its sleep and threw the crew back to their stars, gently.' },
  keep: { name: 'Stay and keep it', line: 'The crew stayed to keep it. Years later their lamps are still down there in the dark, and the heart is still beating.' },
  truth: { name: 'Kick it in time', line: 'They kicked with the beat, eleven and one, until the bad one came out right. For the first time in centuries the heart beat clean, and by morning every wreck on the surface had its helm back.' },
  ghosts: { name: 'Ghosts', line: 'Nobody walked out of the heart. Their ghosts kicked it anyway, and it heard them. Up top there is a new wreck now, with a recording on it for the next crew.' },
};
// which endings a planet in this mood offers at the kick: an angry one only the one, otherwise two for the crew to vote between
export const endingsFor = m => m <= -0.3 ? ['crack'] : m >= 0.3 ? ['wake', 'keep'] : ['crack', 'wake'];
// the vote at the kick, if there is one. A crew whose browser has heard every earlier crew's recording (truth) gets a choice nobody
// else sees, against the kindest ending the mood offers
export const finCall = (m, truth = false) => { const e = endingsFor(m); if (truth) return { crack: 'fint1', wake: 'fint2', keep: 'fint3' }[e[e.length - 1]]; return e.length < 2 ? null : e[0] === 'crack' ? 'fin1' : 'fin2'; };
export const finCan = (m, truth = false) => truth ? [endingsFor(m).slice(-1)[0], 'truth'] : endingsFor(m);
// where things grow on the chamber's wall: from the heart's middle (x, y in px) out along each angle (degrees, y down) to the first
// solid grain, then back into the air. The sides and the floor; never the roof, where the drill came through
export const KNOT_AT = [180, 0, 140, 40, 90, 160, 20];
export function wallSpots(w, x, y, angles, back = 8) {
  const out = [];
  for (const a of angles) {
    const ux = Math.cos(a * Math.PI / 180), uy = Math.sin(a * Math.PI / 180);
    for (let d = 44; d < 260; d += 2) if (solidPx(w, x + ux * d, y + uy * d)) { if (d - back > 46) out.push({ x: x + ux * (d - back), y: y + uy * (d - back) }); break; }
  }
  return out;
}
export const SHEATH = [38, 45]; // px from the heart's middle: the ring of bone while the knots hold it
export const sheathCells = (hx, hy, f) => { for (let y = Math.floor((hy - SHEATH[1]) / CELL); y <= Math.ceil((hy + SHEATH[1]) / CELL); y++) for (let x = Math.floor((hx - SHEATH[1]) / CELL); x <= Math.ceil((hx + SHEATH[1]) / CELL); x++) { const d = Math.hypot((x + 0.5) * CELL - hx, (y + 0.5) * CELL - hy); if (d >= SHEATH[0] && d <= SHEATH[1]) f(x, y); } };
