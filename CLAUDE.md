# KICK ROCKS

A Nunchuck Studios game made from the nunchuck-kit template: a 2D side-view pixel co-op for 1 to 7 miners. Read README.md first.

- `src/kit/` is the shared kit; fixes to it also go back to the nunchuck-kit repo. The game is `src/game.js` and `src/kr/`.
- Pixels carry their lighting in alpha: up to 0.7 is height, 0.75 and up glows (see `ENC` in `src/kr/art.js`). Keep that when adding art.
- The ground is fine grains (4 px each, `CELL`), not blocks: picks take round bites (`bite`), rock cut loose caves in (`caveIn`), loose grains and water follow the rules in `step`. Tiles (16 px) are only for the light map and a few counts.
- The world must build the same on every machine from the seed: in `world.js` generation and in `step` use only `rng`, `hash`, `vnoise` and plain arithmetic (no `Math.random`, `Math.sin` and friends). `bite` and the chips are host-only and may use `Math.random`.
- The Rig (`src/kr/rig.js`) is stamped into the grains with `stampRig` and moves down a grain at a time; every machine stamps it the same way, so its hull never goes over the network, only its numbers (`packRig`, twice a second and on every change). Its rules (`stepRig`) run on the host only. `DOOR` grains stop everything but miners.
- Tools (`src/kr/tools.js`): the miner's own machine decides when a tool fires (heat, battery, what's left on the belt) and sends `{ t: 'tool', k, x, y, a }`; the host changes the grains and the loose things. A tool never hurts a crewmate directly; blasts and cave-ins hurt everyone. Tool sprites are shapes in code (`TOOL_SHAPE` in `art.js`), drawn at 16 angles.
- Building (`src/kr/build.js`): the miner's machine plans a piece to draw its ghost and sends `{ t: 'build', k, a, x, y, d }`; the host plans it again with the same sums (`plan`), takes the price out of the pack and keeps the things (`G.things`, sent whole as `{ t: 'things' }`). A brace is real `BRACE` grains; ladders, lamps and pods are records.
- Creatures (`src/kr/critters.js`) are the host's. Anything loud calls `noise(x, y, r)` in `game.js` so the glass crawlers can hear it: give a new tool or event a loudness too. In test mode (`?test=1`) no crawlers are seeded; tests spawn their own.
- Host-authoritative: only the host changes grains and loose things; players move their own miner and send it. PeerJS refuses a JSON message of 16,300 bytes or more (and the kit used to drop the player for it): the kit splits long ones (`sendWhole` in `src/kit/net.js`), and grain updates go in pieces of `SYNC_N` anyway.
- Every action needs `keys`, `pad` and `touch` in ACTIONS. Run `npm test` (a headless crew of 7) before pushing.
- Assets: CC0 or listed in `assets/LICENSES.md`, in the same commit. The Warped Caves music needs its credit in the pause menu.
- Pushes go straight to main (the owner said yes); each push deploys to GitHub Pages.
- No personal information in files or commits.
