# KICK ROCKS

A Nunchuck Studios game made from the nunchuck-kit template: a 2D side-view pixel co-op for 1 to 7 miners. Read README.md first.

- `src/kit/` is the shared kit; fixes to it also go back to the nunchuck-kit repo. The game is `src/game.js` and `src/kr/`.
- Pixels carry their lighting in alpha: up to 0.7 is height, 0.75 and up glows (see `ENC` in `src/kr/art.js`). Keep that when adding art.
- The ground is fine grains (4 px each, `CELL`), not blocks: picks take round bites (`bite`), rock cut loose caves in (`caveIn`), loose grains and water follow the rules in `step`. Tiles (16 px) are only for the light map and a few counts.
- The world must build the same on every machine from the seed: in `world.js` generation and in `step` use only `rng`, `hash`, `vnoise` and plain arithmetic (no `Math.random`, `Math.sin` and friends). `bite` and the chips are host-only and may use `Math.random`.
- The Rig (`src/kr/rig.js`) is stamped into the grains with `stampRig` and moves down a grain at a time; every machine stamps it the same way, so its hull never goes over the network, only its numbers (`packRig`, twice a second and on every change). Its rules (`stepRig`) run on the host only. `DOOR` grains stop everything but miners.
- Host-authoritative: only the host changes grains and loose things; players move their own miner and send it. Big messages go in pieces (a data channel drops very large ones).
- Every action needs `keys`, `pad` and `touch` in ACTIONS. Run `npm test` (a headless crew of 7) before pushing.
- Assets: CC0 or listed in `assets/LICENSES.md`, in the same commit. The Warped Caves music needs its credit in the pause menu.
- Pushes go straight to main (the owner said yes); each push deploys to GitHub Pages.
- No personal information in files or commits.
