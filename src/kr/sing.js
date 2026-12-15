// The drill sings. Every material has its own voice under the Rig's bit (a sound and how high it is played), so the crew can hear
// what the drill is in without looking: dirt grumbles, bedrock groans, ore clanks, flesh squelches. Crystal rings: each pair of rows
// of it is one note of a pentatonic scale, from a short phrase the planet's seed writes for the layer, so drilling down through
// crystal plays the planet's own tune, the same on every machine. A burner on crystal rings the same notes.
import { M, hash } from './world.js';

// the voice of each material under the bit: [sound, playback rate]
export const VOICE = {
  [M.DIRT]: ['mine', 0.8], [M.SOIL]: ['mine', 0.86], [M.SAND]: ['soft', 1.3], [M.GRAVEL]: ['mine', 0.96], [M.ROCK]: ['mine', 0.56], [M.BED]: ['mine', 0.4],
  [M.ORE]: ['metal', 0.72], [M.ICE]: ['glass', 0.8], [M.METAL]: ['metalH', 0.7], [M.ALLOY]: ['metalH', 0.5], [M.SCRAP]: ['metal', 1.1], [M.BRACE]: ['metal', 0.9],
  [M.FOAM]: ['soft', 0.9], [M.FUNGUS]: ['slime', 1.2], [M.ROOT]: ['slime', 0.8], [M.FLESH]: ['slime', 0.55], [M.BONE]: ['punch', 0.9], [M.HEART]: ['slime', 0.4], [M.LAVA]: ['burn', 0.5],
};
const SCALE = [0, 2, 4, 7, 9, 12, 14, 16]; // semitones: a major pentatonic over an octave and a bit
export const PHRASE = 8; // notes in a layer's phrase, played over and over as the drill goes down (a pair of rows a note)
// the playback rate of the note a crystal grain at this row rings, on this planet and layer
export const noteOf = (seed, layer, row) => 2 ** (SCALE[Math.floor(hash(((row >> 1) % PHRASE), layer + 1, (seed | 0) + 177) * SCALE.length)] / 12) * 0.75;
// what the drill sounds like in this material at this row: [sound, rate], or null for nothing (air, water)
export const voiceOf = (m, seed, layer, row) => m === M.CRYST ? ['bell', noteOf(seed, layer, row)] : VOICE[m] || null;
