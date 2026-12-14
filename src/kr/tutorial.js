// ---------- the team tutorial: POOP's briefing and the first shift ----------
// The briefing is a few pages POOP reads to a miner the first time their browser plays (and from the pause menu any
// time): what happened, what the job is, how the Rig stays alive, how to play on whatever they hold, what gets better.
// The first shift is a list of jobs on the first layer that the whole crew works through together: anyone can tick
// anything, the host keeps the list (G.run.tut, a number with a bit for each job) and, when every job is done, hands
// each of the seven a skill point. Nothing here is a rule of the game: it only watches what the crew already does.

// the jobs, in the order they are shown. `n` is how many times it must happen (the burner counts ticks on rock)
export const JOBS = [
  { id: 'burn', n: 30, text: g => `Burn into the rock: hold ${g('dig')}` },
  { id: 'tool', n: 1, text: g => `Switch tools with ${g('swap')} and use the other one` },
  { id: 'chute', n: 1, text: g => `Tip your pack into the ore chute (airlock, ${g('use')})` },
  { id: 'stoke', n: 1, text: g => `Feed ore to the reactor (${g('use')} at the reactor)` },
  { id: 'go', n: 1, text: g => `Start the drill: the throttle on the bridge` },
  { id: 'build', n: 1, text: g => `Build something with ${g('build')}: a ladder, a lamp, a brace` },
  { id: 'hub', n: 1, text: g => `Look at the hub (${g('hub')}): it says what the Rig needs` },
  { id: 'skill', n: 1, text: () => `Learn a skill (pause menu, Skills)` },
];
export const JOB = Object.fromEntries(JOBS.map((J, i) => [J.id, i]));
export const ALL = (1 << JOBS.length) - 1;
export const TUT_P = 1; // skill points each of the seven gets when the list is done
export const cleanTut = v => (typeof v === 'number' && isFinite(v) ? v & ALL : 0);
// jobs a miner's own machine may tick (nothing the host can see happens): only the hub
export const OWN = new Set(['hub']);
export const doneN = v => JOBS.reduce((n, J, i) => n + (v >> i & 1), 0);

// the briefing's pages. `g` turns an action into the button for the device in hand, `dev` is 'kbm', 'pad' or 'touch'
export function pages(g, dev) {
  const pad = dev === 'pad', touch = dev === 'touch';
  const move = touch ? 'the stick on the left half of the screen' : pad ? '<kbd class="gp gs">LS</kbd>' : '<kbd>A</kbd><kbd>D</kbd>';
  const climb = touch ? 'the stick pushed up' : pad ? 'up on <kbd class="gp gs">LS</kbd>' : '<kbd>W</kbd><kbd>S</kbd>';
  const aim = touch ? 'a drag on the right half' : pad ? '<kbd class="gp gs">RS</kbd>' : 'the mouse';
  return [
    { h: 'WHAT HAPPENED', p: [
      'The <b>Lucky Strike</b> came down at 04:12 on a planet the survey said was dead. It is not dead.',
      'The ship is scrap. What the crew built from it is <b>the Rig</b>: a drill ship five rooms tall, and the only way anyone is leaving.',
      'The Rig is run by <b>POOP</b>, the Primary Onboard Operations Processor. It talks a lot and it is usually right. Listen to it.',
    ] },
    { h: 'THE JOB', p: [
      'Drill down through the planet, <b>layer by layer</b>, to its heart. Then kick it.',
      'The Rig drills while it has fuel and somebody has the throttle open. When it reaches a layer\'s floor, pull the <b>drop lever</b> on the bridge: fifteen seconds later the floor goes and the Rig falls to the next layer. <b>Anyone outside is left behind.</b>',
      'Each layer has something waiting at the bottom. Between layers the crew sits down for a <b>camp night</b>: eat, vote, spend points. The game saves there.',
      'Lose the Rig and the descent is over.',
    ] },
    { h: 'KEEP THE RIG ALIVE', p: [
      '<b>Fuel</b>: dig ore, tip it into the <b>chute</b> in the airlock, then feed it to the <b>reactor</b>. No fuel, no lights, no air, no drill.',
      '<b>Heat</b>: the drill runs hot. Open the <b>coolant valve</b> before it cooks. Ice in the chute fills the coolant.',
      '<b>Air</b> comes from the Rig. Outside, clip an air line at a door or live off your suit\'s tank.',
      '<b>Hull</b>: things chew on it. Patch a breach by holding ' + g('use') + ' on it. A jammed drill needs a kick at the motor; a tripped breaker needs a hand in the reactor room.',
      '<b>Your suit</b> is your health. A hard hit can crack your visor (your lamp reaches less) or nick your air line (your tank leaks). A few seconds aboard the Rig patches both, and so does Doc out in the caves. Die and you are a <b>ghost</b>: fly back aboard to come back to life, or let Doc raise you where you are.',
      'The <b>hub</b> (' + g('hub') + ') shows all of it, and the top line in the corner always says what matters most.',
    ] },
    { h: 'HOW TO PLAY' + (touch ? ' (PHONE)' : pad ? ' (CONTROLLER)' : ' (KEYBOARD AND MOUSE)'), p: [
      `Move with ${move}, climb ladders and walls with ${climb}, jump with ${g('jump')}. Aim with ${aim}.`,
      `${g('dig')} is the <b>burner</b>: a short laser that eats rock and anything alive. ${g('swap')} switches to your other tool, and ${g('dig')} uses that one.`,
      `${g('use')} works stations, picks things up and patches holes. ${g('kick')} kicks: boulders, jammed motors, and things with teeth. ${g('roll')} rolls: anything that bites, falls or blows up misses you mid-roll.`,
      `${g('build')} opens the build kit: ladders, lamps, braces and more, paid for from your pack. ${g('lamp')} is your helmet lamp.`,
      'Anyone can do any job. The seven characters only start with different tools and get better at different things.',
    ] },
    { h: 'GETTING BETTER', p: [
      '<b>Skills</b> belong to your character. You start with a point, get one for each story moment and two at every camp night. Spend them in the pause menu under Skills, or at camp.',
      '<b>Tools</b> get better the more your character uses them, three ranks each. Only a use that does something counts.',
      '<b>Team combos</b>: two miners\' work landing on the same thing, like foam and then a kick, does far more than either alone. The log book lists them.',
      'Swap tools at the <b>locker</b> in the airlock. What you learn lasts the whole descent.',
    ] },
    { h: 'THE FIRST SHIFT', p: [
      'POOP has a list for the first layer, in the corner of the screen. <b>Anyone can tick any job</b>; the crew works through it together.',
      `Finish it and every one of the seven gets ${TUT_P === 1 ? 'a skill point' : TUT_P + ' skill points'}.`,
      'This briefing is in the pause menu if you want it again.',
    ] },
  ];
}
