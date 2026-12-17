// Level generator. Builds a 2 x 2 room building from a seed, following the rules
// of the chosen mode. Generation is deterministic: the same mode, level and seed
// always give the same building. Whether a level can actually be beaten is checked
// separately by the bot in solver.js (see forge.js and scripts/build-levels.mjs).

import { MAPS, MISSIONS, isSolid } from "./data.js";

export const MODES = ["easy", "medium", "hard"];
export const THEMES = ["office", "lab", "museum"];
export const KINDS = ["grab", "plant", "photo"];
export const GUARD_IDS = ["boris", "dee", "penn", "kit"];

export const LEVEL_RULES = {
  easy:   { guards: 2, objectives: { grab: 1, plant: 2, photo: 2 }, doorWidths: [2],    dropDoor: 0,   extraClutter: 0, challenge: 1 },
  medium: { guards: 3, objectives: { grab: 1, plant: 2, photo: 3 }, doorWidths: [1, 2], dropDoor: 0.3, extraClutter: 1, challenge: 2 },
  hard:   { guards: 4, objectives: { grab: 1, plant: 3, photo: 4 }, doorWidths: [1, 1, 2], dropDoor: 0.5, extraClutter: 2, challenge: 3 },
};

export const RULE_TEXT = [
  "The building is four rooms inside one closed outer wall.",
  "You start next to the exit, and no guard patrols your start room.",
  "Every floor tile connects to every other; every objective has a free tile beside it.",
  "Guards patrol straight lines over open floor.",
  "A bot must clear the level without being seen, in 60% of the time limit.",
  "From level 2 on, walking straight to the goals must get you spotted.",
];

// [char, placement, width, height, min, max]
const ROOMS = {
  office: {
    exitName: "elevator",
    entrance: { name: "LOBBY", floor: ".", tags: ["elevator", "deliver", "package", "visitor", "lost", "exit", "reception", "taxi", "асансьор", "доставк", "посетител"],
      items: [["P", "corner", 1, 1, 1, 2], ["D", "wall", 2, 1, 1, 1], ["W", "wall", 1, 1, 0, 1]] },
    vault: "DIRECTOR'S OFFICE",
    pool: [
      { name: "RECORDS ROOM", floor: ".", tags: ["record", "file", "archive", "folder", "document", "audit", "cabinet", "папк", "архив", "документ"],
        items: [["F", "wall", 1, 1, 4, 6], ["F", "free", 2, 1, 1, 2]] },
      { name: "DIRECTOR'S OFFICE", floor: ",", tags: ["director", "boss", "meeting", "signature", "sign", "plant", "office", "директор", "шеф", "подпис"],
        items: [["D", "free", 2, 1, 1, 1], ["P", "corner", 1, 1, 1, 2], ["F", "wall", 1, 1, 1, 2]] },
      { name: "OPEN PLAN", floor: ",", tags: ["desk", "printer", "laptop", "computer", "charger", "forgot", "keys", "chair", "бюро", "принтер", "лаптоп", "забрав"],
        items: [["D", "free", 2, 1, 2, 3], ["P", "corner", 1, 1, 0, 2]] },
      { name: "BREAK ROOM", floor: ".", tags: ["coffee", "kitchen", "fridge", "lunch", "snack", "microwave", "water", "кафе", "кухн", "обяд"],
        items: [["W", "wall", 1, 1, 1, 1], ["T", "free", 2, 1, 1, 2], ["P", "corner", 1, 1, 1, 2]] },
      { name: "MEETING ROOM", floor: ",", tags: ["meeting", "board", "presentation", "projector", "chair", "client", "среща", "презентац", "борд"],
        items: [["T", "free", 3, 2, 1, 1], ["P", "corner", 1, 1, 1, 2], ["F", "wall", 1, 1, 0, 1]] },
      { name: "MAILROOM", floor: ".", tags: ["mail", "package", "parcel", "deliver", "letter", "stamp", "courier", "поща", "пакет", "писм"],
        items: [["F", "wall", 1, 1, 2, 4], ["D", "free", 2, 1, 1, 2]] },
    ],
    grab: "S", plant: ["D"], photo: ["F", "D"],
    labels: { S: "PLANS", D: "DESK", F: "FILES", plant: "BUG" },
    loot: "PLANS", carry: "a folder stamped TOP SECRET",
    names: { grab: ["THE PLANS", "SAFE BET", "TOP SECRET"], plant: ["BUG THE BOSS", "WIRETAP", "SMALL EARS"], photo: ["PAPER TRAIL", "SNAP DECISION", "FILE FOOTAGE"] },
  },
  lab: {
    exitName: "airlock",
    entrance: { name: "ENTRANCE", floor: ".", tags: ["visitor", "deliver", "package", "badge", "lost", "reception", "doctor", "посетител", "доставк", "пропуск"],
      items: [["P", "corner", 1, 1, 1, 2], ["T", "wall", 2, 1, 1, 1]] },
    vault: "SERVER ROOM",
    pool: [
      { name: "CLEAN ROOM", floor: ".", tags: ["sample", "experiment", "sterile", "robot", "test", "research", "lab", "проба", "експеримент", "робот"],
        items: [["T", "free", 2, 1, 2, 3], ["M", "wall", 1, 1, 1, 2]] },
      { name: "SERVER ROOM", floor: ",", tags: ["server", "rack", "network", "cable", "backup", "wifi", "update", "сървър", "мреж", "кабел"],
        items: [["R", "wall", 1, 1, 3, 5], ["R", "free", 1, 2, 1, 2]] },
      { name: "WORKSHOP", floor: ".", tags: ["tool", "robot", "part", "repair", "prototype", "weld", "screw", "инструмент", "ремонт", "робот"],
        items: [["T", "free", 2, 1, 1, 2], ["M", "wall", 1, 1, 2, 3]] },
      { name: "ROBOT BAY", floor: ",", tags: ["robot", "battery", "charge", "arm", "sensor", "calibrat", "робот", "батери", "сензор"],
        items: [["M", "free", 1, 1, 2, 4], ["M", "wall", 1, 1, 1, 2]] },
      { name: "COLD STORAGE", floor: ".", tags: ["freezer", "sample", "ice", "cold", "temperature", "storage", "фризер", "проба", "студ"],
        items: [["F", "wall", 1, 1, 3, 5], ["T", "free", 2, 1, 0, 1]] },
    ],
    grab: "S", plant: ["R", "M"], photo: ["M", "T", "R"],
    labels: { S: "CHIP", R: "RACK", M: "ROBOT", T: "BENCH", plant: "VIRUS" },
    loot: "CHIP", carry: "a glowing prototype chip",
    names: { grab: ["PROTOTYPE", "CHIP SHOT", "HOT CHIP"], plant: ["SERVER SABOTAGE", "VIRAL", "GLITCH NIGHT"], photo: ["LAB NOTES", "SPY CAM", "DATA DIVE"] },
  },
  museum: {
    exitName: "staff door",
    entrance: { name: "FOYER", floor: ".", tags: ["ticket", "tour", "lost", "visitor", "gift", "coat", "deliver", "билет", "посетител", "загуб"],
      items: [["P", "corner", 1, 1, 1, 2], ["B", "free", 2, 1, 0, 1]] },
    vault: "GEM VAULT",
    pool: [
      { name: "SCULPTURE HALL", floor: ".", tags: ["statue", "sculpture", "dust", "clean", "restor", "marble", "tour", "статуя", "скулпт", "реставр"],
        items: [["A", "free", 1, 1, 2, 3], ["B", "free", 2, 1, 0, 1]] },
      { name: "GEM VAULT", floor: ",", tags: ["gem", "inspection", "insurance", "alarm", "security", "check", "vault", "скъпоцен", "аларм", "застрах"],
        items: [["C", "free", 1, 1, 2, 4]] },
      { name: "GALLERY", floor: ".", tags: ["painting", "frame", "light", "restor", "exhibit", "art", "curator", "картин", "рамк", "изложб"],
        items: [["A", "wall", 1, 1, 3, 5], ["B", "free", 2, 1, 1, 1]] },
      { name: "DINO HALL", floor: ",", tags: ["fossil", "dinosaur", "bone", "skeleton", "exhibit", "school", "фосил", "динозавър", "кост"],
        items: [["A", "free", 2, 2, 1, 1], ["C", "wall", 1, 1, 1, 2]] },
      { name: "ARMOR WING", floor: ".", tags: ["armor", "sword", "knight", "shield", "exhibit", "polish", "броня", "меч", "рицар"],
        items: [["A", "wall", 1, 1, 2, 4], ["C", "free", 1, 1, 1, 2]] },
    ],
    grab: "S", plant: ["A"], photo: ["C", "A"],
    labels: { S: "GEM", A: "ART", C: "CASE", plant: "FAKE" },
    loot: "GEM", carry: "a glittering blue gem",
    names: { grab: ["STAR GEM", "ROCK STAR", "BLUE MOON"], plant: ["THE SWAP", "FAKE IT", "FORGERY NIGHT"], photo: ["ALARM CODES", "GALLERY SNAPS", "PICTURE PERFECT"] },
  },
};

function rng(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const W = 20, H = 16;
const N4 = [[1, 0], [-1, 0], [0, 1], [0, -1]];
const box = (sx, sy) => ({ sx, sy, x0: sx * 10 + 1, x1: sx * 10 + 8, y0: sy * 8 + 1, y1: sy * 8 + 6 });
const walkable = (g, x, y) => x >= 0 && y >= 0 && x < W && y < H && !isSolid(g[y][x]);

function connected(g, spawn) {
  let total = 0;
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (!isSolid(g[y][x])) total++;
  const seen = new Uint8Array(W * H);
  const q = [spawn];
  seen[spawn[1] * W + spawn[0]] = 1;
  let n = 0;
  while (q.length) {
    const [x, y] = q.pop();
    n++;
    for (const [dx, dy] of N4) {
      const nx = x + dx, ny = y + dy;
      if (walkable(g, nx, ny) && !seen[ny * W + nx]) { seen[ny * W + nx] = 1; q.push([nx, ny]); }
    }
  }
  return n === total;
}

export function generateLevel({ mode = "medium", level = 1, seed = 1, theme, kind } = {}) {
  const rules = LEVEL_RULES[mode] || LEVEL_RULES.medium;
  const mi = MODES.indexOf(mode);
  theme = theme || THEMES[(level - 1) % 3];
  kind = kind || KINDS[(level - 1 + Math.floor((level - 1) / 3)) % 3];
  const rand = rng((seed * 2654435761) ^ (level * 40503) ^ ((mi + 1) * 97003));
  for (let attempt = 0; attempt < 60; attempt++) {
    const lv = attemptLevel(rand, { mode, level, seed, theme, kind, rules });
    if (lv) return lv;
  }
  throw new Error(`could not generate ${mode} level ${level} with seed ${seed}`);
}

function attemptLevel(rand, { mode, level, seed, theme, kind, rules }) {
  const T = ROOMS[theme];
  const ri = (a, b) => a + Math.floor(rand() * (b - a + 1));
  const pick = arr => arr[Math.floor(rand() * arr.length)];
  const shuffle = arr => { const a = [...arr]; for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rand() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };

  const g = Array.from({ length: H }, () => Array(W).fill("#"));
  const reserved = new Set();
  const res = (x, y) => reserved.add(y * W + x);

  // rooms
  const screens = [[0, 0], [1, 0], [0, 1], [1, 1]];
  const [ssx, ssy] = pick(screens);
  const others = screens.filter(([x, y]) => x !== ssx || y !== ssy);
  let pool = shuffle(T.pool);
  if (kind === "grab") pool = [pool.find(r => r.name === T.vault), ...pool.filter(r => r.name !== T.vault)];
  const chosen = pool.slice(0, 3);
  const order = shuffle([0, 1, 2]);
  const roomAt = {};
  roomAt[`${ssx},${ssy}`] = T.entrance;
  others.forEach((s, i) => { roomAt[s.join(",")] = chosen[order[i]]; });
  for (const [sx, sy] of screens) {
    const b = box(sx, sy), r = roomAt[`${sx},${sy}`];
    for (let y = b.y0; y <= b.y1; y++) for (let x = b.x0; x <= b.x1; x++) g[y][x] = r.floor;
  }

  // doors: four possible, maybe drop one (the building stays connected)
  const doors = [
    { a: [0, 0], b: [1, 0], axis: "h" }, { a: [0, 1], b: [1, 1], axis: "h" },
    { a: [0, 0], b: [0, 1], axis: "v" }, { a: [1, 0], b: [1, 1], axis: "v" },
  ];
  const dropped = rand() < rules.dropDoor ? ri(0, 3) : -1;
  const doorFronts = [];
  doors.forEach((d, i) => {
    if (i === dropped) return;
    const w = pick(rules.doorWidths);
    if (d.axis === "h") {
      const sy = d.a[1], y = ri(sy * 8 + 2, sy * 8 + 5 - (w - 1));
      for (let k = 0; k < w; k++) {
        g[y + k][9] = g[y + k][10] = ".";
        for (const x of [7, 8, 11, 12]) res(x, y + k);
        doorFronts.push([8, y + k], [11, y + k]);
      }
    } else {
      const sx = d.a[0], x = ri(sx * 10 + 2, sx * 10 + 7 - (w - 1));
      for (let k = 0; k < w; k++) {
        g[7][x + k] = g[8][x + k] = ".";
        for (const y of [5, 6, 9, 10]) res(x + k, y);
        doorFronts.push([x + k, 6], [x + k, 9]);
      }
    }
  });

  // exit and spawn in the start room
  const ey = ssy === 0 ? 1 : 14;
  const exits = ssx === 0 ? [[1, ey], [2, ey]] : [[17, ey], [18, ey]];
  for (const [x, y] of exits) { g[y][x] = "E"; res(x, y); res(x, ssy === 0 ? y + 1 : y - 1); }
  const spawn = [ssx === 0 ? 4 : 15, ssy === 0 ? 2 : 13];
  for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) res(spawn[0] + dx, spawn[1] + dy);

  function place(b, ch, at, w, h, tries = 30) {
    for (let t = 0; t < tries; t++) {
      let x, y;
      if (at === "wall") {
        const side = ri(0, 3);
        if (side === 0) { y = b.y0; x = ri(b.x0, b.x1 - w + 1); }
        else if (side === 1) { y = b.y1 - h + 1; x = ri(b.x0, b.x1 - w + 1); }
        else if (side === 2) { x = b.x0; y = ri(b.y0, b.y1 - h + 1); }
        else { x = b.x1 - w + 1; y = ri(b.y0, b.y1 - h + 1); }
      } else if (at === "corner") {
        x = rand() < 0.5 ? b.x0 : b.x1 - w + 1;
        y = rand() < 0.5 ? b.y0 : b.y1 - h + 1;
      } else if (at === "top") {
        y = rand() < 0.5 ? b.y0 : b.y1 - h + 1;
        x = ri(b.x0 + 1, b.x1 - w);
      } else {
        if (b.x1 - w < b.x0 + 1 || b.y1 - h < b.y0 + 1) return null;
        x = ri(b.x0 + 1, b.x1 - w);
        y = ri(b.y0 + 1, b.y1 - h);
      }
      let ok = true;
      for (let yy = y; yy < y + h && ok; yy++) for (let xx = x; xx < x + w && ok; xx++) {
        if (xx < b.x0 || xx > b.x1 || yy < b.y0 || yy > b.y1 || isSolid(g[yy][xx]) || g[yy][xx] === "E" || reserved.has(yy * W + xx)) ok = false;
      }
      if (!ok) continue;
      const saved = [];
      for (let yy = y; yy < y + h; yy++) for (let xx = x; xx < x + w; xx++) { saved.push(g[yy][xx]); g[yy][xx] = ch; }
      if (connected(g, spawn)) return [x, y];
      let i = 0;
      for (let yy = y; yy < y + h; yy++) for (let xx = x; xx < x + w; xx++) g[yy][xx] = saved[i++];
    }
    return null;
  }

  // objectives first, so clutter can never block them
  const nObj = rules.objectives[kind];
  const objRooms = shuffle(others);
  if (kind === "grab") objRooms.sort((a, b) => (roomAt[b.join(",")].name === T.vault) - (roomAt[a.join(",")].name === T.vault));
  const spots = {}, objectives = [], objRoomNames = [];
  for (let i = 0; i < nObj; i++) {
    const s = objRooms[i % objRooms.length];
    const b = box(...s);
    const ch = kind === "grab" ? T.grab : pick(kind === "plant" ? T.plant : T.photo);
    const at = kind === "grab" ? "top" : rand() < 0.5 ? "wall" : "free";
    const p = place(b, ch, at, 1, 1) || place(b, ch, "free", 1, 1) || place(b, ch, "wall", 1, 1);
    if (!p) return null;
    const [x, y] = p;
    for (const [dx, dy] of N4) if (walkable(g, x + dx, y + dy)) res(x + dx, y + dy);
    const id = `o${i + 1}`;
    spots[id] = [x, y];
    const label = kind === "grab" ? T.loot : kind === "plant" ? T.labels.plant : T.labels[ch];
    objectives.push({ kind, spot: id, label });
    objRoomNames.push(roomAt[s.join(",")].name);
  }

  // furniture
  for (const [sx, sy] of screens) {
    const r = roomAt[`${sx},${sy}`], b = box(sx, sy);
    r.items.forEach(([ch, at, w, h, min, max], idx) => {
      const extra = idx === 0 && r !== T.entrance ? Math.floor(((level - 1) / 2) * (rules.extraClutter / 2)) : 0;
      const n = ri(min, max) + extra;
      for (let k = 0; k < n; k++) place(b, ch, at, w, h, 12);
    });
  }

  // guards, one per room first, then extras; never in the start room
  const guardRooms = [];
  const roomOrder = shuffle(others);
  for (let i = 0; i < rules.guards; i++) guardRooms.push(roomOrder[i % roomOrder.length]);
  const ids = shuffle(GUARD_IDS.slice(0, rules.guards));
  const guards = [];
  const used = new Map();
  for (let i = 0; i < guardRooms.length; i++) {
    const s = guardRooms[i], key = s.join(",");
    const b = box(...s);
    const near = [...Object.values(spots), ...doorFronts].filter(([x, y]) => x >= b.x0 - 1 && x <= b.x1 + 1 && y >= b.y0 - 1 && y <= b.y1 + 1);
    const taken = used.get(key) || new Set();
    const path = choosePatrol(g, b, near, taken, rand, level);
    if (!path) return null;
    for (const t of pathTiles(path)) taken.add(t);
    used.set(key, taken);
    guards.push({ id: ids[i], path });
  }

  const rooms = [[0, 1].map(sx => roomAt[`${sx},0`]), [0, 1].map(sx => roomAt[`${sx},1`])].map(row => row.map(r => ({ name: r.name, tags: r.tags })));
  const uniqueRooms = [...new Set(objRoomNames)];
  const name = pick(T.names[kind]);
  const brief = kind === "grab"
    ? `Crack the safe in the ${objRoomNames[0]}, grab the ${T.loot}, then out by the ${T.exitName}.`
    : kind === "plant"
      ? `Plant ${nObj} ${T.labels.plant}S: ${uniqueRooms.join(", ")}. Then out by the ${T.exitName}.`
      : `Snap ${nObj} photos: ${uniqueRooms.join(", ")}. Then out by the ${T.exitName}.`;
  const map = MAPS.find(m => m.id === theme);
  return {
    id: `${mode}-${level}-${seed}`,
    name: `${mode.toUpperCase()} ${level}`,
    mode, level, seed, theme, generated: true,
    rows: g.map(r => r.join("")),
    rooms, spawn, spots, guards,
    exitName: T.exitName,
    depts: map.depts,
    challenge: rules.challenge + Math.floor((level - 1) / 3),
    mission: { id: `${mode}-${level}`, kind, name, brief, carry: kind === "grab" ? T.carry : "", loot: kind === "grab" ? T.loot : "", objectives },
  };
}

function pathTiles(path) {
  const out = [];
  for (let i = 0; i < path.length; i++) {
    const [ax, ay] = path[i], [bx, by] = path[(i + 1) % path.length];
    const n = Math.max(Math.abs(bx - ax), Math.abs(by - ay));
    for (let s = 0; s <= n; s++) out.push(`${ax + Math.sign(bx - ax) * s},${ay + Math.sign(by - ay) * s}`);
  }
  return out;
}

function choosePatrol(g, b, near, taken, rand, level) {
  const free = (x, y) => !isSolid(g[y][x]);
  const rowFree = (y, x1, x2) => { for (let x = x1; x <= x2; x++) if (!free(x, y)) return false; return true; };
  const colFree = (x, y1, y2) => { for (let y = y1; y <= y2; y++) if (!free(x, y)) return false; return true; };
  const cands = [];
  for (let x1 = b.x0; x1 <= b.x1; x1++) for (let x2 = x1 + 2; x2 <= b.x1; x2++)
    for (let y1 = b.y0; y1 <= b.y1; y1++) for (let y2 = y1 + 1; y2 <= b.y1; y2++)
      if (rowFree(y1, x1, x2) && rowFree(y2, x1, x2) && colFree(x1, y1, y2) && colFree(x2, y1, y2))
        cands.push([[x1, y1], [x2, y1], [x2, y2], [x1, y2]]);
  for (let y = b.y0; y <= b.y1; y++) for (let x1 = b.x0; x1 <= b.x1; x1++) for (let x2 = x1 + 3; x2 <= b.x1; x2++)
    if (rowFree(y, x1, x2)) cands.push([[x1, y], [x2, y]]);
  for (let x = b.x0; x <= b.x1; x++) for (let y1 = b.y0; y1 <= b.y1; y1++) for (let y2 = y1 + 3; y2 <= b.y1; y2++)
    if (colFree(x, y1, y2)) cands.push([[x, y1], [x, y2]]);
  if (!cands.length) return null;
  let best = null, bestScore = -Infinity;
  for (const c of cands) {
    const tiles = [...new Set(pathTiles(c))];
    const len = tiles.length;
    const closeTo = near.filter(([nx, ny]) => tiles.some(t => { const [x, y] = t.split(",").map(Number); return Math.abs(x - nx) + Math.abs(y - ny) <= 2; })).length;
    const overlap = tiles.filter(t => taken.has(t)).length;
    const score = Math.min(len, 14) + Math.min(closeTo, 3) * (2 + level * 0.5) - overlap * 3 - (len > 18 ? (len - 18) : 0) + rand() * 6;
    if (score > bestScore) { bestScore = score; best = c; }
  }
  const rot = Math.floor(rand() * best.length);
  let path = [...best.slice(rot), ...best.slice(0, rot)];
  if (rand() < 0.5) path = path.reverse();
  return path;
}

export function levelFromEntry(e) {
  return generateLevel({ mode: e.mode, level: e.level, seed: e.seed });
}

export function classicLevels() {
  return MISSIONS.map(m => {
    const map = MAPS.find(x => x.id === m.map);
    return {
      id: m.id, name: map.name, theme: map.id, generated: false,
      rows: map.rows, rooms: map.rooms, spawn: map.spawn, spots: map.spots, guards: map.guards,
      exitName: map.exitName, depts: map.depts, challenge: null, mission: m,
    };
  });
}
