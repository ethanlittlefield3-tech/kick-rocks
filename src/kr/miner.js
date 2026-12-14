// ---------- a miner's body: run, jump, climb walls with the picks, ladders, swim, and fall too far ----------
// Each player moves their own miner at once, on their own copy of the grains, and tells the host where it is.
// Positions are world px; x is the middle of the miner, y is the soles of its boots.
import { CELL, CW, CH, BODY, M, waterPx, FULL } from './world.js';

export const BW = 10, BH = 26, STEP = 9; // STEP: how high a bump the boots walk up without a jump
export function createBody(x, y) { return { x, y, vx: 0, vy: 0, ground: false, wall: 0, cling: 0, climb: false, swim: false, under: false, coyote: 0, buf: 0, face: 1, peakY: y, lift: 0, air: 1, buried: 0 }; }

// how many grains of the body's box are inside something solid (0: free)
function overlap(w, x, y, stopAt = 1) {
  const x0 = Math.floor((x - BW / 2) / CELL), x1 = Math.floor((x + BW / 2 - 0.001) / CELL), y0 = Math.floor((y - BH) / CELL), y1 = Math.floor((y - 0.001) / CELL);
  if (x0 < 0 || y0 < 0 || x1 >= CW || y1 >= CH) return 99;
  const mat = w.mat; let n = 0;
  for (let cy = y0; cy <= y1; cy++) for (let cx = x0, i = cy * CW + x0; cx <= x1; cx++, i++) if (BODY[mat[i]] && ++n >= stopAt) return n;
  return n;
}
const blocked = (w, x, y) => overlap(w, x, y) > 0;
export const isBlocked = blocked;
export const buriedBy = (w, x, y) => overlap(w, x, y, 99);
// a ladder at this spot? Ladders are boxes the world keeps (the Rig's, and ones the crew builds)
export function ladderAt(w, px, py) { const L = w.ladders; if (L) for (let k = 0; k < L.length; k++) { const r = L[k]; if (px >= r.x0 && px < r.x1 && py >= r.y0 && py < r.y1) return r; } return null; }

// one frame. inp: { mx, my, jump (pressed this frame), jumpHeld, spd and jmp (skills: how much faster, how much harder off the ground) }. Returns { land: px fallen } when the boots touch
// down, { buried: grains } while rubble has the miner pinned
export function stepBody(w, B, inp, dt) {
  const out = {};
  // rubble came down on the miner: wriggle up and out if it's shallow, else pinned until someone digs
  if (blocked(w, B.x, B.y)) {
    let free = false;
    for (let k = 1; k <= 10 && !free; k++) { if (!blocked(w, B.x, B.y - k)) { B.y -= k; free = true; } else if (k <= 5 && !blocked(w, B.x - k, B.y)) { B.x -= k; free = true; } else if (k <= 5 && !blocked(w, B.x + k, B.y)) { B.x += k; free = true; } }
    if (!free) { B.vx = B.vy = 0; B.ground = true; B.cling = 0; B.climb = false; B.buried += dt; B.peakY = B.y; out.buried = buriedBy(w, B.x, B.y); B.air = Math.max(0, B.air - dt / 14); return out; }
  }
  B.buried = 0;
  const swim = waterPx(w, B.x, B.y - BH * 0.45) >= FULL * 0.4, under = waterPx(w, B.x, B.y - BH + 4) >= FULL * 0.6;
  B.swim = swim; B.under = under;
  const g = swim ? 260 : 900, maxFall = swim ? 110 : 520, speed = (swim ? 72 : 118) * (inp.spd || 1), jm = inp.jmp || 1;
  // ladders: up or down grabs one, a jump lets go
  const lad = ladderAt(w, B.x, B.y - BH / 2) || ladderAt(w, B.x, B.y - 2);
  if (!lad) B.climb = false; else if (Math.abs(inp.my) > 0.4 && !(inp.my < 0 && B.ground && !ladderAt(w, B.x, B.y + 3))) B.climb = true;
  if (B.climb && inp.jump) { B.climb = false; B.vy = -210; B.buf = 0; inp = { ...inp, jump: false }; }
  // run
  const target = inp.mx * (B.climb ? 55 : speed), acc = B.ground || B.climb ? 1500 : 950;
  if (Math.abs(target - B.vx) <= acc * dt) B.vx = target; else B.vx += Math.sign(target - B.vx) * acc * dt;
  if (inp.mx > 0.2) B.face = 1; else if (inp.mx < -0.2) B.face = -1;
  // jump: a little forgiveness at ledges (coyote) and for early presses (buffer)
  B.coyote = B.ground ? 0.1 : Math.max(0, B.coyote - dt); B.buf = inp.jump ? 0.12 : Math.max(0, B.buf - dt);
  B.wall = blocked(w, B.x + 1.5, B.y) ? 1 : blocked(w, B.x - 1.5, B.y) ? -1 : 0;
  B.cling = !B.ground && !swim && !B.climb && B.wall && inp.mx * B.wall > 0.3 ? B.wall : 0;
  let jumped = false;
  if (B.buf > 0 && (B.coyote > 0 || swim)) { B.vy = swim ? -190 : -300 * jm; B.buf = 0; B.coyote = 0; jumped = true; }
  else if (B.buf > 0 && B.cling) { B.vy = -285 * jm; B.vx = -B.cling * 175; B.face = -B.cling; B.buf = 0; B.cling = 0; jumped = true; }
  if (B.climb) { B.vy = -inp.my * 88; B.peakY = B.y; }
  else {
    B.vy += g * dt;
    if (!inp.jumpHeld && B.vy < 0 && !swim) B.vy += 900 * dt; // let go early: a shorter hop
    if (swim && inp.jumpHeld) B.vy = Math.max(-140, B.vy - 520 * dt);
    if (B.cling) B.vy = inp.my > 0.4 ? -72 : Math.min(B.vy, inp.my < -0.4 ? 160 : 42); // picks in the wall: hold up to climb
    B.vy = Math.min(B.vy, maxFall);
  }
  if (B.vy <= 0 || swim || B.cling || B.climb) B.peakY = B.y; // falls are measured from the top of the arc
  // move across, then down, in small steps against the grains
  const sx = B.vx * dt, sy = B.vy * dt;
  const nx = Math.max(1, Math.ceil(Math.abs(sx) / 2));
  for (let k = 0; k < nx; k++) {
    const x = B.x + sx / nx;
    if (!blocked(w, x, B.y)) { B.x = x; continue; }
    // walk up a bump or a slope of rubble without jumping
    let up = 0; if (B.ground || B.climb) for (let lift = 1; lift <= STEP; lift++) if (!blocked(w, x, B.y - lift)) { if (!blocked(w, B.x, B.y - lift)) up = lift; break; }
    if (up) { B.y -= up; B.x = x; B.lift += up; continue; }
    B.vx = 0; break;
  }
  const ny = Math.max(1, Math.ceil(Math.abs(sy) / 2)); const wasGround = B.ground; B.ground = false;
  for (let k = 0; k < ny; k++) {
    const y = B.y + sy / ny;
    // the top of a ladder is a floor, unless you're climbing down it
    if (sy > 0 && !B.climb && inp.my > -0.4) { const r = ladderAt(w, B.x, y); if (r && B.y <= r.y0 + 0.01 && y >= r.y0 && r.top) { B.y = r.y0; B.vy = 0; B.ground = true; break; } }
    if (!blocked(w, B.x, y)) { B.y = y; continue; }
    if (sy > 0) { B.y = Math.floor(y / CELL) * CELL; B.ground = true; if (B.climb && inp.my < 0) B.climb = false; }
    else {
      // climbing a wall under a lip: lean out around it
      let slid = false; if (B.cling) for (let o = 1; o <= 4 && !slid; o++) if (!blocked(w, B.x - B.cling * o, y)) { B.x -= B.cling * o; B.y = y; slid = true; }
      if (slid) continue;
      B.y = (Math.floor((y - BH) / CELL) + 1) * CELL + BH;
    }
    B.vy = 0; break;
  }
  if (!B.ground && sy >= 0 && !B.climb && blocked(w, B.x, B.y + 1)) B.ground = true;
  // walking off a small drop: the boots stay on the ground instead of floating for a frame
  if (!B.ground && wasGround && !jumped && !swim && !B.climb && B.vy >= 0) {
    let y = Math.ceil(B.y / CELL - 0.001) * CELL;
    for (let k = 0; k < 2; k++, y += CELL) { if (blocked(w, B.x, y)) break; if (blocked(w, B.x, y + 1)) { B.lift -= y - B.y; B.y = y; B.ground = true; B.vy = 0; break; } }
  }
  if (B.ground && !wasGround) { out.land = B.y - B.peakY; B.peakY = B.y; }
  if (B.ground) B.peakY = B.y;
  // air: runs out with your head under water
  B.air = under ? Math.max(0, B.air - dt / 14) : Math.min(1, B.air + dt / 3);
  B.lift += (0 - B.lift) * Math.min(1, dt * 14);
  if (Math.abs(B.lift) < 0.3) B.lift = 0;
  return out;
}
