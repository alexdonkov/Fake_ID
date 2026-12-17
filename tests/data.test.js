import { test } from "node:test";
import assert from "node:assert/strict";
import { MAPS, MISSIONS, SKINS, DIFFICULTIES, GUARD_PERSONAS, isSolid } from "../src/data.js";

const W = 20, H = 16;

function walkable(map, x, y) {
  return y >= 0 && y < H && x >= 0 && x < W && !isSolid(map.rows[y][x]);
}

function reachableFrom(map, [sx, sy]) {
  const seen = new Set([`${sx},${sy}`]), queue = [[sx, sy]];
  while (queue.length) {
    const [x, y] = queue.shift();
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const nx = x + dx, ny = y + dy, k = `${nx},${ny}`;
      if (!seen.has(k) && walkable(map, nx, ny)) { seen.add(k); queue.push([nx, ny]); }
    }
  }
  return seen;
}

test("there are three maps, each 20x16 and walled in", () => {
  assert.equal(MAPS.length, 3);
  for (const m of MAPS) {
    assert.equal(m.rows.length, H, m.id);
    for (const r of m.rows) assert.equal(r.length, W, `${m.id}: ${r}`);
    for (let x = 0; x < W; x++) { assert.ok(isSolid(m.rows[0][x]), `${m.id} top ${x}`); assert.ok(isSolid(m.rows[H - 1][x]), `${m.id} bottom ${x}`); }
    for (let y = 0; y < H; y++) { assert.ok(isSolid(m.rows[y][0]), `${m.id} left ${y}`); assert.ok(isSolid(m.rows[y][W - 1]), `${m.id} right ${y}`); }
  }
});

test("every map names its four rooms and gives each room tags", () => {
  for (const m of MAPS) {
    assert.equal(m.rooms.length, 2);
    for (const row of m.rooms) {
      assert.equal(row.length, 2);
      for (const room of row) { assert.ok(room.name.length > 0 && room.name.length <= 18, room.name); assert.ok(room.tags.length >= 3); }
    }
    assert.ok(m.depts.length >= 3, m.id);
  }
});

test("spawn is walkable and an exit can be reached from it", () => {
  for (const m of MAPS) {
    assert.ok(walkable(m, ...m.spawn), m.id);
    const seen = reachableFrom(m, m.spawn);
    const exits = [];
    m.rows.forEach((r, y) => [...r].forEach((ch, x) => { if (ch === "E") exits.push(`${x},${y}`); }));
    assert.ok(exits.length > 0, `${m.id} has no exit`);
    assert.ok(exits.some(e => seen.has(e)), `${m.id} exit unreachable`);
  }
});

test("each map has the three guards on straight patrol routes over floor", () => {
  for (const m of MAPS) {
    assert.deepEqual(m.guards.map(g => g.id).sort(), ["boris", "dee", "penn"]);
    for (const g of m.guards) {
      assert.ok(g.path.length >= 2);
      for (let i = 0; i < g.path.length; i++) {
        const [ax, ay] = g.path[i], [bx, by] = g.path[(i + 1) % g.path.length];
        assert.ok(ax === bx || ay === by, `${m.id}/${g.id} leg ${i} is diagonal`);
        const steps = Math.max(Math.abs(bx - ax), Math.abs(by - ay));
        for (let s = 0; s <= steps; s++) {
          const x = ax + Math.sign(bx - ax) * s, y = ay + Math.sign(by - ay) * s;
          assert.ok(walkable(m, x, y), `${m.id}/${g.id} walks into ${m.rows[y][x]} at ${x},${y}`);
        }
      }
    }
  }
});

test("every map has at least three missions of different kinds", () => {
  for (const m of MAPS) {
    const ms = MISSIONS.filter(x => x.map === m.id);
    assert.ok(ms.length >= 3, m.id);
    assert.ok(new Set(ms.map(x => x.kind)).size >= 3, `${m.id} needs grab, plant and photo missions`);
  }
});

test("every mission objective is a solid object you can walk up to", () => {
  for (const mi of MISSIONS) {
    const m = MAPS.find(x => x.id === mi.map);
    assert.ok(m, `${mi.id} has unknown map`);
    assert.ok(mi.name && mi.brief && mi.objectives.length >= 1, mi.id);
    const seen = reachableFrom(m, m.spawn);
    for (const o of mi.objectives) {
      assert.ok(["grab", "plant", "photo"].includes(o.kind), `${mi.id} kind ${o.kind}`);
      const spot = m.spots[o.spot];
      assert.ok(spot, `${mi.id}: no spot ${o.spot}`);
      const [x, y] = spot;
      assert.ok(isSolid(m.rows[y][x]) && m.rows[y][x] !== "#", `${mi.id}: spot ${o.spot} is ${m.rows[y][x]}`);
      const touch = [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([dx, dy]) => seen.has(`${x + dx},${y + dy}`));
      assert.ok(touch, `${mi.id}: can't reach ${o.spot}`);
    }
    if (mi.kind === "grab") assert.ok(mi.carry, `${mi.id} needs carry text`);
  }
});

test("four outfits, each with a head style, colors and a perk", () => {
  assert.equal(SKINS.length, 4);
  for (const s of SKINS) {
    assert.ok(["fedora", "cap", "beanie", "hair"].includes(s.head), s.id);
    for (const k of ["k", "s", "h", "H", "c", "C", "w", "p", "f", "g", "r"]) assert.match(s.colors[k], /^#[0-9a-f]{6}$/i, `${s.id}.${k}`);
    assert.ok(s.perk && s.desc, s.id);
  }
});

test("difficulty ramps from easy to hard", () => {
  const { easy, medium, hard } = DIFFICULTIES;
  assert.ok(easy.guardSpeed < medium.guardSpeed && medium.guardSpeed < hard.guardSpeed);
  assert.ok(easy.excuseSeconds > medium.excuseSeconds && medium.excuseSeconds > hard.excuseSeconds);
  assert.ok(easy.chances > medium.chances && medium.chances > hard.chances);
  assert.equal(medium.guardSpeed, 2);
  assert.equal(medium.excuseSeconds, 15);
  assert.equal(medium.chances, 2);
  assert.equal(medium.levelSeconds, 240);
});

test("each guard persona has a name, a temper and lines", () => {
  for (const id of ["boris", "dee", "penn"]) {
    const g = GUARD_PERSONAS[id];
    assert.ok(g.name && g.persona && g.first && g.again, id);
  }
});
