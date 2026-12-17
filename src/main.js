// Fake ID: the game. Scenes: boot, title, setup, forge, play, mini, talk, pause, result.

import { MAPS, SKINS, DIFFICULTIES, DIFFICULTY_ORDER, GUARD_PERSONAS, ALIASES, isSolid } from "./data.js";
import { LEVELS } from "./levels.js";
import { levelFromEntry, classicLevels, RULE_TEXT, LEVEL_RULES } from "./levelgen.js";
import { judgeLevel } from "./forge.js";
import { generateLevel } from "./levelgen.js";
import { solveLevel } from "./solver.js";
import { makePatrol, patrolAt, sees, visionFor, coneRays, PLAYER_SPEED, RUN_SPEED, DIR_VEC, dirOf } from "./patrol.js";
import { MINIGAMES, safeProximity, hackShowing, photoTarget, DIAL } from "./minigames.js";
import { ART, renderMap, drawTileFx, drawPerson, drawPortrait, drawIcon } from "./sprites.js";
import { sfx, unlockAudio, playMusic, stopMusic, setSound, setMusic } from "./sfx.js";
import { judgeExcuse, checkApi, aiAvailable } from "./ai.js";

const W = 320, H = 288, HUD = 32, SW = 160, SH = 128;
const cv = document.getElementById("game");
const ctx = cv.getContext("2d");
const wb = document.createElement("canvas");
wb.width = SW; wb.height = SH;
const wctx = wb.getContext("2d");
ctx.imageSmoothingEnabled = false;
wctx.imageSmoothingEnabled = false;
const excuseInput = document.getElementById("excuse");
const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
const coarse = window.matchMedia("(pointer: coarse)").matches;

const INK = "#1b1033", PLUM = "#2d1b4e", WHITE = "#ffffff";
const CANDY = { pink: "#ff6b9d", yellow: "#ffd93d", teal: "#3ec9b6", purple: "#7b5cff", orange: "#ff9f43", red: "#ff4757", green: "#2ed573", blue: "#48dbfb", lilac: "#a29bfe" };
const LOOT_COLOR = { PLANS: "#ffd93d", CHIP: "#48dbfb", GEM: "#3a86ff" };

// ---------- save ----------
const SAVE_KEY = "fakeid.v1";
let save = { mode: "medium", pick: 0, mission: 0, skin: 0, sound: true, music: true, best: {}, stars: {} };
try { Object.assign(save, JSON.parse(localStorage.getItem(SAVE_KEY)) || {}); } catch { /* private mode */ }
const writeSave = () => { try { localStorage.setItem(SAVE_KEY, JSON.stringify(save)); } catch { /* ignore */ } };
setSound(save.sound); setMusic(save.music);

// ---------- input ----------
const keys = {}, pressed = {};
const KEYMAP = {
  ArrowUp: "up", KeyW: "up", ArrowDown: "down", KeyS: "down", ArrowLeft: "left", KeyA: "left", ArrowRight: "right", KeyD: "right",
  Space: "a", Enter: "a", NumpadEnter: "a", KeyZ: "a", KeyJ: "a", ShiftLeft: "b", ShiftRight: "b", KeyX: "b", KeyK: "b", Backspace: "b",
  Escape: "start", KeyP: "start", KeyM: "music",
};
let anyKey = false;
window.addEventListener("keydown", e => {
  unlockAudio();
  anyKey = true;
  if (document.activeElement === excuseInput) return;
  const k = KEYMAP[e.code];
  if (!k) return;
  e.preventDefault();
  if (!e.repeat) pressed[k] = true;
  keys[k] = true;
});
window.addEventListener("keyup", e => { const k = KEYMAP[e.code]; if (k) keys[k] = false; });
window.addEventListener("blur", () => { for (const k in keys) keys[k] = false; });

document.querySelectorAll("[data-btn]").forEach(b => {
  const k = b.dataset.btn;
  const down = e => { e.preventDefault(); unlockAudio(); anyKey = true; keys[k] = true; pressed[k] = true; b.classList.add("on"); };
  const up = e => { e.preventDefault(); keys[k] = false; b.classList.remove("on"); };
  b.addEventListener("pointerdown", down);
  b.addEventListener("pointerup", up);
  b.addEventListener("pointerleave", up);
  b.addEventListener("pointercancel", up);
});

let hits = [];
const hit = (x, y, w, h, fn) => hits.push({ x, y, w, h, fn });
cv.addEventListener("pointerdown", e => {
  unlockAudio();
  anyKey = true;
  const r = cv.getBoundingClientRect();
  const x = ((e.clientX - r.left) / r.width) * W, y = ((e.clientY - r.top) / r.height) * H;
  for (let i = hits.length - 1; i >= 0; i--) {
    const h = hits[i];
    if (x >= h.x && x <= h.x + h.w && y >= h.y && y <= h.y + h.h) { h.fn(); return; }
  }
  if (scene === "title" || scene === "result" || (scene === "talk" && T && T.phase === "verdict")) pressed.a = true;
});

// ---------- drawing helpers ----------
function text(s, x, y, o = {}) {
  const size = o.size || 8;
  ctx.font = o.vt ? `${size}px VT323` : `${size}px "Press Start 2P"`;
  ctx.textAlign = o.align || "left";
  ctx.textBaseline = "top";
  if (o.shadow !== false) { ctx.fillStyle = o.shadow || INK; ctx.fillText(s, x + 1, y + 1); }
  ctx.fillStyle = o.c || WHITE;
  ctx.fillText(s, x, y);
}
function wrap(s, maxW, o = {}) {
  ctx.font = o.vt ? `${o.size || 16}px VT323` : `${o.size || 8}px "Press Start 2P"`;
  const out = [];
  for (const para of String(s).split("\n")) {
    let line = "";
    for (const word of para.split(" ")) {
      const t = line ? line + " " + word : word;
      if (ctx.measureText(t).width > maxW && line) { out.push(line); line = word; } else line = t;
    }
    out.push(line);
  }
  return out;
}
function box(x, y, w, h, fill, border = INK, r = 4) {
  ctx.fillStyle = border;
  ctx.beginPath(); ctx.roundRect(x - 2, y - 2, w + 4, h + 4, r + 2); ctx.fill();
  ctx.fillStyle = fill;
  ctx.beginPath(); ctx.roundRect(x, y, w, h, r); ctx.fill();
}
function pill(label, x, y, w, h, fill, o = {}) {
  box(x, y, w, h, fill, INK, h / 2);
  ctx.fillStyle = "rgba(255,255,255,0.3)";
  ctx.fillRect(x + h / 2, y + 2, w - h, 2);
  text(label, x + w / 2, y + Math.floor((h - 8) / 2), { align: "center", c: o.c || WHITE });
}
const fmt = s => { s = Math.max(0, Math.ceil(s)); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`; };
const lerp = (a, b, t) => a + (b - a) * t;
const ease = t => t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
const hashStr = s => { let h = 2166136261; for (const ch of s) { h ^= ch.charCodeAt(0); h = Math.imul(h, 16777619); } return h >>> 0; };

// ---------- state ----------
let scene = "boot", sceneT = 0, clock = 0;
let G = null;     // the run in progress
let T = null;     // the interrogation in progress
let M = null;     // the mini-game in progress
let F = null;     // the forge in progress
let R = null;     // result screen
let setupRow = 1, showRules = false;
const uiFx = [];
const levelCache = new Map();
const botCache = new Map();
let bootStart = 0;

function go(s) { scene = s; sceneT = 0; hits = []; }

// ---------- setup options ----------
function buildingOptions(mode) {
  const lv = LEVELS.filter(e => e.mode === mode).sort((a, b) => a.level - b.level).map(e => ({ type: "level", entry: e, label: `LEVEL ${e.level}`, key: `${mode}-${e.level}` }));
  const classics = MAPS.map(m => ({ type: "classic", map: m, label: m.name, key: `classic-${m.id}` }));
  return [...lv, ...classics, { type: "random", label: "RANDOM BUILDING", key: "random" }];
}
function optionLevel(opt, missionIdx = 0) {
  if (opt.type === "level") {
    const k = `${opt.entry.mode}-${opt.entry.level}-${opt.entry.seed}`;
    if (!levelCache.has(k)) levelCache.set(k, levelFromEntry(opt.entry));
    return levelCache.get(k);
  }
  if (opt.type === "classic") {
    const list = classicLevels().filter(l => l.theme === opt.map.id);
    return list[missionIdx % list.length];
  }
  return null;
}
function classicMissions(opt) { return classicLevels().filter(l => l.theme === opt.map.id); }
function botTime(lv, mode) {
  if (!lv) return null;
  if (lv.generated) {
    const e = LEVELS.find(x => x.mode === mode && x.level === lv.level && x.seed === lv.seed);
    if (e) return e.botSeconds;
    if (lv.botSeconds) return lv.botSeconds;
  }
  const k = `${lv.id}-${mode}`;
  if (!botCache.has(k)) { const r = solveLevel(lv, DIFFICULTIES[mode]); botCache.set(k, r.solved ? Math.round(r.seconds) : null); }
  return botCache.get(k);
}
function saveKey(lv, mode) { return lv.generated ? (lv.random ? null : `${mode}-${lv.level}`) : `classic-${lv.mission.id}-${mode}`; }

// ---------- starting a run ----------
function startRun(lv, mode) {
  const diff = DIFFICULTIES[mode];
  const skin = SKINS[save.skin % SKINS.length];
  const seed = hashStr(lv.id + mode + Date.now());
  const depts = lv.depts || ["CATERING", "FACILITIES"];
  const spawn = lv.spawn;
  G = {
    lv, mode, diff, skin, theme: lv.theme, art: ART[lv.theme] || ART.office, rows: lv.rows,
    mapCanvas: renderMap(lv.rows, lv.theme),
    mapName: (MAPS.find(m => m.id === lv.theme) || {}).name || "BUILDING",
    player: { x: spawn[0] * 16 + 8, y: spawn[1] * 16 + 8, dir: "up", frame: 0, animT: 0, moving: false, running: false, carrying: null, stepT: 0 },
    guards: lv.guards.map((g, i) => {
      const p = makePatrol(g.path, diff.guardSpeed);
      const pos = patrolAt(p, 0);
      return { id: g.id, persona: GUARD_PERSONAS[g.id] || GUARD_PERSONAS.dee, patrol: p, clock: 0, x: pos.x, y: pos.y, dir: pos.dir, moving: pos.moving, sus: 0, lookT: 0, lookDir: "down", inv: null, heard: [], caught: 0, alerted: false, n: i };
    }),
    objectives: lv.mission.objectives.map((o, i) => ({ ...o, i, done: false, pos: lv.spots[o.spot], tries: 0 })),
    time: diff.levelSeconds, elapsed: 0, chances: diff.chances, caughtCount: 0, passes: 0, fails: 0,
    cam: { sx: Math.floor(spawn[0] / 10), sy: Math.floor(spawn[1] / 8) }, scroll: null, grace: 1, calm: 0,
    alias: ALIASES[seed % ALIASES.length], dept: depts[(seed >>> 3) % depts.length],
    fx: [], pops: [], banner: null, shake: 0, flash: 0, noiseT: 0, allDoneShown: false,
    challenge: lv.challenge || { easy: 1, medium: 2, hard: 3 }[mode],
    bot: botTime(lv, mode),
  };
  showBanner(roomName());
  go("play");
  playMusic("sneak");
  sfx.select();
}

function roomName(sx = G.cam.sx, sy = G.cam.sy) { return G.lv.rooms[sy][sx].name; }
function showBanner(t, col = CANDY.yellow) { G.banner = { text: t, t: 0, col }; sfx.banner(); }
function pop(text, x, y, col = WHITE, big = false) { G.pops.push({ text, x, y, t: 0, col, big }); }
function burst(x, y, cols, n = 14, spread = 60) {
  for (let i = 0; i < n; i++) {
    const a = Math.random() * Math.PI * 2, v = spread * (0.4 + Math.random() * 0.6);
    G.fx.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 30, life: 0.6 + Math.random() * 0.5, t: 0, col: cols[i % cols.length], g: 120 });
  }
}
function confetti(n = 80) {
  const cols = Object.values(CANDY);
  for (let i = 0; i < n; i++) uiFx.push({ x: Math.random() * W, y: -10 - Math.random() * 120, vx: (Math.random() - 0.5) * 40, vy: 40 + Math.random() * 60, life: 4, t: 0, col: cols[i % cols.length], g: 20, spin: Math.random() * 6 });
}

// ---------- world helpers ----------
const tileAt = (tx, ty) => G.rows[ty]?.[tx] ?? "#";
function collides(x, y) {
  const x0 = Math.floor((x - 5) / 16), x1 = Math.floor((x + 5) / 16), y0 = Math.floor((y - 4) / 16), y1 = Math.floor((y + 4) / 16);
  for (let ty = y0; ty <= y1; ty++) for (let tx = x0; tx <= x1; tx++) if (isSolid(tileAt(tx, ty))) return true;
  return false;
}
function moveAxis(p, dx, dy, stepLen) {
  const nx = p.x + dx, ny = p.y + dy;
  if (!collides(nx, ny)) { p.x = nx; p.y = ny; return true; }
  for (let k = 1; k <= 7; k++) {
    for (const s of [-1, 1]) {
      const ox = dy ? s * k : 0, oy = dx ? s * k : 0;
      if (!collides(nx + ox, ny + oy)) {
        const m = Math.min(k, stepLen);
        if (!collides(p.x + Math.sign(ox) * m, p.y + Math.sign(oy) * m)) { p.x += Math.sign(ox) * m; p.y += Math.sign(oy) * m; }
        return false;
      }
    }
  }
  return false;
}
const playerTile = () => [(G.player.x - 8) / 16, (G.player.y - 8) / 16];
function bfs(from, to) {
  const Wd = G.rows[0].length, Ht = G.rows.length;
  const key = (x, y) => y * Wd + x;
  const prev = new Map([[key(...from), null]]);
  const q = [from];
  while (q.length) {
    const [x, y] = q.shift();
    if (x === to[0] && y === to[1]) break;
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const nx = x + dx, ny = y + dy;
      if (nx < 0 || ny < 0 || nx >= Wd || ny >= Ht || isSolid(tileAt(nx, ny)) || prev.has(key(nx, ny))) continue;
      prev.set(key(nx, ny), [x, y]); q.push([nx, ny]);
    }
  }
  if (!prev.has(key(...to))) return null;
  const path = [];
  for (let c = to; c; c = prev.get(key(...c))) path.push(c);
  return path.reverse();
}
function nearestFloor(tx, ty) {
  tx = Math.round(tx); ty = Math.round(ty);
  if (!isSolid(tileAt(tx, ty))) return [tx, ty];
  for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [-1, -1], [1, -1], [-1, 1]]) if (!isSolid(tileAt(tx + dx, ty + dy))) return [tx + dx, ty + dy];
  return [tx, ty];
}
function investigate(g, tx, ty) {
  const from = nearestFloor(g.x, g.y), to = nearestFloor(tx, ty);
  const path = bfs(from, to);
  if (!path) return;
  g.inv = { path, i: 1, phase: "go", wait: 0 };
  g.alerted = true;
}

// ---------- play update ----------
function updatePlay(dt) {
  const p = G.player, d = G.diff;
  if (pressed.start) { go("pause"); sfx.back(); return; }

  if (G.scroll) {
    G.scroll.t += dt;
    const k = Math.min(1, G.scroll.t / 0.45);
    p.x += G.scroll.push[0] * dt / 0.45 * 10;
    p.y += G.scroll.push[1] * dt / 0.45 * 10;
    if (collides(p.x, p.y)) { p.x -= G.scroll.push[0] * dt / 0.45 * 10; p.y -= G.scroll.push[1] * dt / 0.45 * 10; }
    if (k >= 1) { G.cam = { sx: G.scroll.to[0], sy: G.scroll.to[1] }; G.scroll = null; G.grace = 0.7; showBanner(roomName()); }
    return;
  }

  G.time -= dt; G.elapsed += dt;
  if (G.time <= 0) { endRun(false, "TIME'S UP!", "The morning shift just walked in."); return; }
  G.grace = Math.max(0, G.grace - dt);
  G.calm = Math.max(0, G.calm - dt);

  // player
  let mx = (keys.right ? 1 : 0) - (keys.left ? 1 : 0), my = (keys.down ? 1 : 0) - (keys.up ? 1 : 0);
  p.running = keys.b && (mx || my);
  const speed = (p.running ? RUN_SPEED : PLAYER_SPEED) * 16;
  if (mx && my) { mx *= 0.7071; my *= 0.7071; }
  p.moving = Boolean(mx || my);
  if (p.moving) {
    p.dir = Math.abs(mx) > Math.abs(my) ? (mx > 0 ? "right" : "left") : (my > 0 ? "down" : "up");
    if (mx) moveAxis(p, mx * speed * dt, 0, speed * dt);
    if (my) moveAxis(p, 0, my * speed * dt, speed * dt);
    p.animT += dt * (p.running ? 12 : 8);
    p.frame = Math.floor(p.animT) % 4;
    p.stepT -= dt;
    if (p.stepT <= 0) { p.stepT = p.running ? 0.18 : 0.3; p.running ? sfx.run() : sfx.step(); }
  } else p.frame = 0;

  // noise from running
  if (p.running) {
    G.noiseT -= dt;
    if (G.noiseT <= 0) {
      G.noiseT = 0.35;
      const [ptx, pty] = playerTile();
      for (const g of G.guards) {
        if (g.inv || g.lookT > 0) continue;
        if (Math.hypot(g.x - ptx, g.y - pty) * 16 <= d.noise) {
          g.lookT = 1.4; g.lookDir = dirOf(ptx - g.x, pty - g.y);
          pop("?", g.x * 16 + 8, g.y * 16 - 6, CANDY.yellow, true);
          sfx.huh();
        }
      }
    }
  }

  // room change
  const nsx = Math.max(0, Math.min(1, Math.floor(p.x / SW))), nsy = Math.max(0, Math.min(1, Math.floor(p.y / SH)));
  if (nsx !== G.cam.sx || nsy !== G.cam.sy) {
    G.scroll = { from: [G.cam.sx, G.cam.sy], to: [nsx, nsy], t: 0, push: [nsx - G.cam.sx, nsy - G.cam.sy] };
    return;
  }

  // guards
  const vision = visionFor(d, 0);
  const [ptx, pty] = playerTile();
  for (const g of G.guards) {
    updateGuard(g, dt);
    const gsx = Math.floor(Math.round(g.x) / 10), gsy = Math.floor(Math.round(g.y) / 8);
    const sameRoom = gsx === G.cam.sx && gsy === G.cam.sy;
    const watching = G.calm <= 0 && G.grace <= 0 && sameRoom;
    if (watching && sees(g, ptx, pty, G.rows, vision)) {
      const dist = Math.hypot(g.x - ptx, g.y - pty);
      const before = g.sus;
      g.sus += d.susRate * dt * (dist < 2 ? 2 : 1) * (p.running ? 1.5 : 1);
      if (dist < vision.near) g.sus = 1;
      if (before < 0.25 && g.sus >= 0.25 && g.sus < 1) { pop("?", g.x * 16 + 8, g.y * 16 - 6, CANDY.yellow, true); sfx.huh(); }
      if (g.sus >= 1) { caught(g); return; }
    } else g.sus = Math.max(0, g.sus - 1.2 * dt);
  }

  // objectives
  const near = nearObjective();
  if (near && pressed.a) { openMini(near); return; }

  // exit
  const allDone = G.objectives.every(o => o.done);
  if (allDone && !G.allDoneShown) { G.allDoneShown = true; showBanner(`ALL DONE! TO THE ${G.lv.exitName.toUpperCase()}!`, CANDY.green); }
  const [tx, ty] = [Math.round(ptx), Math.round(pty)];
  if (allDone && tileAt(tx, ty) === "E") { endRun(true); return; }

  updateFx(dt);
}

function updateGuard(g, dt) {
  const spd = G.diff.guardSpeed;
  if (g.lookT > 0) { g.lookT -= dt; g.dir = g.lookDir; g.moving = false; return; }
  if (g.inv) {
    const inv = g.inv;
    if (inv.phase === "look") {
      inv.wait -= dt;
      g.moving = false;
      g.dir = ["left", "up", "right", "down"][Math.floor(inv.wait * 2) % 4 < 0 ? 0 : Math.floor(inv.wait * 2) % 4];
      if (inv.wait <= 0) {
        const home = patrolAt(g.patrol, g.clock);
        const path = bfs(nearestFloor(g.x, g.y), nearestFloor(home.x, home.y));
        if (path) { g.inv = { path, i: 1, phase: "back", wait: 0 }; } else { g.inv = null; }
      }
      return;
    }
    const target = inv.path[inv.i];
    if (!target) {
      if (inv.phase === "go") { inv.phase = "look"; inv.wait = 2.2; }
      else { g.inv = null; g.alerted = false; }
      return;
    }
    const dx = target[0] - g.x, dy = target[1] - g.y, dist = Math.hypot(dx, dy);
    const stepLen = spd * 1.15 * dt;
    if (dist <= stepLen) { g.x = target[0]; g.y = target[1]; inv.i++; }
    else { g.x += (dx / dist) * stepLen; g.y += (dy / dist) * stepLen; }
    g.dir = dirOf(dx, dy); g.moving = true;
    return;
  }
  g.clock += dt;
  const pos = patrolAt(g.patrol, g.clock);
  g.x = pos.x; g.y = pos.y; g.dir = pos.dir; g.moving = pos.moving;
}

function nearObjective() {
  const p = G.player;
  let best = null, bd = 23;
  for (const o of G.objectives) {
    if (o.done) continue;
    const d = Math.hypot(o.pos[0] * 16 + 8 - p.x, o.pos[1] * 16 + 8 - p.y);
    if (d < bd) { bd = d; best = o; }
  }
  return best;
}

function updateFx(dt) {
  for (const f of G.fx) { f.t += dt; f.x += f.vx * dt; f.y += f.vy * dt; f.vy += f.g * dt; }
  G.fx = G.fx.filter(f => f.t < f.life);
  for (const q of G.pops) q.t += dt;
  G.pops = G.pops.filter(q => q.t < 1.2);
  if (G.banner) { G.banner.t += dt; if (G.banner.t > 2.2) G.banner = null; }
  G.shake = Math.max(0, G.shake - dt);
  G.flash = Math.max(0, G.flash - dt * 2);
}

// ---------- mini-games ----------
function openMini(o) {
  const def = MINIGAMES[o.kind];
  o.tries++;
  M = { obj: o, def, s: def.create({ challenge: G.challenge, seed: hashStr(G.lv.id + o.i + ":" + o.tries + ":" + G.mode) }), t: 0, end: null, shake: 0, msg: null };
  go("mini");
  sfx.select();
}

function updateMini(dt) {
  M.t += dt;
  M.shake = Math.max(0, M.shake - dt);
  if (M.msg) M.msg.t += dt;
  if (M.end) {
    M.end.t += dt;
    if (M.end.t > 0.9) finishMini();
    return;
  }
  if (pressed.b || pressed.start) { M.end = { ok: false, quit: true, t: 0.9 }; sfx.back(); return; }
  const s = M.s;
  let input = {};
  if (s.kind === "grab") input = { left: keys.left, right: keys.right, fine: keys.up || keys.down, press: pressed.a };
  else if (s.kind === "plant") input = { dir: ["up", "down", "left", "right"].find(k => pressed[k]) };
  else input = { dx: (keys.right ? 1 : 0) - (keys.left ? 1 : 0), dy: (keys.down ? 1 : 0) - (keys.up ? 1 : 0), press: pressed.a };
  const ev = M.def.step(s, dt, input);
  for (const e of ev) {
    if (e === "tick") sfx.tick();
    if (e === "click") { sfx.click(); M.shake = 0.15; M.msg = { text: "CLICK!", t: 0, col: CANDY.green }; }
    if (e === "set") sfx.set();
    if (e === "open") { sfx.open(); M.end = { ok: true, t: 0 }; M.msg = { text: "OPEN!", t: 0, col: CANDY.yellow }; }
    if (e === "miss") { sfx.miss(); M.shake = 0.3; M.msg = { text: s.kind === "plant" ? "WRONG!" : "CLUNK!", t: 0, col: CANDY.red }; }
    if (e === "beep") { const k = hackShowing(s); if (k >= 0) sfx.beep(s.seq[k]); }
    if (e === "go") { sfx.go(); M.msg = { text: "YOUR TURN!", t: 0, col: CANDY.yellow }; }
    if (e === "ok") sfx.beep(s.seq[s.lastOk]);
    if (e === "done") { sfx.open(); M.end = { ok: true, t: 0 }; M.msg = { text: "DONE!", t: 0, col: CANDY.green }; }
    if (e === "sharp") sfx.sharp();
    if (e === "snap") { sfx.shutter(); M.end = { ok: true, t: 0 }; M.flash = 1; }
    if (e === "blur") { sfx.blur(); M.shake = 0.25; M.msg = { text: "BLURRY!", t: 0, col: CANDY.red }; }
    if (e === "alarm") { sfx.alarm(); M.end = { ok: false, alarm: true, t: 0 }; M.msg = { text: "TOO LOUD!", t: 0, col: CANDY.red }; }
  }
}

function finishMini() {
  const o = M.obj, end = M.end;
  const cx = o.pos[0] * 16 + 8, cy = o.pos[1] * 16 + 8;
  go("play");
  if (end.ok) {
    o.done = true;
    if (o.kind === "grab") {
      G.player.carrying = o.label;
      burst(cx, cy, [CANDY.yellow, WHITE, CANDY.pink], 20);
      pop(`GOT THE ${o.label}!`, cx, cy - 10, CANDY.yellow);
      sfx.grab();
    } else if (o.kind === "plant") {
      burst(cx, cy, [CANDY.green, CANDY.teal, WHITE], 12);
      pop(`${o.label} PLANTED!`, cx, cy - 10, CANDY.green);
    } else {
      G.flash = 1;
      burst(cx, cy, [WHITE, CANDY.blue], 10);
      pop("SNAP!", cx, cy - 10, WHITE);
    }
    const left = G.objectives.filter(x => !x.done).length;
    if (left) pop(`${left} TO GO`, G.player.x, G.player.y - 22, CANDY.teal);
  } else if (end.alarm) {
    // the nearest guard heard that and comes to look
    let best = null, bd = Infinity;
    const [ptx, pty] = playerTile();
    for (const g of G.guards) { const dd = Math.hypot(g.x - ptx, g.y - pty); if (dd < bd) { bd = dd; best = g; } }
    if (best) {
      investigate(best, ptx, pty);
      pop("!?", best.x * 16 + 8, best.y * 16 - 6, CANDY.red, true);
      showBanner(`${best.persona.name} HEARD THAT! HIDE!`, CANDY.red);
    }
    G.shake = 0.3;
  }
  M = null;
}

// ---------- caught → interrogation ----------
function caught(g) {
  sfx.caught();
  G.shake = 0.4;
  pop("!", g.x * 16 + 8, g.y * 16 - 6, CANDY.red, true);
  G.caughtCount++;
  const persona = g.persona;
  const line = g.caught > 0 ? persona.again : persona.first;
  T = { g, phase: "intro", t: 0, line, shown: 0, timer: G.diff.excuseSeconds, verdict: null, stampT: 0, replyShown: 0, delay: 0.6, mood: "stern" };
  g.caught++;
  excuseInput.value = "";
  playMusic("tense");
  go("talk");
}

function talkCtx() {
  const g = T.g;
  const [ptx, pty] = playerTile();
  const sx = Math.max(0, Math.min(1, Math.floor(Math.round(ptx) / 10))), sy = Math.max(0, Math.min(1, Math.floor(Math.round(pty) / 8)));
  const room = G.lv.rooms[sy][sx];
  return {
    guard: g.id, room: room.name, roomTags: room.tags, mapName: G.mapName, dept: G.dept, alias: G.alias,
    skin: G.skin.id, carrying: Boolean(G.player.carrying), carryText: G.player.carrying ? (G.lv.mission.carry || "something") : "",
    heard: g.heard, difficulty: G.mode, caughtBefore: g.caught - 1, intro: T.line,
  };
}

function updateTalk(dt) {
  T.t += dt;
  if (T.delay > 0) { T.delay -= dt; return; }
  if (T.phase === "intro") {
    const before = Math.floor(T.shown);
    T.shown = Math.min(T.line.length, T.shown + dt * 40);
    if (Math.floor(T.shown) !== before && Math.floor(T.shown) % 2 === 0) sfx.type();
    if (T.shown >= T.line.length || pressed.a) {
      T.shown = T.line.length;
      T.phase = "typing";
      T.t = 0;
      showInput(true);
    }
    return;
  }
  if (T.phase === "typing") {
    T.timer -= dt;
    if (T.timer <= 0) submitExcuse();
    return;
  }
  if (T.phase === "judging") {
    if (Math.floor(T.t * 4) !== Math.floor((T.t - dt) * 4)) sfx.think();
    if (T.verdict && T.t > 1.3) {
      T.phase = "verdict"; T.t = 0; T.stampT = 0;
      T.mood = T.verdict.ok ? "ok" : "mad";
      sfx.stamp();
      T.verdict.ok ? sfx.pass() : sfx.fail();
    }
    return;
  }
  if (T.phase === "verdict") {
    T.replyShown = Math.min(T.verdict.reply.length, T.replyShown + dt * 45);
    if (T.t > 0.8 && pressed.a) endTalk();
  }
}

function showInput(on) {
  if (on) {
    excuseInput.disabled = false;
    excuseInput.style.display = "block";
    positionInput();
    setTimeout(() => excuseInput.focus({ preventScroll: true }), 30);
  } else {
    excuseInput.blur();
    excuseInput.disabled = true;
    excuseInput.style.display = "none";
  }
}
function positionInput() {
  const r = cv.getBoundingClientRect(), stage = document.getElementById("unit").getBoundingClientRect();
  const sx = r.width / W, sy = r.height / H;
  Object.assign(excuseInput.style, { left: `${r.left - stage.left + 132 * sx}px`, top: `${r.top - stage.top + 172 * sy}px`, width: `${176 * sx}px`, height: `${52 * sy}px` });
}
excuseInput.addEventListener("keydown", e => {
  if (e.key === "Enter") { e.preventDefault(); if (T && T.phase === "typing" && excuseInput.value.trim() && T.t > 0.3) submitExcuse(); }
  else if (e.key === "Escape") e.preventDefault();
  else if (e.key.length === 1) sfx.type();
});
excuseInput.addEventListener("blur", () => { if (T && T.phase === "typing" && scene === "talk") setTimeout(() => { if (T && T.phase === "typing") excuseInput.focus({ preventScroll: true }); }, 50); });

function submitExcuse() {
  const text = excuseInput.value.slice(0, 80);
  T.text = text;
  T.phase = "judging"; T.t = 0; T.mood = "think";
  showInput(false);
  const ctxData = talkCtx();
  const started = performance.now();
  judgeExcuse(text, ctxData).then(v => { T.verdict = v; T.judgeMs = performance.now() - started; }).catch(() => {
    T.verdict = { ok: false, reply: "Hmm. No. You're coming with me.", notes: [], source: "rules" };
  });
}

function endTalk() {
  const g = T.g, v = T.verdict;
  if (T.text && T.text.trim()) g.heard.push(T.text.slice(0, 80));
  for (const gg of G.guards) gg.sus = 0;
  if (v.ok) {
    G.passes++;
    G.calm = G.diff.calm;
    showBanner(`${G.diff.calm}s TO SLIP AWAY!`, CANDY.teal);
  } else {
    G.fails++;
    G.chances--;
    if (G.chances <= 0) { T = null; endRun(false, "BUSTED!", `${g.persona.name} didn't buy it. Off to the station.`); return; }
    const p = G.player;
    p.x = G.lv.spawn[0] * 16 + 8; p.y = G.lv.spawn[1] * 16 + 8; p.dir = "up";
    if (p.carrying) {
      p.carrying = null;
      for (const o of G.objectives) if (o.kind === "grab") o.done = false;
      G.allDoneShown = false;
    }
    G.cam = { sx: Math.floor(G.lv.spawn[0] / 10), sy: Math.floor(G.lv.spawn[1] / 8) };
    G.calm = 2.5;
    showBanner(`THROWN OUT! ${G.chances} ${G.chances === 1 ? "CHANCE" : "CHANCES"} LEFT`, CANDY.red);
  }
  T = null;
  go("play");
  playMusic("sneak");
}

// ---------- end of run ----------
function endRun(won, title, sub) {
  stopMusic();
  const lv = G.lv;
  const par = G.bot ? Math.round(G.bot * 2.2) : null;
  let stars = 0;
  if (won) {
    stars = 1 + (G.fails === 0 ? 1 : 0) + (par && G.elapsed <= par ? 1 : 0);
    const k = saveKey(lv, G.mode);
    if (k) {
      save.stars[k] = Math.max(save.stars[k] || 0, stars);
      if (!save.best[k] || G.elapsed < save.best[k]) save.best[k] = Math.round(G.elapsed);
      writeSave();
    }
    sfx.win();
    confetti(110);
  } else sfx.lose();
  R = { won, title: won ? "MISSION COMPLETE!" : title, sub: won ? `${lv.mission.name} pulled off in ${fmt(G.elapsed)}.` : sub, stars, par, elapsed: G.elapsed, row: 0 };
  go("result");
}

// ---------- forge (random building, bot-tested live) ----------
function startForge(mode) {
  const level = 1 + Math.floor(Math.random() * 6);
  F = { mode, level, seed: 1000 + Math.floor(Math.random() * 900000), tries: 0, t: 0, current: null, verdict: null, done: null, log: [] };
  go("forge");
  sfx.select();
}
function updateForge(dt) {
  F.t += dt;
  if (pressed.b || pressed.start) { go("setup"); sfx.back(); return; }
  if (F.done) {
    if (pressed.a) { const lv = { ...F.done, random: true, botSeconds: Math.round(F.run.seconds) }; startRun(lv, F.mode); }
    return;
  }
  if (F.t < 0.16) return;
  F.t = 0;
  const lv = generateLevel({ mode: F.mode, level: F.level, seed: F.seed + F.tries });
  const verdict = judgeLevel(lv, F.mode);
  F.tries++;
  F.current = lv;
  F.verdict = verdict;
  const why = verdict.ok ? `BOT CLEARED IT IN ${Math.round(verdict.run.seconds)}s` : { "no safe route in time": "BOT GOT CAUGHT", "spawn is watched": "START IS WATCHED", "too slow": "TOO SLOW", "guards don't matter": "GUARDS DON'T MATTER", "too easy": "TOO EASY" }[verdict.why] || verdict.why.toUpperCase();
  F.log.unshift({ seed: F.seed + F.tries - 1, ok: verdict.ok, why });
  F.log = F.log.slice(0, 6);
  verdict.ok ? sfx.select() : sfx.blip();
  if (verdict.ok) { F.done = lv; F.run = verdict.run; }
  else if (F.tries > 300) { F.level = 1; }
}

// ---------- scenes: update ----------
function update(dt) {
  sceneT += dt;
  clock += dt;
  if (pressed.music) { save.music = !save.music; setMusic(save.music); writeSave(); if (save.music) playMusic(scene === "play" ? "sneak" : "menu"); }
  for (const f of uiFx) { f.t += dt; f.x += f.vx * dt; f.y += f.vy * dt; f.vy += f.g * dt; }
  for (let i = uiFx.length - 1; i >= 0; i--) if (uiFx[i].t > uiFx[i].life || uiFx[i].y > H + 10) uiFx.splice(i, 1);

  if (scene === "boot") {
    if (anyKey) finishIntro(true);
    return;
  }
  if (scene === "title") {
    if (pressed.a || pressed.start) { go("setup"); sfx.select(); playMusic("menu"); }
    return;
  }
  if (scene === "setup") return updateSetup();
  if (scene === "forge") return updateForge(dt);
  if (scene === "play") return updatePlay(dt);
  if (scene === "mini") return updateMini(dt);
  if (scene === "talk") return updateTalk(dt);
  if (scene === "pause") return updatePause();
  if (scene === "result") return updateResult();
}

function updateSetup() {
  const opts = buildingOptions(save.mode);
  save.pick = Math.min(save.pick, opts.length - 1);
  const opt = opts[save.pick];
  const rows = [0, 1, ...(opt.type === "classic" ? [2] : []), 3, 4];
  if (showRules) { if (pressed.a || pressed.b || pressed.start) { showRules = false; sfx.back(); } return; }
  let idx = rows.indexOf(setupRow);
  if (idx < 0) { idx = 1; setupRow = 1; }
  if (pressed.up) { setupRow = rows[(idx + rows.length - 1) % rows.length]; sfx.move(); }
  if (pressed.down) { setupRow = rows[(idx + 1) % rows.length]; sfx.move(); }
  const dx = (pressed.right ? 1 : 0) - (pressed.left ? 1 : 0);
  if (dx) changeSetup(setupRow, dx);
  if (pressed.b) { showRules = true; sfx.select(); }
  if (pressed.start) { go("title"); sfx.back(); }
  if (pressed.a) {
    if (setupRow === 4) startSelected();
    else if (setupRow !== 4) { changeSetup(setupRow, 1); }
  }
}
function changeSetup(row, dx) {
  const opts = buildingOptions(save.mode);
  if (row === 0) {
    const i = DIFFICULTY_ORDER.indexOf(save.mode);
    save.mode = DIFFICULTY_ORDER[(i + dx + 3) % 3];
  } else if (row === 1) save.pick = (save.pick + dx + opts.length) % opts.length;
  else if (row === 2) save.mission = (save.mission + dx + 3) % 3;
  else if (row === 3) save.skin = (save.skin + dx + SKINS.length) % SKINS.length;
  else return;
  sfx.move();
  writeSave();
}
function startSelected() {
  const opt = buildingOptions(save.mode)[save.pick];
  if (opt.type === "random") return startForge(save.mode);
  startRun(optionLevel(opt, save.mission), save.mode);
}

let pauseRow = 0;
const PAUSE_ITEMS = ["RESUME", "RESTART", "MUSIC", "SOUND", "QUIT"];
function updatePause() {
  if (pressed.up) { pauseRow = (pauseRow + PAUSE_ITEMS.length - 1) % PAUSE_ITEMS.length; sfx.move(); }
  if (pressed.down) { pauseRow = (pauseRow + 1) % PAUSE_ITEMS.length; sfx.move(); }
  if (pressed.start || pressed.b) { go("play"); return; }
  if (pressed.a) pauseAction(PAUSE_ITEMS[pauseRow]);
}
function pauseAction(item) {
  if (item === "RESUME") go("play");
  else if (item === "RESTART") startRun(G.lv, G.mode);
  else if (item === "MUSIC") { save.music = !save.music; setMusic(save.music); if (save.music) playMusic("sneak"); writeSave(); }
  else if (item === "SOUND") { save.sound = !save.sound; setSound(save.sound); writeSave(); sfx.blip(); }
  else if (item === "QUIT") { stopMusic(); go("setup"); playMusic("menu"); }
}

function resultItems() {
  const items = [];
  const lv = G.lv;
  if (R.won && lv.generated && !lv.random && lv.level < 6) items.push("NEXT ▶");
  if (R.won && lv.random) items.push("NEW RANDOM");
  items.push("RETRY", "MENU");
  return items;
}
function updateResult() {
  const items = resultItems();
  if (pressed.left || pressed.up) { R.row = (R.row + items.length - 1) % items.length; sfx.move(); }
  if (pressed.right || pressed.down) { R.row = (R.row + 1) % items.length; sfx.move(); }
  if (pressed.a && sceneT > 0.6) resultAction(items[R.row]);
}
function resultAction(item) {
  if (item === "NEXT ▶") {
    const e = LEVELS.find(x => x.mode === G.mode && x.level === G.lv.level + 1);
    save.pick = buildingOptions(G.mode).findIndex(o => o.type === "level" && o.entry === e);
    writeSave();
    startRun(levelFromEntry(e), G.mode);
  } else if (item === "NEW RANDOM") startForge(G.mode);
  else if (item === "RETRY") startRun(G.lv, G.mode);
  else { go("setup"); playMusic("menu"); }
}

// ---------- scenes: draw ----------
function draw() {
  hits = [];
  ctx.save();
  if (scene === "boot") drawBoot();
  else if (scene === "title") drawTitle();
  else if (scene === "setup") drawSetup();
  else if (scene === "forge") drawForge();
  else if (scene === "play" || scene === "pause" || scene === "mini") {
    drawPlay();
    if (scene === "mini") drawMini();
    if (scene === "pause") drawPause();
  } else if (scene === "talk") drawTalk();
  else if (scene === "result") { drawPlay(true); drawResult(); }
  for (const f of uiFx) {
    ctx.fillStyle = f.col;
    const w = 3 + Math.abs(Math.sin(f.t * (f.spin || 0))) * 2;
    ctx.fillRect(f.x, f.y, w, 3);
  }
  ctx.restore();
}

function skyBackground(top = "#6c5ce7", bottom = "#ff9ff3") {
  const g = ctx.createLinearGradient(0, 0, 0, H);
  g.addColorStop(0, top); g.addColorStop(1, bottom);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, W, H);
}
function skyline(y, col, seed, speed) {
  ctx.fillStyle = col;
  const off = (clock * speed) % 40;
  for (let i = -1; i < 10; i++) {
    const x = i * 40 - off;
    const h = 30 + ((hashStr(String(i + Math.floor((clock * speed) / 40)) + seed) % 50));
    ctx.fillRect(x, y - h, 34, h + 60);
    ctx.fillStyle = "rgba(255,240,150,0.85)";
    for (let wy = y - h + 6; wy < y + 10; wy += 9) for (let wx = x + 5; wx < x + 30; wx += 8) if ((hashStr(`${i}${wx}${wy}${seed}`) % 3) === 0) ctx.fillRect(wx, wy, 3, 4);
    ctx.fillStyle = col;
  }
}

function logo(cx, y, scale = 1) {
  const word = "FAKE ID";
  const cols = [CANDY.pink, CANDY.orange, CANDY.yellow, CANDY.green, null, CANDY.blue, CANDY.lilac];
  ctx.font = `${16 * scale}px "Press Start 2P"`;
  ctx.textBaseline = "top"; ctx.textAlign = "left";
  const total = ctx.measureText(word).width;
  let x = cx - total / 2;
  [...word].forEach((ch, i) => {
    const w = ctx.measureText(ch).width;
    if (ch !== " ") {
      const by = y + Math.round(Math.sin(clock * 4 + i * 0.7) * 2 * scale);
      ctx.fillStyle = INK; ctx.fillText(ch, x + 2 * scale, by + 2 * scale);
      ctx.fillText(ch, x - scale, by); ctx.fillText(ch, x + scale, by); ctx.fillText(ch, x, by - scale); ctx.fillText(ch, x, by + scale);
      ctx.fillStyle = cols[i]; ctx.fillText(ch, x, by);
    }
    x += w;
  });
}

function drawBoot() {
  const t = sceneT;
  ctx.fillStyle = INK;
  ctx.fillRect(0, 0, W, H);
  if (t < 0.5) {
    const k = ease(t / 0.5);
    ctx.fillStyle = WHITE;
    ctx.fillRect(W / 2 - (W / 2) * k, H / 2 - 1, W * k, 2);
    return;
  }
  const k = Math.min(1, (t - 0.5) / 0.4);
  ctx.globalAlpha = k;
  skyBackground("#6c5ce7", "#fd79a8");
  const stripes = [CANDY.red, CANDY.orange, CANDY.yellow, CANDY.green, CANDY.blue, CANDY.purple];
  stripes.forEach((c, i) => { ctx.fillStyle = c; ctx.fillRect(0, 150 + i * 6, W, 6); });
  logo(W / 2, 100, 2);
  text("A STEALTH + TALKING GAME", W / 2, 200, { align: "center", c: WHITE });
  ctx.globalAlpha = 1;
}

function drawTitle() {
  skyBackground("#341f97", "#ff9ff3");
  ctx.fillStyle = "#ffeaa7";
  ctx.beginPath(); ctx.arc(250, 60, 22, 0, Math.PI * 2); ctx.fill();
  for (let i = 0; i < 30; i++) { const tw = Math.sin(clock * 3 + i) > 0.3; if (tw) { ctx.fillStyle = WHITE; ctx.fillRect((i * 53) % W, (i * 37) % 120, 1, 1); } }
  skyline(230, "#5f27cd", "a", 6);
  skyline(250, "#341f97", "b", 12);
  ctx.fillStyle = "#130f40";
  ctx.fillRect(0, 250, W, 38);
  logo(W / 2, 40, 2.4);
  text("TALK YOUR WAY OUT", W / 2, 92, { align: "center", c: CANDY.yellow });
  // the spy sneaking along the roof line
  const sx = (clock * 30) % (W + 40) - 20;
  ctx.save();
  ctx.translate(Math.floor(sx), 224);
  ctx.scale(2, 2);
  drawPerson(ctx, -8, -16, SKINS[save.skin % SKINS.length].colors, SKINS[save.skin % SKINS.length].head, "right", Math.floor(clock * 8) % 4);
  ctx.restore();
  if (Math.floor(clock * 2) % 2 === 0) text(coarse ? "TAP TO START" : "PRESS ENTER", W / 2, 150, { align: "center", c: WHITE });
  text("SNEAK · GET CAUGHT · MAKE AN EXCUSE", W / 2, 266, { align: "center", c: CANDY.lilac, vt: true, size: 16, shadow: false });
  hit(0, 0, W, H, () => { go("setup"); sfx.select(); playMusic("menu"); });
}

function drawThumb(lv, x, y, s, mode) {
  const A = ART[lv.theme] || ART.office;
  box(x, y, lv.rows[0].length * s, lv.rows.length * s, A.wallTop, INK, 2);
  for (let ty = 0; ty < lv.rows.length; ty++) for (let tx = 0; tx < lv.rows[0].length; tx++) {
    const ch = lv.rows[ty][tx];
    let col = A.floor;
    if (ch === "#") col = A.wallTop;
    else if (ch === ",") col = A.alt;
    else if (ch === "E") col = CANDY.green;
    else if (isSolid(ch)) col = ch === "P" ? A.plant : ch === "F" || ch === "R" ? A.metal : A.wood;
    ctx.fillStyle = col;
    ctx.fillRect(x + tx * s, y + ty * s, s, s);
  }
  const blink = Math.floor(clock * 3) % 2;
  for (const o of lv.mission.objectives) {
    const [ox, oy] = lv.spots[o.spot];
    ctx.fillStyle = blink ? CANDY.yellow : WHITE;
    ctx.fillRect(x + ox * s - 1, y + oy * s - 1, s + 2, s + 2);
  }
  for (const g of lv.guards) {
    ctx.fillStyle = CANDY.red;
    const p = patrolAt(makePatrol(g.path, DIFFICULTIES[mode || "medium"].guardSpeed), clock);
    ctx.fillRect(x + p.x * s, y + p.y * s, s, s);
  }
  ctx.fillStyle = WHITE;
  ctx.fillRect(x + lv.spawn[0] * s, y + lv.spawn[1] * s, s, s);
}

function drawSetup() {
  skyBackground("#00b894", "#81ecec");
  ctx.fillStyle = "rgba(255,255,255,0.15)";
  for (let i = 0; i < 12; i++) ctx.fillRect(((i * 41 + clock * 10) % (W + 40)) - 40, (i * 23) % H, 30, 4);
  box(8, 6, 304, 18, PLUM);
  text("MISSION SETUP", W / 2, 11, { align: "center", c: CANDY.yellow });
  const opts = buildingOptions(save.mode);
  const opt = opts[Math.min(save.pick, opts.length - 1)];
  const lv = optionLevel(opt, save.mission);
  const skin = SKINS[save.skin % SKINS.length];
  const modeCol = { easy: CANDY.green, medium: CANDY.orange, hard: CANDY.red }[save.mode];
  const rowsDef = [
    { id: 0, label: "MODE", value: DIFFICULTIES[save.mode].name, col: modeCol },
    { id: 1, label: "BUILDING", value: opt.label, col: CANDY.purple, star: opt.key && save.stars[opt.type === "classic" ? `classic-${lv?.mission.id}-${save.mode}` : opt.key] },
    ...(opt.type === "classic" ? [{ id: 2, label: "MISSION", value: lv.mission.name, col: CANDY.pink }] : []),
    { id: 3, label: "OUTFIT", value: skin.name, col: CANDY.teal },
  ];
  let y = 32;
  for (const r of rowsDef) {
    const sel = setupRow === r.id;
    box(10, y, 300, 18, sel ? WHITE : "rgba(255,255,255,0.75)", sel ? INK : "rgba(27,16,51,0.5)");
    text(r.label, 18, y + 5, { c: INK, shadow: false });
    box(104, y + 2, 200, 14, r.col, INK, 3);
    text(r.value, 204, y + 5, { align: "center", c: WHITE });
    if (sel) { text("◀", 92, y + 5, { c: INK, shadow: false }); text("▶", 306, y + 5, { c: INK, shadow: false }); }
    if (r.star) for (let i = 0; i < r.star; i++) drawIcon(ctx, "star", 108 + i * 9, y + 5, CANDY.yellow);
    const rowId = r.id;
    hit(10, y, 92, 18, () => { setupRow = rowId; sfx.move(); });
    hit(104, y, 100, 18, () => { setupRow = rowId; changeSetup(rowId, -1); });
    hit(204, y, 106, 18, () => { setupRow = rowId; changeSetup(rowId, 1); });
    y += 22;
  }
  // info card
  const cy = y + 2;
  box(10, cy, 300, 246 - cy, "#fffaf0");
  if (lv) {
    drawThumb(lv, 16, cy + 6, 4, save.mode);
    const name = `${lv.mission.name}`;
    text(name, 104, cy + 6, { c: CANDY.purple, shadow: false });
    const lines = wrap(lv.mission.brief, 200, { vt: true, size: 16 });
    lines.slice(0, 4).forEach((l, i) => text(l, 104, cy + 18 + i * 13, { c: INK, vt: true, size: 16, shadow: false }));
    const bt = botTime(lv, save.mode);
    const nG = lv.guards.length;
    const statY = cy + 78;
    text(`${nG} GUARDS · ${fmt(DIFFICULTIES[save.mode].levelSeconds)} · ${DIFFICULTIES[save.mode].chances} ${DIFFICULTIES[save.mode].chances === 1 ? "CHANCE" : "CHANCES"}`, 16, statY, { c: INK, shadow: false });
    if (bt) {
      box(16, statY + 12, 138, 12, CANDY.green, INK, 3);
      text(`BOT CLEARED ✓ ${bt}s`, 85, statY + 14, { align: "center", c: WHITE });
    }
    text(lv.generated ? `FORGED · SEED ${lv.seed}` : "HAND-MADE MAP", 162, statY + 14, { c: "#636e72", shadow: false });
  } else {
    text("RANDOM BUILDING", 160, cy + 10, { align: "center", c: CANDY.purple, shadow: false });
    wrap("The forge builds a brand-new building from the rules of this mode. A bot plays it first: if the bot can't sneak through unseen, the building is scrapped and a new one is made.", 280, { vt: true, size: 16 })
      .forEach((l, i) => text(l, 20, cy + 26 + i * 13, { c: INK, vt: true, size: 16, shadow: false }));
  }
  // outfit preview and perk
  ctx.save();
  ctx.translate(278, cy + 4);
  ctx.scale(2, 2);
  drawPerson(ctx, 0, 0, skin.colors, skin.head, "down", Math.floor(clock * 4) % 4);
  ctx.restore();
  text(skin.perk, 20, 230, { c: INK, vt: true, size: 16, shadow: false });
  // start button
  const sel = setupRow === 4;
  pill(opt.type === "random" ? "FORGE & PLAY" : "START", 100, 253, 120, 18, sel ? (Math.floor(clock * 4) % 2 ? CANDY.pink : CANDY.red) : CANDY.pink);
  hit(100, 253, 120, 18, () => { setupRow = 4; startSelected(); });
  text(coarse ? "B: RULES" : "↑↓ ←→ · ENTER · B/SHIFT: RULES", W / 2, 275, { align: "center", c: PLUM, vt: true, size: 12, shadow: false });
  hit(0, 276, W, 12, () => { showRules = true; });
  if (showRules) drawRules();
}

function drawRules() {
  ctx.fillStyle = "rgba(27,16,51,0.85)";
  ctx.fillRect(0, 0, W, H);
  box(14, 20, 292, 250, "#fffaf0");
  text("HOW LEVELS ARE MADE", W / 2, 30, { align: "center", c: CANDY.purple, shadow: false });
  let y = 48;
  RULE_TEXT.forEach((r, i) => {
    const lines = wrap(`${i + 1}. ${r}`, 268, { vt: true, size: 16 });
    lines.forEach(l => { text(l, 24, y, { c: INK, vt: true, size: 16, shadow: false }); y += 12; });
    y += 3;
  });
  const rules = LEVEL_RULES[save.mode];
  y += 4;
  text(`${DIFFICULTIES[save.mode].name}: ${rules.guards} guards · ${rules.objectives.plant} bugs or ${rules.objectives.photo} photos`, 24, y, { c: CANDY.red, vt: true, size: 16, shadow: false });
  text(`speed ${DIFFICULTIES[save.mode].guardSpeed} · ${DIFFICULTIES[save.mode].excuseSeconds}s to type an excuse`, 24, y + 13, { c: CANDY.red, vt: true, size: 16, shadow: false });
  pill("GOT IT", 120, 244, 80, 16, CANDY.teal);
  hit(0, 0, W, H, () => { showRules = false; });
}

function drawForge() {
  skyBackground("#2d3436", "#6c5ce7");
  box(8, 6, 304, 18, PLUM);
  text("THE FORGE", W / 2, 11, { align: "center", c: CANDY.orange });
  if (F.current) drawThumb(F.current, 80, 34, 8, F.mode);
  const v = F.verdict;
  if (v) {
    const ok = v.ok;
    box(40, 168, 240, 18, ok ? CANDY.green : CANDY.red);
    text(F.log[0].why + (ok ? " ✓" : " ✗"), W / 2, 173, { align: "center" });
  }
  F.log.slice(1, 5).forEach((l, i) => text(`seed ${l.seed}: ${l.why.toLowerCase()}`, W / 2, 194 + i * 12, { align: "center", c: "rgba(255,255,255,0.7)", vt: true, size: 14, shadow: false }));
  text(`${DIFFICULTIES[F.mode].name} · TRY ${F.tries}`, W / 2, 246, { align: "center", c: CANDY.yellow });
  if (F.done) {
    pill("PLAY IT!", 110, 262, 100, 18, Math.floor(clock * 4) % 2 ? CANDY.pink : CANDY.red);
    hit(110, 262, 100, 18, () => { pressed.a = true; });
  } else text("generating + bot testing...", W / 2, 266, { align: "center", c: WHITE, vt: true, size: 16, shadow: false });
}

// ---------- the world ----------
function camOffset() {
  if (G.scroll) {
    const k = ease(Math.min(1, G.scroll.t / 0.45));
    return [lerp(G.scroll.from[0] * SW, G.scroll.to[0] * SW, k), lerp(G.scroll.from[1] * SH, G.scroll.to[1] * SH, k)];
  }
  return [G.cam.sx * SW, G.cam.sy * SH];
}

function drawPlay(dim = false) {
  const [ox, oy] = camOffset();
  const c = wctx;
  c.clearRect(0, 0, SW, SH);
  c.drawImage(G.mapCanvas, -ox, -oy);
  const x0 = Math.floor(ox / 16), y0 = Math.floor(oy / 16);
  drawTileFx(c, G.rows, x0, y0, x0 + 10, y0 + 8, G.art, G.theme, clock, ox, oy);

  // objectives
  for (const o of G.objectives) {
    const px = o.pos[0] * 16 - ox, py = o.pos[1] * 16 - oy;
    if (px < -16 || py < -16 || px > SW || py > SH) continue;
    if (o.done) {
      if (o.kind === "plant") { c.fillStyle = CANDY.green; c.fillRect(px + 11, py + 1, 4, 4); c.fillStyle = INK; c.fillRect(px + 12, py + 2, 2, 2); }
      else if (o.kind === "photo") drawIcon(c, "check", px + 4, py - 6, CANDY.green);
    } else {
      const b = Math.round(Math.sin(clock * 5 + o.i) * 2);
      c.strokeStyle = Math.floor(clock * 4) % 2 ? CANDY.yellow : WHITE;
      c.lineWidth = 1;
      c.strokeRect(px + 0.5, py + 0.5, 15, 15);
      drawIcon(c, "star", px + 4, py - 9 + b, CANDY.yellow);
    }
  }
  // exit arrows once done
  if (G.objectives.every(o => o.done)) {
    for (let ty = y0; ty <= y0 + 8; ty++) for (let tx = x0; tx <= x0 + 10; tx++) if (tileAt(tx, ty) === "E") {
      const b = Math.round(Math.sin(clock * 6) * 2);
      c.fillStyle = CANDY.green;
      c.fillRect(tx * 16 - ox + 6, ty * 16 - oy - 8 + b, 4, 4);
      c.fillRect(tx * 16 - ox + 4, ty * 16 - oy - 4 + b, 8, 2);
    }
  }

  // sight cones
  const vision = visionFor(G.diff, 0);
  for (const g of G.guards) {
    const gx = g.x * 16 + 8 - ox, gy = g.y * 16 + 8 - oy;
    if (gx < -80 || gy < -80 || gx > SW + 80 || gy > SH + 80) continue;
    const pts = coneRays(g, G.rows, vision, 18);
    c.beginPath();
    c.moveTo(gx, gy);
    for (const [x, y] of pts) c.lineTo(x * 16 + 8 - ox, y * 16 + 8 - oy);
    c.closePath();
    const calm = G.calm > 0 || G.grace > 0;
    const s = Math.min(1, g.sus);
    c.fillStyle = calm ? "rgba(72,219,251,0.22)" : `rgba(255,${Math.round(217 - 160 * s)},${Math.round(61 - 40 * s)},${0.28 + 0.25 * s})`;
    c.fill();
  }

  // people, sorted by depth
  const people = G.guards.map(g => ({ y: g.y * 16 + 8, g })).concat([{ y: G.player.y, p: G.player }]).sort((a, b) => a.y - b.y);
  for (const e of people) {
    if (e.g) {
      const g = e.g;
      const px = Math.round(g.x * 16 - ox), py = Math.round(g.y * 16 - oy - 4);
      if (px < -16 || py < -16 || px > SW || py > SH) continue;
      drawPerson(c, px, py, g.persona.colors, "guard", g.dir, g.moving ? Math.floor(clock * 7 + g.n) % 4 : 0, { badge: true, glasses: g.id === "penn", mustache: g.id === "boris" });
      if (G.calm > 0) { c.fillStyle = CANDY.blue; c.font = '8px "Press Start 2P"'; c.fillText("z", px + 12, py - 2 - (Math.floor(clock * 2) % 2) * 2); }
      else if (g.sus > 0.05) {
        c.fillStyle = INK; c.fillRect(px + 2, py - 5, 12, 4);
        c.fillStyle = g.sus > 0.6 ? CANDY.red : CANDY.yellow; c.fillRect(px + 3, py - 4, Math.round(10 * Math.min(1, g.sus)), 2);
      }
      if (g.inv) { c.fillStyle = CANDY.red; c.fillRect(px + 7, py - 9, 2, 4); c.fillRect(px + 7, py - 4, 2, 1); }
    } else {
      const p = e.p;
      const px = Math.round(p.x - 8 - ox), py = Math.round(p.y - 12 - oy);
      drawPerson(c, px, py, G.skin.colors, G.skin.head, p.dir, p.frame, { carry: p.carrying ? LOOT_COLOR[p.carrying] || CANDY.yellow : null });
      if (p.running && p.moving) { c.fillStyle = "rgba(255,255,255,0.6)"; c.fillRect(px + (p.dir === "left" ? 14 : -2), py + 13, 3, 1); }
    }
  }

  // prompt over a nearby objective
  const near = scene === "play" ? nearObjective() : null;
  if (near) {
    const px = near.pos[0] * 16 - ox, py = near.pos[1] * 16 - oy;
    const b = Math.round(Math.sin(clock * 8));
    c.fillStyle = INK; c.fillRect(px + 2, py - 20 + b, 12, 10);
    c.fillStyle = CANDY.pink; c.fillRect(px + 3, py - 19 + b, 10, 8);
    c.fillStyle = WHITE; c.font = '8px "Press Start 2P"'; c.textBaseline = "top"; c.fillText("A", px + 4, py - 19 + b);
  }

  // particles
  for (const f of G.fx) { c.fillStyle = f.col; c.fillRect(Math.round(f.x - ox), Math.round(f.y - oy), 2, 2); }

  // blit world
  const sh = G.shake > 0 ? Math.round((Math.random() - 0.5) * 6) : 0;
  ctx.fillStyle = INK;
  ctx.fillRect(0, HUD, W, H - HUD);
  ctx.drawImage(wb, sh, HUD + sh, SW * 2, SH * 2);
  if (G.flash > 0) { ctx.fillStyle = `rgba(255,255,255,${G.flash})`; ctx.fillRect(0, HUD, W, H - HUD); }

  // world-space text, drawn crisp at 2x
  for (const q of G.pops) {
    const k = q.t / 1.2;
    const x = (q.x - ox) * 2, y = (q.y - oy) * 2 + HUD - k * 24;
    ctx.globalAlpha = 1 - Math.max(0, k - 0.6) / 0.4;
    text(q.text, x, y, { align: "center", c: q.col, size: q.big ? 16 : 8 });
    ctx.globalAlpha = 1;
  }
  if (G.banner) {
    const t = G.banner.t;
    const slide = t < 0.25 ? 1 - ease(t / 0.25) : t > 1.9 ? ease((t - 1.9) / 0.3) : 0;
    const y = HUD + 8 - slide * 30;
    ctx.font = '8px "Press Start 2P"';
    const w = ctx.measureText(G.banner.text).width + 24;
    box(W / 2 - w / 2, y, w, 16, G.banner.col);
    text(G.banner.text, W / 2, y + 4, { align: "center", c: INK, shadow: false });
  }
  drawHud();
  if (dim) { ctx.fillStyle = "rgba(27,16,51,0.6)"; ctx.fillRect(0, 0, W, H); }
}

function drawHud() {
  const g = ctx.createLinearGradient(0, 0, W, 0);
  g.addColorStop(0, "#6c5ce7"); g.addColorStop(1, "#fd79a8");
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, W, HUD);
  ctx.fillStyle = INK; ctx.fillRect(0, HUD - 2, W, 2);
  // chances
  for (let i = 0; i < G.diff.chances; i++) drawIcon(ctx, "heart", 8 + i * 10, 6, i < G.chances ? CANDY.red : "#636e72");
  text(G.lv.generated ? G.lv.name : G.lv.name.split(" ").pop(), 8, 18, { c: WHITE, vt: true, size: 12, shadow: INK });
  // objectives
  const objs = G.objectives;
  const iconName = { grab: "safe", plant: "bug", photo: "cam" };
  let x = W / 2 - (objs.length * 12) / 2;
  for (const o of objs) {
    box(x, 5, 9, 9, o.done ? CANDY.green : "rgba(255,255,255,0.35)", INK, 2);
    drawIcon(ctx, o.done ? "check" : iconName[o.kind], x + 1, 6, o.done ? WHITE : CANDY.yellow);
    x += 12;
  }
  const left = objs.filter(o => !o.done).length;
  text(left ? G.lv.mission.name : `GO TO THE ${G.lv.exitName.toUpperCase()}!`, W / 2, 19, { align: "center", c: left ? WHITE : CANDY.yellow, vt: true, size: 12, shadow: INK });
  // timer
  const low = G.time < 30;
  box(W - 62, 5, 54, 12, low && Math.floor(clock * 4) % 2 ? CANDY.red : PLUM, INK, 3);
  drawIcon(ctx, "clock", W - 59, 7, CANDY.yellow);
  text(fmt(G.time), W - 14, 7, { align: "right", c: WHITE });
  text(G.player.running ? "RUNNING: NOISY!" : roomName(), W - 8, 19, { align: "right", c: G.player.running ? CANDY.yellow : WHITE, vt: true, size: 12, shadow: INK });
  if (!coarse) hit(W - 62, 5, 54, 12, () => { go("pause"); });
}

// ---------- mini-game screens ----------
function noiseBar(x, y, w, noise) {
  text("NOISE", x, y, { c: WHITE, size: 8 });
  box(x + 46, y, w - 46, 8, PLUM, INK, 2);
  ctx.fillStyle = noise > 0.66 ? CANDY.red : noise > 0.33 ? CANDY.orange : CANDY.green;
  ctx.fillRect(x + 46, y, (w - 46) * noise, 8);
}

function drawMini() {
  const s = M.s;
  ctx.fillStyle = "rgba(27,16,51,0.72)";
  ctx.fillRect(0, 0, W, H);
  const sh = M.shake > 0 ? Math.round((Math.random() - 0.5) * 6) : 0;
  ctx.save();
  ctx.translate(sh, 0);
  const panelCol = { grab: "#636e72", plant: "#2d3561", photo: "#2d3436" }[s.kind];
  box(16, 36, 288, 232, panelCol);
  box(16, 36, 288, 18, { grab: CANDY.orange, plant: CANDY.teal, photo: CANDY.pink }[s.kind], INK, 4);
  text(M.def.title, W / 2, 41, { align: "center", c: WHITE });
  if (s.kind === "grab") drawSafe(s);
  else if (s.kind === "plant") drawHack(s);
  else drawCamera(s);
  noiseBar(28, 230, 150, s.noise);
  wrap(M.def.help, 264, { vt: true, size: 14 }).forEach((l, i) => text(l, 28, 244 + i * 11, { c: "rgba(255,255,255,0.85)", vt: true, size: 14, shadow: false }));
  if (M.msg && M.msg.t < 0.8) {
    const k = M.msg.t / 0.8;
    ctx.globalAlpha = 1 - k;
    text(M.msg.text, W / 2, 120 - k * 20, { align: "center", c: M.msg.col, size: 16 });
    ctx.globalAlpha = 1;
  }
  ctx.restore();
  if (M.flash) { ctx.fillStyle = `rgba(255,255,255,${M.flash})`; ctx.fillRect(0, 0, W, H); M.flash = Math.max(0, M.flash - 0.08); }
  if (coarse) {
    pill("GIVE UP", 220, 230, 72, 14, CANDY.red);
    hit(220, 230, 72, 14, () => { pressed.b = true; });
  }
}

function drawSafe(s) {
  const cx = 110, cy = 140, r = 64;
  // safe door
  box(cx - 84, 62, 168, 158, "#8395a7", INK, 6);
  ctx.fillStyle = "#c8d6e5";
  for (const [rx, ry] of [[cx - 76, 70], [cx + 70, 70], [cx - 76, 208], [cx + 70, 208]]) ctx.fillRect(rx, ry, 4, 4);
  // dial
  ctx.fillStyle = INK; ctx.beginPath(); ctx.arc(cx, cy, r + 4, 0, Math.PI * 2); ctx.fill();
  const grd = ctx.createRadialGradient(cx - 20, cy - 20, 8, cx, cy, r);
  grd.addColorStop(0, "#f1f2f6"); grd.addColorStop(1, "#a4b0be");
  ctx.fillStyle = grd; ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2); ctx.fill();
  const rot = -(s.dial / DIAL) * Math.PI * 2;
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(rot);
  for (let i = 0; i < DIAL; i++) {
    const a = (i / DIAL) * Math.PI * 2 - Math.PI / 2;
    const len = i % 5 === 0 ? 8 : 4;
    ctx.strokeStyle = INK; ctx.lineWidth = i % 5 === 0 ? 2 : 1;
    ctx.beginPath();
    ctx.moveTo(Math.cos(a) * (r - 2), Math.sin(a) * (r - 2));
    ctx.lineTo(Math.cos(a) * (r - 2 - len), Math.sin(a) * (r - 2 - len));
    ctx.stroke();
    if (i % 5 === 0) {
      ctx.save();
      ctx.translate(Math.cos(a) * (r - 20), Math.sin(a) * (r - 20));
      ctx.rotate(-rot);
      ctx.font = '8px "Press Start 2P"'; ctx.textAlign = "center"; ctx.textBaseline = "middle"; ctx.fillStyle = INK;
      ctx.fillText(String(i), 0, 0);
      ctx.restore();
    }
  }
  ctx.restore();
  ctx.fillStyle = s.hot ? CANDY.green : CANDY.orange;
  ctx.beginPath(); ctx.arc(cx, cy, 14, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = INK; ctx.beginPath(); ctx.moveTo(cx - 6, cy - r - 10); ctx.lineTo(cx + 6, cy - r - 10); ctx.lineTo(cx, cy - r + 2); ctx.fill();
  ctx.fillStyle = CANDY.red; ctx.beginPath(); ctx.moveTo(cx - 4, cy - r - 9); ctx.lineTo(cx + 4, cy - r - 9); ctx.lineTo(cx, cy - r); ctx.fill();
  // stethoscope meter
  const prox = safeProximity(s);
  text("LISTEN", 214, 66, { c: WHITE });
  box(222, 80, 32, 100, PLUM, INK, 3);
  const bars = 10;
  for (let i = 0; i < bars; i++) {
    const on = prox * bars > i;
    ctx.fillStyle = on ? (i > 7 ? CANDY.green : i > 4 ? CANDY.yellow : CANDY.orange) : "#3d3d5c";
    ctx.fillRect(226, 172 - i * 9, 24, 6);
  }
  if (s.hot && Math.floor(clock * 10) % 2) { text("♪", 262, 86, { c: CANDY.green, size: 16 }); }
  // combination slots
  text("CODE", 214, 188, { c: WHITE });
  s.combo.forEach((n, i) => {
    const x = 210 + i * 18;
    box(x, 200, 14, 14, i < s.index ? CANDY.green : PLUM, INK, 2);
    text(i < s.index ? String(n).padStart(2, "0") : "??", x + 7, 203, { align: "center", c: WHITE, vt: true, size: 14, shadow: false });
  });
  if (coarse) {
    pill("SET", 200, 216, 40, 12, CANDY.green);
    hit(200, 212, 44, 18, () => { pressed.a = true; });
  }
}

function drawHack(s) {
  const colors = { up: CANDY.pink, right: CANDY.yellow, down: CANDY.teal, left: CANDY.lilac };
  const glyph = { up: "▲", right: "▶", down: "▼", left: "◀" };
  box(46, 66, 228, 120, "#130f40", INK, 4);
  for (let y = 70; y < 184; y += 4) { ctx.fillStyle = "rgba(72,219,251,0.06)"; ctx.fillRect(48, y, 224, 1); }
  if (s.phase === "show") {
    const k = hackShowing(s);
    text("MEMORIZE!", W / 2, 76, { align: "center", c: CANDY.blue });
    if (k >= 0) {
      const d = s.seq[k];
      box(W / 2 - 26, 98, 52, 52, colors[d], INK, 8);
      text(glyph[d], W / 2, 112, { align: "center", c: INK, size: 24, shadow: false });
    }
  } else {
    text("YOUR TURN: TYPE THE CODE", W / 2, 76, { align: "center", c: CANDY.yellow });
    if (s.lastOk >= 0 && M.t % 1 < 2) {
      const d = s.seq[s.lastOk];
      box(W / 2 - 20, 104, 40, 40, colors[d], INK, 8);
      text(glyph[d], W / 2, 114, { align: "center", c: INK, size: 16, shadow: false });
    }
  }
  const n = s.seq.length, gap = 22, x0 = W / 2 - ((n - 1) * gap) / 2;
  for (let i = 0; i < n; i++) {
    const filled = i < s.index;
    box(x0 + i * gap - 8, 160, 16, 16, filled ? colors[s.seq[i]] : "#3d3d5c", INK, 3);
    if (filled) text(glyph[s.seq[i]], x0 + i * gap, 164, { align: "center", c: INK, shadow: false });
  }
  if (coarse) text("USE THE D-PAD", W / 2, 200, { align: "center", c: WHITE, vt: true, size: 14, shadow: false });
}

function drawCamera(s) {
  const fx = 40, fy = 62, fw = 240, fh = 150;
  box(fx, fy, fw, fh, "#dfe6e9", INK, 2);
  const A = G.art;
  // the scene inside the viewfinder
  ctx.fillStyle = A.floor; ctx.fillRect(fx, fy, fw, fh);
  ctx.fillStyle = A.wall; ctx.fillRect(fx, fy, fw, 50);
  ctx.fillStyle = A.trim; ctx.fillRect(fx, fy + 50, fw, 3);
  ctx.save();
  ctx.beginPath(); ctx.rect(fx, fy, fw, fh); ctx.clip();
  const tg = photoTarget(s);
  const tx = fx + tg.x * fw, ty = fy + tg.y * fh;
  const blur = 1 - s.focus;
  const drawTarget = (x, y) => {
    ctx.fillStyle = INK; ctx.fillRect(x - 16, y - 12, 32, 24);
    ctx.fillStyle = "#fffaf0"; ctx.fillRect(x - 14, y - 10, 28, 20);
    ctx.fillStyle = CANDY.red; ctx.fillRect(x - 12, y - 8, 24, 3);
    ctx.fillStyle = INK; for (let i = 0; i < 3; i++) ctx.fillRect(x - 12, y - 2 + i * 4, 18 - i * 4, 2);
  };
  if (blur > 0.05) {
    ctx.globalAlpha = 0.35;
    for (const [dx, dy] of [[-1, 0], [1, 0], [0, -1], [0, 1]]) drawTarget(tx + dx * blur * 8, ty + dy * blur * 6);
    ctx.globalAlpha = 1 - blur * 0.6;
  }
  drawTarget(tx, ty);
  ctx.globalAlpha = 1;
  ctx.restore();
  // brackets and crosshair
  ctx.strokeStyle = WHITE; ctx.lineWidth = 2;
  for (const [bx, by, sx, sy] of [[fx + 6, fy + 6, 1, 1], [fx + fw - 6, fy + 6, -1, 1], [fx + 6, fy + fh - 6, 1, -1], [fx + fw - 6, fy + fh - 6, -1, -1]]) {
    ctx.beginPath(); ctx.moveTo(bx, by + 12 * sy); ctx.lineTo(bx, by); ctx.lineTo(bx + 12 * sx, by); ctx.stroke();
  }
  const cx = fx + s.cx * fw, cy = fy + s.cy * fh, cr = s.radius * fw;
  ctx.strokeStyle = s.on ? CANDY.green : CANDY.red;
  ctx.beginPath(); ctx.arc(cx, cy, cr, 0, Math.PI * 2); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(cx - cr - 6, cy); ctx.lineTo(cx - cr + 6, cy); ctx.moveTo(cx + cr - 6, cy); ctx.lineTo(cx + cr + 6, cy);
  ctx.moveTo(cx, cy - cr - 6); ctx.lineTo(cx, cy - cr + 6); ctx.moveTo(cx, cy + cr - 6); ctx.lineTo(cx, cy + cr + 6); ctx.stroke();
  if (Math.floor(clock * 2) % 2) { ctx.fillStyle = CANDY.red; ctx.beginPath(); ctx.arc(fx + 16, fy + 16, 3, 0, Math.PI * 2); ctx.fill(); }
  text("FOCUS", fx + fw - 92, fy + 10, { c: WHITE });
  box(fx + fw - 50, fy + 10, 40, 8, PLUM, INK, 2);
  ctx.fillStyle = s.focus >= 1 ? CANDY.green : CANDY.yellow;
  ctx.fillRect(fx + fw - 50, fy + 10, 40 * s.focus, 8);
  if (s.focus >= 1) text("SNAP NOW!", W / 2, fy + fh - 20, { align: "center", c: CANDY.green });
  if (coarse) {
    pill("SNAP", 200, 216, 48, 12, CANDY.green);
    hit(196, 212, 56, 18, () => { pressed.a = true; });
  }
}

// ---------- the interrogation desk ----------
function drawTalk() {
  const g = T.g, persona = g.persona;
  const bg = { boris: ["#ff7675", "#fab1a0"], dee: ["#a29bfe", "#dfe6e9"], penn: ["#0984e3", "#74b9ff"], kit: ["#fdcb6e", "#ffeaa7"] }[g.id] || ["#a29bfe", "#dfe6e9"];
  const sh = T.phase === "verdict" && T.t < 0.25 ? Math.round((Math.random() - 0.5) * 8) : 0;
  ctx.save();
  ctx.translate(sh, sh);
  // wall with stripes and a spotlight
  ctx.fillStyle = bg[0]; ctx.fillRect(-8, -8, W + 16, H + 16);
  ctx.fillStyle = bg[1];
  for (let x = -40; x < W + 40; x += 28) ctx.fillRect(x + ((clock * 8) % 28), 0, 12, 150);
  const spot = ctx.createRadialGradient(64, 90, 10, 64, 90, 120);
  spot.addColorStop(0, "rgba(255,255,220,0.7)"); spot.addColorStop(1, "rgba(255,255,220,0)");
  ctx.fillStyle = spot; ctx.fillRect(0, 0, W, 160);
  // window with night city
  box(232, 108, 70, 36, "#2d3561", INK, 2);
  ctx.fillStyle = "#ffeaa7"; for (let i = 0; i < 8; i++) ctx.fillRect(238 + (i * 9) % 60, 120 + ((i * 7) % 18), 3, 4);
  // portrait
  drawPortrait(ctx, 16, 30, 4, g.id, persona.colors, T.mood, clock);
  box(14, 132, 100, 14, PLUM, INK, 3);
  text(persona.name, 64, 135, { align: "center", c: CANDY.yellow });
  // speech bubble
  const bubbleText = T.phase === "verdict" ? T.verdict.reply.slice(0, Math.floor(T.replyShown)) : T.line.slice(0, Math.floor(T.shown));
  box(124, 28, 184, 66, WHITE, INK, 6);
  ctx.fillStyle = INK; ctx.beginPath(); ctx.moveTo(124, 60); ctx.lineTo(112, 70); ctx.lineTo(124, 70); ctx.fill();
  ctx.fillStyle = WHITE; ctx.beginPath(); ctx.moveTo(126, 61); ctx.lineTo(116, 68); ctx.lineTo(126, 68); ctx.fill();
  wrap(bubbleText, 172, { vt: true, size: 16 }).slice(0, 5).forEach((l, i) => text(l, 132, 33 + i * 12, { c: INK, vt: true, size: 16, shadow: false }));
  if (T.phase === "judging") {
    const dots = ".".repeat(1 + (Math.floor(T.t * 4) % 3));
    text(`thinking${dots}`, 132, 76, { c: "#636e72", vt: true, size: 16, shadow: false });
  }
  // desk
  ctx.fillStyle = "#e17055"; ctx.fillRect(-8, 150, W + 16, H);
  ctx.fillStyle = "#fab1a0"; ctx.fillRect(-8, 150, W + 16, 4);
  ctx.fillStyle = "#d35400"; for (let y = 162; y < H; y += 14) ctx.fillRect(-8, y, W + 16, 1);
  // the fake ID card
  ctx.save();
  ctx.translate(14, 164); ctx.rotate(-0.04);
  box(0, 0, 108, 70, "#dff9fb", INK, 4);
  ctx.fillStyle = CANDY.purple; ctx.fillRect(0, 0, 108, 12);
  text("STAFF ID", 54, 2, { align: "center", c: WHITE });
  box(6, 18, 30, 34, "#74b9ff", INK, 2);
  ctx.save(); ctx.translate(7, 20); ctx.scale(1.75, 1.75); drawPerson(ctx, 0, 0, G.skin.colors, G.skin.head, "down", 0); ctx.restore();
  text(G.alias, 42, 20, { c: INK, vt: true, size: 14, shadow: false });
  text("DEPT", 42, 32, { c: "#636e72", vt: true, size: 12, shadow: false });
  text(G.dept, 42, 41, { c: CANDY.red, vt: true, size: 14, shadow: false });
  const holo = `hsl(${(clock * 120) % 360},90%,65%)`;
  ctx.fillStyle = holo; ctx.beginPath(); ctx.arc(94, 58, 7, 0, Math.PI * 2); ctx.fill();
  text("FAKE?", 6, 57, { c: "rgba(0,0,0,0.25)", vt: true, size: 12, shadow: false });
  ctx.restore();
  // excuse form
  box(130, 158, 180, 100, "#fffaf0", INK, 3);
  text("EXCUSE FORM", 220, 162, { align: "center", c: CANDY.purple, shadow: false });
  ctx.fillStyle = "#dfe6e9"; for (let y = 184; y < 230; y += 12) ctx.fillRect(136, y, 168, 1);
  const typed = T.phase === "typing" ? excuseInput.value : T.text || "";
  const lines = wrap(typed, 168, { vt: true, size: 16 });
  lines.slice(0, T.phase === "verdict" ? 3 : 4).forEach((l, i) => text(l, 136, 173 + i * 12, { c: T.phase === "verdict" ? "#636e72" : INK, vt: true, size: 16, shadow: false }));
  if (T.phase === "typing") {
    const last = lines[Math.min(3, lines.length - 1)] || "";
    ctx.font = "16px VT323";
    const cx = 136 + ctx.measureText(last).width + 1, cyy = 173 + Math.min(3, lines.length - 1) * 12;
    if (Math.floor(clock * 3) % 2) { ctx.fillStyle = CANDY.pink; ctx.fillRect(cx, cyy + 1, 5, 11); }
    if (!typed) text("type why you're here...", 136, 173, { c: "#b2bec3", vt: true, size: 16, shadow: false });
    text(`${typed.length}/80`, 304, 233, { align: "right", c: "#636e72", vt: true, size: 12, shadow: false });
    // timer bar
    const k = Math.max(0, T.timer / G.diff.excuseSeconds);
    box(136, 246, 168, 6, "#dfe6e9", INK, 2);
    ctx.fillStyle = k < 0.3 ? CANDY.red : k < 0.6 ? CANDY.orange : CANDY.green;
    ctx.fillRect(136, 246, 168 * k, 6);
    text(`${Math.ceil(T.timer)}s`, 136, 233, { c: k < 0.3 ? CANDY.red : "#636e72", vt: true, size: 12, shadow: false });
    pill("SAY IT", 240, 266, 64, 16, CANDY.pink);
    hit(240, 266, 64, 16, () => { if (T.t > 0.3) submitExcuse(); });
    text("ENTER to say it", 136, 270, { c: WHITE, vt: true, size: 14, shadow: INK });
  }
  if (T.phase === "verdict") {
    const v = T.verdict;
    // notes
    const notes = v.notes || [];
    notes.forEach((n, i) => text(`${n.sign} ${n.text}`, 136, 211 + i * 10, { c: n.sign === "+" ? "#00a86b" : CANDY.red, vt: true, size: 12, shadow: false }));
    if (v.source === "claude" && v.aiNote) text(`AI: ${v.aiNote}`.slice(0, 44), 136, 242, { c: CANDY.purple, vt: true, size: 12, shadow: false });
    // stamp
    const k = Math.min(1, T.t / 0.18);
    const scale = 2.4 - 1.4 * ease(k);
    ctx.save();
    ctx.translate(220, 196);
    ctx.rotate(-0.22);
    ctx.scale(scale, scale);
    ctx.globalAlpha = Math.min(1, k * 1.5) * 0.92;
    const col = v.ok ? "#00b894" : "#d63031";
    ctx.strokeStyle = col; ctx.lineWidth = 3;
    ctx.strokeRect(-56, -14, 112, 28);
    ctx.font = '12px "Press Start 2P"'; ctx.textAlign = "center"; ctx.textBaseline = "middle"; ctx.fillStyle = col;
    ctx.fillText(v.ok ? "APPROVED" : "DENIED", 0, 1);
    ctx.restore();
    ctx.globalAlpha = 1;
    text(v.source === "claude" ? "JUDGED BY CLAUDE" : "JUDGED BY THE RULES ENGINE", 14, 244, { c: WHITE, vt: true, size: 12, shadow: INK });
    if (T.t > 0.8) {
      pill(v.ok ? "SNEAK ON" : G.chances > 1 ? "OUCH" : "...", 14, 262, 100, 18, v.ok ? CANDY.green : CANDY.red);
      hit(14, 262, 100, 18, () => { pressed.a = true; });
    }
  }
  if (T.phase === "intro") text(coarse ? "TAP" : "ENTER ▶", 300, 84, { align: "right", c: "#b2bec3", vt: true, size: 12, shadow: false });
  ctx.restore();
}

function drawPause() {
  ctx.fillStyle = "rgba(27,16,51,0.75)";
  ctx.fillRect(0, 0, W, H);
  box(80, 60, 160, 168, "#fffaf0");
  text("PAUSED", W / 2, 72, { align: "center", c: CANDY.purple, shadow: false });
  PAUSE_ITEMS.forEach((it, i) => {
    const label = it === "MUSIC" ? `MUSIC: ${save.music ? "ON" : "OFF"}` : it === "SOUND" ? `SOUND: ${save.sound ? "ON" : "OFF"}` : it;
    const y = 96 + i * 24;
    pill(label, 96, y, 128, 16, pauseRow === i ? CANDY.pink : CANDY.lilac);
    hit(96, y, 128, 16, () => { pauseRow = i; pauseAction(it); });
  });
}

function drawResult() {
  box(30, 44, 260, 210, "#fffaf0");
  const col = R.won ? CANDY.green : CANDY.red;
  box(30, 44, 260, 24, col, INK, 4);
  text(R.title, W / 2, 52, { align: "center", c: WHITE });
  wrap(R.sub, 236, { vt: true, size: 16 }).forEach((l, i) => text(l, 42, 76 + i * 13, { c: INK, vt: true, size: 16, shadow: false }));
  if (R.won) {
    for (let i = 0; i < 3; i++) {
      const on = i < R.stars;
      const k = Math.min(1, Math.max(0, sceneT * 3 - i * 0.6));
      ctx.save();
      ctx.translate(124 + i * 36, 120);
      ctx.scale(3 * k, 3 * k);
      drawIcon(ctx, "star", -3.5, -3.5, on ? CANDY.yellow : "#dfe6e9");
      ctx.restore();
    }
    const labels = ["MADE IT OUT", G.fails === 0 ? "NO FAILED EXCUSES" : `${G.fails} FAILED EXCUSE${G.fails > 1 ? "S" : ""}`, R.par ? `PAR ${fmt(R.par)}` : "NO PAR"];
    labels.forEach((l, i) => text(`${i < R.stars ? "★" : "☆"} ${l}`, 50, 148 + i * 12, { c: i < R.stars ? INK : "#b2bec3", vt: true, size: 16, shadow: false }));
  }
  const stats = [`TIME ${fmt(R.elapsed)}`, `CAUGHT ${G.caughtCount}x`, `TALKED OUT ${G.passes}x`, G.bot ? `BOT ${fmt(G.bot)}` : ""].filter(Boolean);
  stats.forEach((s, i) => text(s, 180, 148 + i * 12, { c: CANDY.purple, vt: true, size: 16, shadow: false }));
  const items = resultItems();
  const w = 74, gap = 8, x0 = W / 2 - (items.length * w + (items.length - 1) * gap) / 2;
  items.forEach((it, i) => {
    const x = x0 + i * (w + gap);
    pill(it, x, 222, w, 18, R.row === i ? CANDY.pink : CANDY.lilac);
    hit(x, 222, w, 18, () => { R.row = i; resultAction(it); });
  });
}

// ---------- intro: the handheld zooms in ----------
let introDone = false;
function layout() {
  const unit = document.getElementById("unit");
  const touch = document.getElementById("touch");
  const touchH = coarse && introDone ? Math.min(220, window.innerHeight * 0.34) : 0;
  if (touch) touch.style.height = `${touchH}px`;
  const availW = window.innerWidth - 16, availH = window.innerHeight - 16 - touchH;
  const s = Math.min(availW / W, availH / H);
  const w = Math.floor(W * s), h = Math.floor(H * s);
  unit.style.width = `${w}px`;
  unit.style.height = `${h}px`;
  unit.style.marginTop = touchH ? `${Math.max(0, (availH - h) / 2)}px` : "";
  if (T && T.phase === "typing") positionInput();
  return { w, h };
}
window.addEventListener("resize", layout);

function startIntro() {
  const unit = document.getElementById("unit");
  const deco = document.getElementById("deco");
  const { h } = layout();
  if (reduceMotion) { finishIntro(true); return; }
  const s0 = Math.min((window.innerWidth * 0.9) / (unit.offsetWidth * 1.3), (window.innerHeight * 0.92) / (h * 2.4));
  const from = `translateY(${-0.6 * h * s0}px) scale(${s0})`;
  unit.style.transform = from;
  deco.style.opacity = "1";
  bootStart = performance.now();
  setTimeout(() => {
    if (introDone) return;
    sfx.chime();
    const anim = unit.animate([{ transform: from }, { transform: "translateY(0px) scale(1)" }], { duration: 1300, easing: "cubic-bezier(.7,0,.2,1)", fill: "forwards" });
    deco.animate([{ opacity: 1 }, { opacity: 1, offset: 0.5 }, { opacity: 0 }], { duration: 1300, fill: "forwards" });
    anim.onfinish = () => finishIntro(false);
  }, 2000);
}

function finishIntro(skipped) {
  if (introDone) return;
  introDone = true;
  const unit = document.getElementById("unit");
  unit.getAnimations().forEach(a => a.cancel());
  unit.style.transform = "none";
  const deco = document.getElementById("deco");
  deco.getAnimations().forEach(a => a.cancel());
  deco.style.display = "none";
  document.body.classList.add("ready");
  if (coarse) document.getElementById("touch").hidden = false;
  layout();
  go("title");
  if (skipped) sfx.chime();
}

// ---------- main loop ----------
let last = performance.now();
function frame(now) {
  const dt = Math.min(1 / 30, (now - last) / 1000);
  last = now;
  update(dt);
  for (const k in pressed) pressed[k] = false;
  anyKey = false;
  draw();
  requestAnimationFrame(frame);
}

document.addEventListener("visibilitychange", () => { if (document.hidden && scene === "play") go("pause"); });

(async function boot() {
  try {
    await Promise.race([
      Promise.all([document.fonts.load('8px "Press Start 2P"'), document.fonts.load("16px VT323")]),
      new Promise(r => setTimeout(r, 2500)),
    ]);
  } catch { /* fonts are optional */ }
  checkApi();
  startIntro();
  requestAnimationFrame(frame);
})();

// for debugging in the console
window.FAKE_ID = { get G() { return G; }, get scene() { return scene; }, get mini() { return M; }, get talk() { return T; }, aiAvailable };
