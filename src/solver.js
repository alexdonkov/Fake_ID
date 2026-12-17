// The level-testing bot. It plays a level against the real guard timetable and
// looks for the fastest route that grabs every objective and reaches the exit
// without ever being inside a guard's sight cone. Its eyesight rules are stricter
// than the game's (longer, wider cones), so a route it finds leaves the player slack.
//
// Search: breadth-first over time. Each tick the bot steps one tile or waits.

import { isSolid } from "./data.js";
import { PLAYER_SPEED, makePatrol, patrolAt, sees, visionFor } from "./patrol.js";

export const MINIGAME_SECONDS = { grab: 10, plant: 5, photo: 3 };
export const BOT_MARGIN = 1;

export function solveLevel(lv, diff, opts = {}) {
  const rows = lv.rows;
  const H = rows.length, W = rows[0].length, N = W * H;
  const dt = 1 / (opts.speed ?? PLAYER_SPEED);
  const maxSeconds = opts.maxSeconds ?? diff.levelSeconds * 0.6;
  const maxTicks = Math.ceil(maxSeconds / dt);
  const walk = new Uint8Array(N), exit = new Uint8Array(N), objAt = new Uint8Array(N);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const ch = rows[y][x];
    walk[y * W + x] = isSolid(ch) ? 0 : 1;
    exit[y * W + x] = ch === "E" ? 1 : 0;
  }
  const objs = lv.mission.objectives;
  objs.forEach((o, i) => {
    const [sx, sy] = lv.spots[o.spot];
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const x = sx + dx, y = sy + dy;
      if (x >= 0 && y >= 0 && x < W && y < H) objAt[y * W + x] |= 1 << i;
    }
  });
  const full = (1 << objs.length) - 1;
  const patrols = lv.guards.map(g => makePatrol(g.path, diff.guardSpeed));
  const vision = visionFor(diff, opts.margin ?? BOT_MARGIN);
  const reach = Math.ceil(vision.range) + 1;

  const dangerCache = new Map();
  function danger(half) {
    let d = dangerCache.get(half);
    if (d) return d;
    d = new Uint8Array(N);
    const t = (half * dt) / 2;
    for (const p of patrols) {
      const g = patrolAt(p, t);
      const gx = Math.round(g.x), gy = Math.round(g.y);
      for (let y = Math.max(0, gy - reach); y <= Math.min(H - 1, gy + reach); y++)
        for (let x = Math.max(0, gx - reach); x <= Math.min(W - 1, gx + reach); x++) {
          const i = y * W + x;
          if (walk[i] && !d[i] && sees(g, x, y, rows, vision)) d[i] = 1;
        }
    }
    dangerCache.set(half, d);
    return d;
  }

  const [sx, sy] = lv.spawn;
  const start = (objAt[sy * W + sx] & full) * N + sy * W + sx;
  if (danger(0)[sy * W + sx]) return { solved: false, seconds: null, path: [], waits: 0, reason: "spawn is watched" };

  const layers = [{ states: Int32Array.of(start), parents: Int32Array.of(-1) }];
  const stamp = new Int32Array((full + 1) * N).fill(-1);
  stamp[start] = 0;
  const moves = [0, 1, -1, W, -W];
  let goal = -1, goalTick = -1;

  for (let k = 0; k < maxTicks && goal < 0; k++) {
    const { states } = layers[k];
    const mid = danger(2 * k + 1), end = danger(2 * k + 2);
    const next = [], parents = [];
    for (let si = 0; si < states.length && goal < 0; si++) {
      const s = states[si];
      const pos = s % N, mask = (s - pos) / N;
      if (mid[pos]) continue;
      const px = pos % W;
      for (const m of moves) {
        const np = pos + m;
        if (m === 1 && px === W - 1) continue;
        if (m === -1 && px === 0) continue;
        if (np < 0 || np >= N || !walk[np] || mid[np] || end[np]) continue;
        const nm = mask | objAt[np];
        const ns = nm * N + np;
        if (stamp[ns] === k + 1) continue;
        stamp[ns] = k + 1;
        next.push(ns); parents.push(si);
        if (nm === full && exit[np]) { goal = next.length - 1; goalTick = k + 1; break; }
      }
    }
    if (!next.length) break;
    layers.push({ states: Int32Array.from(next), parents: Int32Array.from(parents) });
  }

  if (goal < 0) return { solved: false, seconds: null, path: [], waits: 0, reason: "no safe route in time" };
  const path = [];
  let waits = 0;
  for (let k = goalTick, i = goal; k >= 0; k--) {
    const pos = layers[k].states[i] % N;
    path.push([pos % W, Math.floor(pos / W)]);
    i = layers[k].parents[i];
  }
  path.reverse();
  for (let i = 1; i < path.length; i++) if (path[i][0] === path[i - 1][0] && path[i][1] === path[i - 1][1]) waits++;
  const gameSeconds = objs.reduce((s, o) => s + (MINIGAME_SECONDS[o.kind] || 0), 0);
  return { solved: true, seconds: goalTick * dt + gameSeconds, walkSeconds: goalTick * dt, path, waits };
}

// Would a player who ignores the guards and takes the shortest route get seen?
// Used to reject levels where the guards don't matter.
export function routeIsWatched(lv, diff) {
  const free = solveLevel({ ...lv, guards: [] }, diff, { maxSeconds: 999 });
  if (!free.solved) return true;
  const patrols = lv.guards.map(g => makePatrol(g.path, diff.guardSpeed));
  const vision = visionFor(diff, 0);
  const dt = 1 / PLAYER_SPEED;
  return free.path.some(([x, y], k) => patrols.some(p => sees(patrolAt(p, k * dt), x, y, lv.rows, vision)));
}
