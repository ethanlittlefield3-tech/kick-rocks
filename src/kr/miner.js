// ---------- a miner's body: run, jump, climb walls with the picks, swim, and fall too far ----------
// Each player moves their own miner at once, on their own copy of the tiles, and tells the host where it is.
// Positions are world px; x is the middle of the miner, y is the soles of its boots.
import { TILE, solidPx, waterPx, FULL } from './world.js';

export const BW = 10, BH = 26;
export function createBody(x, y) { return { x, y, vx: 0, vy: 0, ground: false, wall: 0, cling: 0, swim: false, under: false, coyote: 0, buf: 0, face: 1, peakY: y, lift: 0, air: 1 }; }

function blocked(w, x, y) {
  const l = x - BW / 2, r = x + BW / 2 - 0.001, t = y - BH, b = y - 0.001;
  for (let py = Math.floor(t / TILE); py <= Math.floor(b / TILE); py++) for (let px = Math.floor(l / TILE); px <= Math.floor(r / TILE); px++) if (solidPx(w, px * TILE + 1, py * TILE + 1)) return true;
  return false;
}
export const isBlocked = blocked;

// one frame. inp: { mx, my, jump (pressed this frame), jumpHeld }. Returns { land: px fallen } when the boots touch down
export function stepBody(w, B, inp, dt) {
  const out = {};
  const swim = waterPx(w, B.x, B.y - BH * 0.45) >= FULL * 0.4, under = waterPx(w, B.x, B.y - BH + 4) >= FULL * 0.6;
  B.swim = swim; B.under = under;
  const g = swim ? 260 : 900, maxFall = swim ? 110 : 520, speed = swim ? 72 : 118;
  // run
  const target = inp.mx * speed, acc = B.ground ? 1500 : 950;
  if (Math.abs(target - B.vx) <= acc * dt) B.vx = target; else B.vx += Math.sign(target - B.vx) * acc * dt;
  if (inp.mx > 0.2) B.face = 1; else if (inp.mx < -0.2) B.face = -1;
  // jump: a little forgiveness at ledges (coyote) and for early presses (buffer)
  B.coyote = B.ground ? 0.1 : Math.max(0, B.coyote - dt); B.buf = inp.jump ? 0.12 : Math.max(0, B.buf - dt);
  B.wall = blocked(w, B.x + 1.5, B.y) ? 1 : blocked(w, B.x - 1.5, B.y) ? -1 : 0;
  B.cling = !B.ground && !swim && B.wall && inp.mx * B.wall > 0.3 ? B.wall : 0;
  if (B.buf > 0 && (B.coyote > 0 || swim)) { B.vy = swim ? -190 : -300; B.buf = 0; B.coyote = 0; }
  else if (B.buf > 0 && B.cling) { B.vy = -285; B.vx = -B.cling * 175; B.face = -B.cling; B.buf = 0; B.cling = 0; }
  B.vy += g * dt;
  if (!inp.jumpHeld && B.vy < 0 && !swim) B.vy += 900 * dt; // let go early: a shorter hop
  if (swim && inp.jumpHeld) B.vy = Math.max(-140, B.vy - 520 * dt);
  if (B.cling) B.vy = inp.my > 0.4 ? -72 : Math.min(B.vy, inp.my < -0.4 ? 160 : 42); // picks in the wall: hold up to climb
  B.vy = Math.min(B.vy, maxFall);
  if (B.vy <= 0 || swim || B.cling) B.peakY = B.y; // falls are measured from the top of the arc
  // move across, then down, in small steps against the tiles
  const sx = B.vx * dt, sy = B.vy * dt;
  const nx = Math.max(1, Math.ceil(Math.abs(sx) / 4));
  for (let k = 0; k < nx; k++) {
    const x = B.x + sx / nx;
    if (!blocked(w, x, B.y)) { B.x = x; continue; }
    // walk up a step of one tile (or a rough ledge) without jumping
    let up = 0; if (B.ground) for (let lift = 1; lift <= TILE + 1; lift++) if (!blocked(w, x, B.y - lift) && !blocked(w, B.x, B.y - lift)) { up = lift; break; }
    if (up) { B.y -= up; B.x = x; B.lift += up; continue; }
    B.vx = 0; break;
  }
  const ny = Math.max(1, Math.ceil(Math.abs(sy) / 4)); const wasGround = B.ground; B.ground = false;
  for (let k = 0; k < ny; k++) {
    const y = B.y + sy / ny;
    if (!blocked(w, B.x, y)) { B.y = y; continue; }
    if (sy > 0) { B.y = Math.floor(y / TILE) * TILE; B.ground = true; } else B.y = (Math.floor((y - BH) / TILE) + 1) * TILE + BH;
    B.vy = 0; break;
  }
  if (!B.ground && sy >= 0 && blocked(w, B.x, B.y + 1)) B.ground = true;
  if (B.ground && !wasGround) { out.land = B.y - B.peakY; B.peakY = B.y; }
  if (B.ground) B.peakY = B.y;
  // air: runs out with your head under water
  B.air = under ? Math.max(0, B.air - dt / 14) : Math.min(1, B.air + dt / 3);
  B.lift = Math.max(0, B.lift - dt * 90);
  return out;
}
