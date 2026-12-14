// ---------- team combos: what two of the crew can do that neither can alone ----------
// A combo is two different miners' work meeting in one place: one sets it up, the other finishes it, and the world
// gives a bonus. Only the host decides one has happened (`combo(k, a, b, x, y)` in game.js: it answers true when a and
// b are two different miners in the crew, and only then is the bonus given), counts it (G.run.combos, in the start
// message and the save) and tells everyone ({ t: 'combo' }). The log book lists them all, so a crew can plan.
//   how: what the two do, for the log book.   bonus: what it is worth.
export const COMBOS = {
  duck: { name: 'Sitting duck', how: 'One sticks a creature in foam. Another hits it while it is stuck.', bonus: 'Double harm for as long as the foam holds' },
  tee: { name: 'Tee-up', how: 'One stuns a creature: a jackhammer, a lance or the quake-stomp. Another boots it.', bonus: 'The boot hits three times as hard and sends it twice as far' },
  swing: { name: 'Swing', how: 'One kicks a boulder. Another hooks it with the grapple inside three seconds.', bonus: 'It comes round half as fast again and hits twice as hard' },
  skeet: { name: 'Skeet', how: 'One throws a charge. Another shoots it with the ore launcher.', bonus: 'It goes off there and then, a third wider' },
  packed: { name: 'Packed charge', how: 'One lays foam. Another sticks a charge on it or beside it.', bonus: 'The foam packs the blast: 40% wider' },
  called: { name: 'Called shot', how: 'One pings with the wrist sonar. Another runs a lance through something the ping shows.', bonus: 'Double harm, through the rock or not' },
};
export const COMBO_IDS = Object.keys(COMBOS);
// a save file, or a message, is checked: only real combos, whole numbers
export const cleanCombos = x => { const o = {}; if (x && typeof x === 'object') for (const k of COMBO_IDS) { const n = Math.round(+x[k]); if (n > 0) o[k] = Math.min(9999, n); } return o; };
