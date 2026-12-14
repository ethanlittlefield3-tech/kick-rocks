// ---------- a miner's body: run, jump, climb walls with the suit's claws, ladders, swim, and fall too far ----------
// Each player moves their own miner at once, on their own copy of the grains, and tells the host where it is.
// Positions are world px; x is the middle of the miner, y is the soles of its boots.
import { CELL, CW, CH, BODY, M, waterPx, bodyPx, FULL } from './world.js';

// The body is a box of whole grains: 24 px standing (six grains: a gap that looks like it fits, fits), 16 ducked.
// STEP: how high a bump the boots walk up without a jump (three grains). A miner never needs a button to get past
// what is plainly passable: the boots step up, the head ducks under, and a jump that all but makes a ledge makes it.
export const BW = 10, BH = 24, DUCK = 16, STEP = 13, LEDGE = 7;
// the dodge roll: this long, this fast, tucked down to a ducked miner's height the whole way
export const ROLL_T = 0.34, ROLL_V = 235;
export function createBody(x, y) { return { x, y, h: BH, vx: 0, vy: 0, ground: false, wall: 0, cling: 0, climb: false, swim: false, under: false, coyote: 0, buf: 0, face: 1, peakY: y, lift: 0, air: 1, buried: 0 }; }

// how many grains of the body's box are inside something solid (0: free)
function overlap(w, x, y, stopAt = 1, h = BH) {
  const x0 = Math.floor((x - BW / 2) / CELL), x1 = Math.floor((x + BW / 2 - 0.001) / CELL), y0 = Math.floor((y - h) / CELL), y1 = Math.floor((y - 0.001) / CELL);
  if (x0 < 0 || y0 < 0 || x1 >= CW || y1 >= CH) return 99;
  const mat = w.mat; let n = 0;
  for (let cy = y0; cy <= y1; cy++) for (let cx = x0, i = cy * CW + x0; cx <= x1; cx++, i++) if (BODY[mat[i]] && ++n >= stopAt) return n;
  return n;
}
const blocked = (w, x, y, h) => overlap(w, x, y, 1, h) > 0;
export const isBlocked = blocked;
export const buriedBy = (w, x, y, h) => overlap(w, x, y, 99, h);
// a ladder at this spot? Ladders are boxes the world keeps (the Rig's, and ones the crew builds)
export function ladderAt(w, px, py) { const L = w.ladders; if (L) for (let k = 0; k < L.length; k++) { const r = L[k]; if (px >= r.x0 && px < r.x1 && py >= r.y0 && py < r.y1) return r; } return null; }

// one frame. inp: { mx, my, jump (pressed this frame), jumpHeld, busy (the burner is on), flat (it is burning a level tunnel), spd and jmp (skills: how much faster, how much harder off the ground) }. Returns { land: px fallen } when the boots touch
// down, { buried: grains } while rubble has the miner pinned
export function stepBody(w, B, inp, dt) {
  const out = {};
  if (!B.h) B.h = BH;
  if (B.rollT > 0) B.rollT = Math.max(0, B.rollT - dt);
  // ducked: stand up as soon as there is room to (not in the middle of a roll)
  if (B.h < BH && !(B.rollT > 0) && !blocked(w, B.x, B.y, BH)) B.h = BH;
  let H = B.h;
  // rubble came down on the miner: duck under it if that is enough, wriggle up and out if it's shallow, else pinned until it is dug away
  if (blocked(w, B.x, B.y, H)) {
    let free = false;
    if (H > DUCK && !blocked(w, B.x, B.y, DUCK)) { B.h = H = DUCK; free = true; }
    for (let k = 1; k <= 12 && !free; k++) {
      if (!blocked(w, B.x, B.y - k, H)) { B.y -= k; free = true; } else if (k <= 6 && !blocked(w, B.x - k, B.y, H)) { B.x -= k; free = true; } else if (k <= 6 && !blocked(w, B.x + k, B.y, H)) { B.x += k; free = true; }
      else if (H > DUCK && !blocked(w, B.x, B.y - k, DUCK)) { B.y -= k; B.h = H = DUCK; free = true; } // up onto the pile, head down under the roof
    }
    if (!free) { B.vx = B.vy = 0; B.ground = true; B.cling = 0; B.climb = false; B.buried += dt; B.peakY = B.y; out.buried = buriedBy(w, B.x, B.y, H); B.air = Math.max(0, B.air - dt / 14); return out; }
  }
  B.buried = 0;
  const swim = waterPx(w, B.x, B.y - H * 0.45) >= FULL * 0.4, under = waterPx(w, B.x, B.y - H + 2) >= FULL * 0.6;
  B.swim = swim; B.under = under;
  // a roll: on the ground, the way the stick points (or the way the miner faces), tucked
  if (inp.roll && (B.ground || B.coyote > 0) && !B.climb && !swim && !(B.rollT > 0)) { B.rollT = ROLL_T; B.rollD = Math.abs(inp.mx) > 0.2 ? Math.sign(inp.mx) : B.face; B.face = B.rollD; B.h = H = DUCK; out.roll = 1; }
  if (B.rollT > 0 && (swim || B.climb)) B.rollT = 0;
  const g = swim ? 260 : 900, maxFall = swim ? 110 : 520, speed = (swim ? 72 : H < BH ? 78 : 118) * (inp.spd || 1), jm = inp.jmp || 1;
  // ladders: up or down grabs one, a jump lets go
  const lad = ladderAt(w, B.x, B.y - H / 2) || ladderAt(w, B.x, B.y - 2);
  if (!lad) B.climb = false; else if (Math.abs(inp.my) > 0.4 && !(inp.my < 0 && B.ground && !ladderAt(w, B.x, B.y + 3))) B.climb = true;
  if (B.climb && inp.jump) { B.climb = false; B.vy = -210; B.buf = 0; inp = { ...inp, jump: false }; }
  // on a ladder, hands off the stick, the miner comes to the middle of it: a hatch is only a little wider than a miner,
  // and one grabbed off-centre used to stop dead under the floor
  const ladMid = lad ? (lad.x0 + lad.x1) / 2 : 0;
  if (B.climb && Math.abs(inp.mx) < 0.3) { const d = ladMid - B.x, s = Math.sign(d) * Math.min(Math.abs(d), 70 * dt); if (s && !blocked(w, B.x + s, B.y, H)) B.x += s; }
  // the same from above: standing on the rim of a hatch and holding down, shuffle over the ladder until the boots fit through
  if (!lad && inp.my < -0.4 && Math.abs(inp.mx) < 0.3) { const L = ladderAt(w, B.x, B.y + 3); if (L) { const d = (L.x0 + L.x1) / 2 - B.x, s = Math.sign(d) * Math.min(Math.abs(d), 70 * dt); if (s && !blocked(w, B.x + s, B.y, H)) B.x += s; } }
  // run
  const rolling = B.rollT > 0, target = rolling ? B.rollD * ROLL_V * Math.min(1.3, inp.spd || 1) : inp.mx * (B.climb ? 55 : speed), acc = rolling ? 4000 : B.ground || B.climb ? 1500 : 950;
  if (Math.abs(target - B.vx) <= acc * dt) B.vx = target; else B.vx += Math.sign(target - B.vx) * acc * dt;
  if (rolling) B.face = B.rollD; else if (inp.mx > 0.2) B.face = 1; else if (inp.mx < -0.2) B.face = -1;
  // jump: a little forgiveness at ledges (coyote) and for early presses (buffer)
  B.coyote = B.ground ? 0.1 : Math.max(0, B.coyote - dt); B.buf = inp.jump ? 0.12 : Math.max(0, B.buf - dt);
  B.wall = blocked(w, B.x + 1.5, B.y, H) ? 1 : blocked(w, B.x - 1.5, B.y, H) ? -1 : 0;
  // the claws only go into a wall that is there at chest height: a pebble by the boots or a nub by the helmet catches nobody in mid-air
  const chest = d => bodyPx(w, B.x + d * (BW / 2 + 1.5), B.y - 9) || bodyPx(w, B.x + d * (BW / 2 + 1.5), B.y - 15);
  B.cling = !B.ground && !swim && !B.climb && B.wall && inp.mx * B.wall > 0.3 && (B.cling === B.wall || chest(B.wall)) ? B.wall : 0;
  let jumped = false;
  if (B.buf > 0 && (B.coyote > 0 || swim)) { B.vy = swim ? -190 : -300 * jm; B.buf = 0; B.coyote = 0; jumped = true; }
  else if (B.buf > 0 && B.cling) { B.vy = -285 * jm; B.vx = -B.cling * 175; B.face = -B.cling; B.buf = 0; B.cling = 0; jumped = true; }
  // a jump in mid-air, for whoever can (the Spring Heel: inp.air of them before the boots touch something again)
  else if (inp.jump && (inp.air | 0) > (B.airJ | 0) && !B.ground && !B.climb && !swim) { B.vy = -270 * jm; B.buf = 0; B.airJ = (B.airJ | 0) + 1; jumped = true; out.air2 = 1; }
  if (B.ground || B.climb || B.cling || swim) B.airJ = 0;
  if (B.climb) { B.vy = -inp.my * 88; B.peakY = B.y; }
  else {
    B.vy += g * dt;
    if (!inp.jumpHeld && B.vy < 0 && !swim) B.vy += 900 * dt; // let go early: a shorter hop
    if (swim && inp.jumpHeld) B.vy = Math.max(-140, B.vy - 520 * dt);
    if (B.cling) B.vy = inp.my > 0.4 ? -72 : Math.min(B.vy, inp.my < -0.4 ? 160 : 42); // claws in the wall: hold up to climb
    B.vy = Math.min(B.vy, maxFall);
  }
  if (B.vy <= 0 || swim || B.cling || B.climb) B.peakY = B.y; // falls are measured from the top of the arc
  // move across, then down, in small steps against the grains
  const sx = B.vx * dt, sy = B.vy * dt;
  const nx = Math.max(1, Math.ceil(Math.abs(sx) / 2));
  for (let k = 0; k < nx; k++) {
    const x = B.x + sx / nx;
    if (!blocked(w, x, B.y, H)) { B.x = x; continue; }
    // walk up a bump or a slope of rubble without jumping; climbing, come up over the rim; in the air (not on the way up), make a ledge the boots all but cleared
    const most = B.ground && inp.flat ? 0 : B.ground || B.climb || B.cling ? STEP : !swim && B.vy > -90 ? LEDGE : 0; // (flat: a level tunnel stays level. What is left of the face burns in a moment: wait for it)
    let up = 0; for (let lift = 1; lift <= most; lift++) if (!blocked(w, x, B.y - lift, H)) { if (!blocked(w, B.x, B.y - lift, H)) up = lift; break; }
    if (up) { B.y -= up; B.x = x; B.lift += up; if (!B.ground && !B.climb) { B.vy = Math.max(B.vy, 0); B.cling = 0; } continue; }
    // duck under what is in the way of the helmet, and step up ducked if it takes both
    if (H > DUCK && (B.ground || B.climb) && !inp.busy) { // (busy: burning a tunnel. The face in front is about to go: wait for it rather than squeeze under what is left)
      let low = -1; for (let lift = 0; lift <= STEP; lift++) if (!blocked(w, x, B.y - lift, DUCK)) { if (!lift || !blocked(w, B.x, B.y - lift, DUCK)) low = lift; break; }
      if (low >= 0) { B.h = H = DUCK; B.y -= low; B.x = x; B.lift += low; continue; }
    }
    B.vx = 0; break;
  }
  const ny = Math.max(1, Math.ceil(Math.abs(sy) / 2)); const wasGround = B.ground; B.ground = false;
  for (let k = 0; k < ny; k++) {
    const y = B.y + sy / ny;
    // the top of a ladder is a floor, unless you're climbing down it
    if (sy > 0 && !B.climb && inp.my > -0.4) { const r = ladderAt(w, B.x, y); if (r && B.y <= r.y0 + 0.01 && y >= r.y0 && r.top) { B.y = r.y0; B.vy = 0; B.ground = true; break; } }
    if (!blocked(w, B.x, y, H)) { B.y = y; continue; }
    // on a ladder with the rim of a hatch in the way, up or down: lean toward the middle of the ladder and through
    if (B.climb && lad) { let slid = false; const d = Math.sign(ladMid - B.x); for (let o = 1; d && o <= 6 && !slid; o++) if (!blocked(w, B.x + d * o, y, H)) { B.x += d * o; B.y = y; slid = true; } if (slid) continue; }
    if (sy > 0) { B.y = Math.floor(y / CELL) * CELL; B.ground = true; if (B.climb && inp.my < 0) B.climb = false; }
    else {
      // climbing a wall under a lip: lean out around it. Jumping into the corner of a roof: slip past it
      let slid = false;
      if (B.cling) for (let o = 1; o <= 4 && !slid; o++) if (!blocked(w, B.x - B.cling * o, y, H)) { B.x -= B.cling * o; B.y = y; slid = true; }
      if (!slid && !B.climb) for (let o = 1; o <= 4 && !slid; o++) for (const d of [B.face, -B.face]) if (!blocked(w, B.x + d * o, y, H) && !blocked(w, B.x + d * o, B.y, H)) { B.x += d * o; B.y = y; slid = true; break; }
      if (slid) continue;
      B.y = (Math.floor((y - H) / CELL) + 1) * CELL + H;
    }
    B.vy = 0; break;
  }
  if (!B.ground && sy >= 0 && !B.climb && blocked(w, B.x, B.y + 1, H)) B.ground = true;
  // walking off a small drop: the boots stay on the ground instead of floating for a frame
  if (!B.ground && wasGround && !jumped && !swim && !B.climb && B.vy >= 0) {
    let y = Math.ceil(B.y / CELL - 0.001) * CELL;
    for (let k = 0; k < 3; k++, y += CELL) { if (blocked(w, B.x, y, H)) break; if (blocked(w, B.x, y + 1, H)) { B.lift -= y - B.y; B.y = y; B.ground = true; B.vy = 0; break; } }
  }
  if (B.ground && !wasGround) { out.land = B.y - B.peakY; B.peakY = B.y; }
  if (B.ground) B.peakY = B.y;
  // air: runs out with your head under water
  B.air = under ? Math.max(0, B.air - dt / 14) : Math.min(1, B.air + dt / 3);
  B.lift += (0 - B.lift) * Math.min(1, dt * 14);
  if (Math.abs(B.lift) < 0.3) B.lift = 0;
  return out;
}
