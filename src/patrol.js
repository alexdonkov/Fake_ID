// Guard movement and eyesight, shared by the game and the level-testing bot so
// both play by exactly the same rules.
// Positions are in tiles; a whole number is the centre of that tile.

import { isSolid } from "./data.js";

export const PLAYER_SPEED = 3.5;   // tiles per second, walking (silent)
export const RUN_SPEED = 5.5;      // tiles per second, running (noisy)
export const CORNER_PAUSE = 0.6;   // seconds a guard stops at each corner
export const NEAR = 0.75;          // closer than this and a guard always notices you

export const DIR_VEC = { right: [1, 0], left: [-1, 0], down: [0, 1], up: [0, -1] };
export const DIR_ANGLE = { right: 0, down: Math.PI / 2, left: Math.PI, up: -Math.PI / 2 };

export function dirOf(dx, dy) {
  if (Math.abs(dx) >= Math.abs(dy)) return dx >= 0 ? "right" : "left";
  return dy > 0 ? "down" : "up";
}

// A patrol walks its points in a loop (the last point leads back to the first),
// pausing at every corner: first still facing where it came from, then where it goes next.
export function makePatrol(path, speed, pause = CORNER_PAUSE) {
  const n = path.length;
  const legs = [];
  let t = 0;
  for (let i = 0; i < n; i++) {
    const [ax, ay] = path[i], [bx, by] = path[(i + 1) % n];
    const len = Math.hypot(bx - ax, by - ay);
    if (len === 0 && n > 1) continue;
    const dur = len / speed;
    legs.push({ ax, ay, bx, by, dur, start: t, dir: len ? dirOf(bx - ax, by - ay) : ["right", "down", "left", "up"][i % 4] });
    t += dur + pause;
  }
  if (!legs.length) legs.push({ ax: path[0][0], ay: path[0][1], bx: path[0][0], by: path[0][1], dur: 0, start: 0, dir: "down" });
  return { legs, pause, cycle: Math.max(t, pause) };
}

export function patrolAt(p, time) {
  const tt = ((time % p.cycle) + p.cycle) % p.cycle;
  const { legs, pause } = p;
  for (let i = 0; i < legs.length; i++) {
    const L = legs[i];
    const local = tt - L.start;
    if (local < L.dur) {
      const f = local / L.dur;
      return { x: L.ax + (L.bx - L.ax) * f, y: L.ay + (L.by - L.ay) * f, dir: L.dir, moving: true };
    }
    if (local < L.dur + pause || i === legs.length - 1) {
      const next = legs[(i + 1) % legs.length];
      const dir = local - L.dur < pause / 2 ? L.dir : next.dir;
      return { x: L.bx, y: L.by, dir, moving: false };
    }
  }
  const L = legs[0];
  return { x: L.ax, y: L.ay, dir: L.dir, moving: false };
}

export function solidAt(rows, x, y) {
  const r = rows[Math.round(y)];
  if (!r) return true;
  const ch = r[Math.round(x)];
  return ch === undefined || isSolid(ch);
}

export function clearLine(rows, ax, ay, bx, by) {
  const d = Math.hypot(bx - ax, by - ay);
  const steps = Math.ceil(d / 0.25);
  for (let i = 1; i < steps; i++) {
    const f = i / steps;
    if (solidAt(rows, ax + (bx - ax) * f, ay + (by - ay) * f)) return false;
  }
  return true;
}

// vision: { range (tiles), half (radians either side of facing), near (tiles) }
export function visionFor(diff, margin = 0) {
  return { range: diff.range / 16 + margin * 0.5, half: diff.half + margin * 0.1, near: NEAR + margin * 0.35 };
}

export function sees(g, px, py, rows, vision) {
  const dx = px - g.x, dy = py - g.y;
  const d = Math.hypot(dx, dy);
  if (d < vision.near) return true;
  if (d > vision.range) return false;
  let a = Math.atan2(dy, dx) - DIR_ANGLE[g.dir];
  a = Math.atan2(Math.sin(a), Math.cos(a));
  if (Math.abs(a) > vision.half) return false;
  return clearLine(rows, g.x, g.y, px, py);
}

// End points of the sight cone, for drawing it.
export function coneRays(g, rows, vision, n = 20) {
  const pts = [];
  const base = DIR_ANGLE[g.dir];
  for (let i = 0; i <= n; i++) {
    const a = base - vision.half + (2 * vision.half * i) / n;
    const cx = Math.cos(a), cy = Math.sin(a);
    let d = 0;
    while (d < vision.range) {
      const nd = Math.min(vision.range, d + 0.125);
      if (solidAt(rows, g.x + cx * nd, g.y + cy * nd)) break;
      d = nd;
    }
    pts.push([g.x + cx * d, g.y + cy * d]);
  }
  return pts;
}
