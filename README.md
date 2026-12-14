# KICK ROCKS

A 2D pixel co-op for 1 to 7 space miners, in the browser, on PC (mouse and keyboard), Xbox controller and phone.
The ore hauler *Lucky Strike* got pulled down by a planet that turns out to be alive. The crew is pissed, so they dig down to its heart and kick it.

Play: **https://ethanlittlefield3-tech.github.io/kick-rocks/** (one person hosts, the others join with the code or the invite link).

Made from the Nunchuck Studios kit (three.js, PeerJS, host-authoritative). The full design is in the scope doc; this repo builds it in phases.

## Phase 1: the dig (this build)

- One cave, made from the match seed: regolith, rock, bedrock, sand, ore, crystal, ice, water pools, boulders, a winding shaft with gaps, and the heartbeat chamber near the bottom.
- The ground is fine grains of rock, 4 pixels each. A pick takes a round bite, chips land as loose rubble that falls and piles up, rock cut loose caves in, sand slides, water flows and finds its level. The host runs those rules and sends the grains that change.
- Hi-bit pixel lighting: every pixel has a height, the light pass turns it into a normal, lights it from a per-tile light map with shadows (helmet lamp cones that follow your aim, crystals, ore, the heart, the wreck's beacon, the sky), then cuts it into bands with a dither.
- One miner each: run, jump, climb walls with the picks (hold toward the wall and up), wall-jump, swim (air runs out under water), fall damage, the pickaxe (hold to dig what you aim at), the kick (boulders, ore, your friends, the heart) and the lamp.
- Ore and crystal shards drop when dug and are hauled by touching them (team quota 25).
- The suit: falls, sand, boulders and drowning break it; you come back at the wreck, which also patches you up. Pixel gore and POOP's foul mouth, with a "mild" switch in the pause menu.
- The heart thumps louder the closer you get. Five kicks and it's over: "Kick rocks, bubba." Results, then Play again for a new cave.

## Controls

| | Mouse and keyboard | Controller | Phone |
| --- | --- | --- | --- |
| Move / climb | A D, hold W on a wall | Left stick | Left thumb |
| Aim | Mouse | Right stick (else the left stick, else facing) | The stick direction |
| Dig | Left click (hold), or J | RT | DIG |
| Kick | Right click, or E | X | KICK |
| Jump | Space | A | JUMP |
| Lamp | F | Y | LAMP |
| Pause | Esc | Menu | |

## Commands

```bash
npm install
npm run dev     # http://localhost:8080 ; add ?net=local to play a room across tabs with no internet
npm run build   # dist/index.html + dist/assets/
npm test        # build, then a headless crew of 7 (keyboard, controller, phone) checking the whole dig: 39 checks
```

Test switches: `?nosplash=1`, `?test=1` (no sounds or music), `?net=local`, `?autohost=1`, `?room=CODE&autojoin=1`, `?name=Ana`, `?turn=off`.
In the console: `KR` is the game (`KR.w` the world, `KR.me` your miner, `KR.view` the renderer), `KIT` the kit.

## Where things are

| File | What |
| --- | --- |
| `src/game.js` | The game: actions, players, the host's rules (digging, kicks, ore, hurting, the heart), effects, HUD, POOP |
| `src/kr/world.js` | The world of grains: materials, the seeded cave, pick bites, cave-ins, falling rubble and water, sending grains |
| `src/kr/render.js` | The GPU passes (world, sprites, light, blit) and the CPU light map |
| `src/kr/art.js` | Rock textures and sprites drawn in code, with heights |
| `src/kr/miner.js` | A miner's body against the grains: run, jump, climb, ladders, swim, getting buried |
| `src/game.css` | The game's page bits on top of the kit's look |
| `src/kit/` | The shared studio kit (fixes go back to nunchuck-kit) |
