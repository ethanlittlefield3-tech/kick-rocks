# KICK ROCKS

A 2D pixel co-op for 1 to 7 space miners, in the browser, on PC (mouse and keyboard), Xbox controller and phone.
The ore hauler *Lucky Strike* got pulled down by a planet that turns out to be alive. The crew is pissed, so they dig down to its heart and kick it.

Play: **https://ethanlittlefield3-tech.github.io/kick-rocks/** (one person hosts, the others join with the code or the invite link).

Made from the Nunchuck Studios kit (three.js, PeerJS, host-authoritative). The full design is in the scope doc; this repo builds it in phases.

## Phase 2: the Rig (this build)

- The crew's drill ship, a cutaway hull stamped into the cave's grains: bridge, airlock, reactor, coolant and drill deck, with ladders between them, an airlock door on each side and a hatch in the roof. The drill grinds the rock under it a row at a time and the whole Rig sinks, leaving an open shaft behind.
- Keeping it alive: the reactor burns fuel (stoke it with ore from the hopper), the drill makes heat (the coolant loop holds it down and uses coolant; flush the valve to dump heat; ice refills the tanks), the breaker trips at full throttle (no lights, no air), hard rock jams the motor (kick it), and at 100 % heat the Rig shuts down and the hull takes a hit. Hull at zero: "The Rig is scrap."
- Packs and the chute: ore, ice and shards a miner touches go in their pack (8 chunks). Empty it down the airlock chute: ore to the hopper, ice to the coolant. The drill grinds up what is in its own way, but wastes most of it, so somebody has to go out and mine.
- Air: aboard, the suit breathes the Rig's air. Step out of a door and an air line clips on: a hose that wraps around the rock, pulls back at full stretch and can be unclipped. Off the line the suit has about 80 seconds.
- The hub: a strip at the top left with depth, the five vitals, the hopper and the top of POOP's to-do list; Tab (or the wall screen on the bridge) opens the full hub with a blueprint (rooms green, amber or red), the whole list and where everyone is. Arrows in the world point at what the list wants.
- The first creatures. Rock-eaters come for the noise of the drill: they burrow through anything, latch onto the hull and chew a hole in it (kill it with a pick through the hole or from outside, kick it off, then hold Use to patch). Frost mites sleep in the ice and swarm whoever has a lamp on (go dark, or boot them).
- The heart can only be cracked once the Rig has drilled down to it. Then five kicks: "Kick rocks, bubba."

## Phase 1: the dig

- One cave, made from the match seed: regolith, rock, bedrock, sand, ore, crystal, ice, water pools, boulders, a winding shaft with gaps, and the heartbeat chamber near the bottom.
- The ground is fine grains of rock, 4 pixels each. A pick takes a round bite, chips land as loose rubble that falls and piles up, rock cut loose caves in, sand slides, water flows and finds its level. The host runs those rules and sends the grains that change.
- Hi-bit pixel lighting: every pixel has a height, the light pass turns it into a normal, lights it from a per-tile light map with shadows (helmet lamp cones that follow your aim, crystals, ore, the heart, the Rig's lamps, the sky), then cuts it into bands with a dither.
- One miner each: run, jump, climb walls with the picks (hold toward the wall and up), ladders, wall-jump, swim, fall damage, the pickaxe (hold to dig what you aim at), the kick (boulders, ore, your friends, a jammed motor, the heart) and the lamp.
- The suit: falls, rubble, boulders, running out of air and the drill break it; you come back on the bridge, and being aboard patches you up. Pixel gore and POOP's foul mouth, with a "mild" switch in the pause menu.

## Controls

| | Mouse and keyboard | Controller | Phone |
| --- | --- | --- | --- |
| Move / climb | A D, W S on a ladder, hold W on a wall | Left stick | Left thumb |
| Aim | Mouse | Right stick (else the left stick, else facing) | The stick direction |
| Dig | Left click (hold), or J | RT | DIG |
| Use | E (hold at the reactor and at a hull breach) | B | USE |
| Kick | Right click, or Q | X | KICK |
| Jump | Space | A | JUMP |
| Lamp | F | Y | LAMP |
| Hub | Tab, or H | View | HUB |
| Pause | Esc | Menu | |

## Commands

```bash
npm install
npm run dev     # http://localhost:8080 ; add ?net=local to play a room across tabs with no internet
npm run build   # dist/index.html + dist/assets/
npm test        # build, then a headless crew of 7 (keyboard, controller, phone) checking the whole dig: 78 checks
```

Test switches: `?nosplash=1`, `?test=1` (no sounds or music), `?net=local`, `?autohost=1`, `?room=CODE&autojoin=1`, `?name=Ana`, `?turn=off`.
In the console: `KR` is the game (`KR.w` the world, `KR.rig` the Rig, `KR.me` your miner, `KR.view` the renderer; `KR.rigSet({ fuel: 0.1 })` sets the Rig's numbers on the host), `KIT` the kit.

## Where things are

| File | What |
| --- | --- |
| `src/game.js` | The game: actions, players, the host's rules (digging, kicks, packs, stations, hurting, the heart), air lines, effects, drawing the Rig's fittings |
| `src/kr/rig.js` | The Rig: its floor plan, stations, the rules for fuel, heat, coolant, air, hull and the drill, stamping the hull into the grains, POOP's to-do list |
| `src/kr/hub.js` | The hub: the strip and the big screen |
| `src/kr/poop.js` | POOP's lines, and the mild versions |
| `src/kr/critters.js` | The creatures' rules (host): rock-eaters and frost mites |
| `src/kr/world.js` | The world of grains: materials, the seeded cave, pick bites, cave-ins, falling rubble and water, sending grains |
| `src/kr/render.js` | The GPU passes (world, sprites, light, blit) and the CPU light map |
| `src/kr/art.js` | Rock textures and sprites drawn in code, with heights |
| `src/kr/miner.js` | A miner's body against the grains: run, jump, climb, ladders, swim, getting buried |
| `src/game.css` | The game's page bits on top of the kit's look |
| `src/kit/` | The shared studio kit (fixes go back to nunchuck-kit) |
