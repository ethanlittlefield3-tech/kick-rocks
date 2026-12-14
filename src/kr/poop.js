// ---------- POOP: the Primary Onboard Operations Processor ----------
// The Rig's computer. Sour, sarcastic and foul-mouthed by default; the Language switch in the pause menu cleans it up.
// {n} is a miner's name. Lines are picked by the host and sent to everyone, so the whole crew hears the same one.
export const LINES = {
  start: [
    'Primary Onboard Operations Processor, online. The ship is scrap, so you built me a drill. Start it at the throttle and keep me fed.',
    'Morning, meat. The planet ate our ship. We are going down its throat to find out why. Throttle is on the bridge.',
    'POOP here. Yes, that is my name. Yes, I have heard the joke. Start the fucking drill.',
  ],
  go: ['Drill is turning. Down we go.', 'There she goes. Try to keep up.', 'Finally. I was getting bored up here.'],
  full: ['Full throttle. I will run hot and I will trip breakers. You were warned.', 'Full send. Somebody babysit the coolant.'],
  stop: ['Drill is off. We are not getting any younger.', 'Parked. The planet thanks you for the break.'],
  ore: ['Ore. Shiny. Marginally less useless.', 'Ka-ching, motherfucker.', 'Pick it up, bring it home.'],
  haul: ['{n} fed the hopper. Good dog.', 'Hopper says thanks, {n}.', 'That is what I like to see. More, {n}.', '{n} is earning their oxygen today.'],
  ice: ['Ice in the tanks. I feel cooler already.', 'Coolant topped up. {n} gets to live.'],
  stoke: ['Mmm. Fuel.', 'Reactor is fed.', 'Shovel faster.'],
  flush: ['Coolant dumped. That is better.', 'Ahhh. Like pissing after a long drive.'],
  breaker: ['Lights. Air. You are welcome.', 'Breaker is back. Try not to trip it again.'],
  fall: ['{n} found the bottom the fast way. Scrape them up.', 'Gravity: still undefeated. Sorry, {n}.'],
  sand: ['{n} got buried. Should have dug faster, you lot.', 'That is a {n}-shaped sandcastle now.'],
  cavein: ['{n} just dropped the fucking ceiling. Anyone under it?', 'Cave-in. Nice work, {n}, you absolute walnut.', 'That roof was load-bearing, {n}.'],
  boulder: ['{n} got flattened by a rock. A rock, {n}.', 'Pancake {n}. Extra crispy.'],
  drown: ['{n} drank the lake. Dumbass.', '{n} flooded their own helmet. Shit happens.'],
  air: ['{n} ran out of air. It is free in here, you know.', '{n} forgot lungs need filling. Classic.', 'No air line, no air. {n} learned that the hard way.'],
  drill: ['{n} went under the drill. I am not cleaning the bit.', '{n} is paste. The drill does not care who you are.', 'Who stands under a drill? {n} does. Did.'],
  eaten: ['{n} got chewed. The rock-eaters say thanks.', 'Something ate {n}. Mostly.'],
  mites: ['{n} got nibbled to death. By mites. Embarrassing.', 'Frost mites got {n}. Turn your damn lamp off next time.'],
  water: ['Water breach. Hope you lot can swim, you damp bastards.'],
  jam: ['Drill is jammed. Somebody go kick the motor.', 'Hit something hard. Motor is stuck. Kick it. Yes, really.', 'Jammed. Boot, meet gearbox.'],
  unjam: ['Motor is free. {n} has a gifted foot.', 'And we are turning again. Thank you, {n}.'],
  trip: ['Breaker tripped. No lights, no air. Reactor room, now.', 'Pop. That was the breaker. Enjoy the dark.'],
  dark: ['Reactor is out. We are a very expensive coffin until someone stokes it.', 'Out of fuel. Everything is off. Feed me.'],
  lowfuel: ['Fuel is getting low. Stoke the reactor or bring ore.', 'I am running on fumes here.'],
  hot: ['Running hot. Flush the coolant before I cook.', 'Heat is climbing. Somebody look at the valve.'],
  scram: ['Overheated. I shut the drill down and it cost us some hull. Flush the fucking coolant.', 'Too hot. Emergency stop. That one hurt.'],
  cooled: ['Cool enough. Drill is back on.', 'Temperature is sane again.'],
  dry: ['Coolant is gone. Bring ice, or slow down.', 'Tanks are dry. Ice. Now.'],
  lowair: ['Air tank is low. Get people inside and check the breaker.', 'I am running out of air to hand out.'],
  breach: ['Hull breach. Something is chewing on me. Patch it.', 'Breach! Kill it, then patch the hole.', 'I am being eaten. This is not a drill. Well. It is. But still.'],
  patch: ['{n} patched the hull. I feel whole again.', 'Hole closed. Thanks, {n}.'],
  eater: ['Something is burrowing toward us. Listen for it.', 'Rock-eaters. They like the taste of hull.'],
  mite: ['Frost mites. They go for heat and lamps. Go dark or go loud.', 'Mites are out. Lamps off, or get swarmed.'],
  kill: ['{n} popped one. Lovely mess.', 'Splat. Nice one, {n}.', '{n} is now covered in bug.'],
  line: ['{n} is off the air line. Clock is ticking.', 'Line is off, {n}. Hope you can hold your breath.'],
  far: ['Hey. {n}. The Rig is leaving without you.', '{n}, we are a long way down from you now.'],
  half: ['Halfway to the thumping. Keep it together.', 'Half the layer done. Nobody is dead. Much.'],
  heart: ['That thumping? Yeah. The fucking planet has a heart.', 'Proximity alert: something big and alive, right under us.'],
  done: ['We are through. The drill has it pinned. Get down there and kick it.', 'Breakthrough. It is right below us. Go put a boot in it.'],
  notyet: ['Kicking it does nothing until the drill has it pinned. Get me down there.', 'Save your foot, {n}. I need to be on top of it first.'],
  kick: ['It flinched. Again.', 'Harder, {n}. Like it owes you money.', 'The rock is pissed now.'],
  dead: ['Hull is gone. That is it. I am scrap. You are all fired.', 'Well. Shit. The Rig is done. So are we.'],
};
const MILD = [[/motherfucker/gi, 'my friend'], [/fucking /gi, ''], [/fuck/gi, 'heck'], [/shit/gi, 'crud'], [/bitch/gi, 'jerk'], [/bastards?/gi, 'pals'], [/dumbass/gi, 'genius'], [/ass\b/gi, 'butt'], [/damn /gi, ''], [/pissing/gi, 'a rest stop'], [/pissed/gi, 'cross']];
export const clean = (text, full) => full ? text : MILD.reduce((s, [a, b]) => s.replace(a, b), text);
export function line(k, n = '') { const l = LINES[k] || LINES.ore; return l[Math.floor(Math.random() * l.length)].replace(/\{n\}/g, n); }
// what the death notice says for each way to go
export const DEATHS = { fall: 'SPLAT', sand: 'BURIED ALIVE', boulder: 'FLATTENED', drown: 'DROWNED', air: 'SUFFOCATED', drill: 'DRILLED', eaten: 'EATEN', mites: 'NIBBLED TO DEATH' };
