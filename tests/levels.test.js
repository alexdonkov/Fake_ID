import { test } from "node:test";
import assert from "node:assert/strict";
import { generateLevel, LEVEL_RULES, classicLevels, levelFromEntry } from "../src/levelgen.js";
import { solveLevel } from "../src/solver.js";
import { makePatrol, patrolAt } from "../src/patrol.js";
import { LEVELS } from "../src/levels.js";
import { DIFFICULTIES, isSolid } from "../src/data.js";

const W = 20, H = 16;
const MODES = ["easy", "medium", "hard"];
const walkable = (lv, x, y) => y >= 0 && y < H && x >= 0 && x < W && !isSolid(lv.rows[y][x]);
const screenOf = (x, y) => `${Math.floor(x / 10)},${Math.floor(y / 8)}`;

function reach(lv) {
  const [sx, sy] = lv.spawn, seen = new Set([`${sx},${sy}`]), q = [[sx, sy]];
  while (q.length) {
    const [x, y] = q.shift();
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const k = `${x + dx},${y + dy}`;
      if (!seen.has(k) && walkable(lv, x + dx, y + dy)) { seen.add(k); q.push([x + dx, y + dy]); }
    }
  }
  return seen;
}

test("a patrol walks its loop, pauses at corners and faces where it goes", () => {
  const p = makePatrol([[0, 0], [4, 0], [4, 2]], 2);
  assert.deepEqual(patrolAt(p, 0), { x: 0, y: 0, dir: "right", moving: true });
  const mid = patrolAt(p, 1);
  assert.equal(mid.x, 2); assert.equal(mid.dir, "right");
  const corner = patrolAt(p, 2.2);
  assert.equal(corner.x, 4); assert.equal(corner.moving, false);
  assert.equal(patrolAt(p, 2.8).dir, "down");
  assert.deepEqual(patrolAt(p, p.cycle), patrolAt(p, 0));
});

test("generation is deterministic for a seed", () => {
  assert.deepEqual(generateLevel({ mode: "medium", level: 2, seed: 123 }), generateLevel({ mode: "medium", level: 2, seed: 123 }));
  assert.notDeepEqual(generateLevel({ mode: "medium", level: 2, seed: 123 }).rows, generateLevel({ mode: "medium", level: 2, seed: 124 }).rows);
});

test("generated maps follow the rules of their mode", () => {
  for (const mode of MODES) {
    const rules = LEVEL_RULES[mode];
    for (let seed = 1; seed <= 12; seed++) {
      const level = 1 + (seed % 6);
      const lv = generateLevel({ mode, level, seed });
      const tag = `${mode} L${level} seed ${seed}`;
      assert.equal(lv.rows.length, H, tag);
      for (const r of lv.rows) assert.equal(r.length, W, tag);
      for (let x = 0; x < W; x++) assert.ok(isSolid(lv.rows[0][x]) && isSolid(lv.rows[H - 1][x]), tag);
      for (let y = 0; y < H; y++) assert.ok(isSolid(lv.rows[y][0]) && isSolid(lv.rows[y][W - 1]), tag);
      assert.equal(lv.guards.length, rules.guards, tag);
      assert.ok(walkable(lv, ...lv.spawn), tag);
      const spawnRoom = screenOf(...lv.spawn);
      const seen = reach(lv);
      assert.ok(lv.rows.some((r, y) => [...r].some((ch, x) => ch === "E" && seen.has(`${x},${y}`))), `${tag}: exit`);
      for (const g of lv.guards) {
        for (const [x, y] of g.path) assert.notEqual(screenOf(x, y), spawnRoom, `${tag}: guard in spawn room`);
        for (let i = 0; i < g.path.length; i++) {
          const [ax, ay] = g.path[i], [bx, by] = g.path[(i + 1) % g.path.length];
          assert.ok(ax === bx || ay === by, `${tag}: diagonal patrol`);
          const n = Math.max(Math.abs(bx - ax), Math.abs(by - ay));
          for (let s = 0; s <= n; s++) assert.ok(walkable(lv, ax + Math.sign(bx - ax) * s, ay + Math.sign(by - ay) * s), `${tag}: patrol through furniture`);
        }
      }
      const m = lv.mission;
      assert.equal(m.objectives.length, rules.objectives[m.kind], `${tag}: objective count`);
      for (const o of m.objectives) {
        const [x, y] = lv.spots[o.spot];
        assert.ok(isSolid(lv.rows[y][x]) && lv.rows[y][x] !== "#", `${tag}: spot ${o.spot}`);
        assert.ok([[1, 0], [-1, 0], [0, 1], [0, -1]].some(([dx, dy]) => seen.has(`${x + dx},${y + dy}`)), `${tag}: spot unreachable`);
        assert.notEqual(screenOf(x, y), spawnRoom, `${tag}: objective in spawn room`);
      }
      assert.equal(lv.rooms.length, 2);
      assert.ok(lv.rooms.flat().every(r => r.name && r.tags.length >= 3), tag);
    }
  }
});

test("the bot clears an open level and gives up when a guard watches the only way through", () => {
  const rows = [
    "####################",
    "#........##........#",
    "#........##........#",
    "#.........S........#",
    "#........##........#",
    "#........##........#",
    "#........##........#",
    "####################",
  ];
  const base = {
    rows: [...rows, ...Array(7).fill("#..................#").map((r, i) => (i === 5 ? "#EE................#" : r)), "####################"],
    spawn: [3, 12], spots: { s: [10, 3] }, guards: [],
    mission: { kind: "grab", objectives: [{ kind: "grab", spot: "s" }] },
  };
  base.rows[7] = "####..##############";
  const free = solveLevel(base, DIFFICULTIES.medium);
  assert.equal(free.solved, true);
  assert.ok(free.seconds > 0 && free.path.length > 1);
  // the only tile next to the vault is (9,3); this guard paces on top of it
  const watched = { ...base, guards: [{ id: "penn", path: [[8, 3], [9, 3]] }] };
  assert.equal(solveLevel(watched, DIFFICULTIES.hard, { maxSeconds: 60 }).solved, false);
});

test("every released level was generated, then cleared by the bot in time", () => {
  for (const mode of MODES) {
    const entries = LEVELS.filter(e => e.mode === mode).sort((a, b) => a.level - b.level);
    assert.ok(entries.length >= 6, `${mode} needs 6 levels`);
    assert.deepEqual(entries.map(e => e.level), entries.map((_, i) => i + 1));
    const kinds = new Set(), themes = new Set();
    for (const e of entries) {
      const lv = levelFromEntry(e);
      kinds.add(lv.mission.kind); themes.add(lv.theme);
      const run = solveLevel(lv, DIFFICULTIES[mode]);
      assert.equal(run.solved, true, `${mode} L${e.level} seed ${e.seed} is not beatable`);
      assert.ok(run.seconds <= DIFFICULTIES[mode].levelSeconds * 0.6, `${mode} L${e.level}: bot needed ${run.seconds}s`);
      assert.equal(Math.round(run.seconds), e.botSeconds, `${mode} L${e.level}: stale bot time`);
    }
    assert.equal(kinds.size, 3, `${mode} needs grab, plant and photo levels`);
    assert.equal(themes.size, 3, `${mode} needs all three themes`);
  }
});

test("the classic maps are beatable by the bot on every mode", () => {
  for (const mode of MODES) {
    for (const lv of classicLevels()) {
      const run = solveLevel(lv, DIFFICULTIES[mode]);
      assert.equal(run.solved, true, `${lv.name} / ${lv.mission.name} on ${mode}`);
    }
  }
});
