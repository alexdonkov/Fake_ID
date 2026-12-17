// Mini-games: pure state machines, drawn by the game in main.js.
// Each create() takes { challenge 1..5, seed }; each step(state, dt, input) returns
// a list of events for sounds and effects. Mistakes make noise; at full noise the
// alarm goes off (state.failed) and a guard comes to look.

export const DIAL = 40;
const lvl = c => Math.max(1, Math.min(5, Math.round(c || 1))) - 1;
const ARROWS = ["up", "right", "down", "left"];

function rng(seed) {
  let a = (seed >>> 0) || 1;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function addNoise(s, ev) {
  s.noise = Math.min(1, s.noise + s.missNoise);
  if (s.noise >= 0.999) { s.noise = 1; s.failed = true; ev.push("alarm"); }
}

export function dialDistance(a, b) {
  const d = Math.abs((((a - b) % DIAL) + DIAL) % DIAL);
  return Math.min(d, DIAL - d);
}

// ---- Safe: turn the dial, listen for the click, set each number ----
const SAFE = { digits: [2, 3, 3, 4, 5], tolerance: [1.6, 1.2, 1.0, 0.8, 0.6], hearing: [12, 9, 7, 6, 5], noise: [0.2, 0.25, 0.3, 0.34, 0.4] };
export const DIAL_SPEED = 12; // numbers per second

export function createSafe({ challenge = 1, seed = 1 } = {}) {
  const i = lvl(challenge), r = rng(seed * 7 + 1);
  const combo = [];
  let prev = 0;
  while (combo.length < SAFE.digits[i]) {
    const n = Math.floor(r() * DIAL);
    if (dialDistance(n, prev) >= 5) { combo.push(n); prev = n; }
  }
  return {
    kind: "grab", combo, index: 0, dial: 0, hot: false, t: 0, noise: 0, done: false, failed: false,
    tolerance: SAFE.tolerance[i], hearing: SAFE.hearing[i], missNoise: SAFE.noise[i], resetOnMiss: i >= 2,
  };
}

export function safeProximity(s) {
  if (s.done) return 0;
  const d = dialDistance(s.dial, s.combo[s.index]);
  return d >= s.hearing ? 0 : 1 - d / s.hearing;
}

export function safeStep(s, dt, input = {}) {
  if (s.done || s.failed) return [];
  const ev = [];
  s.t += dt;
  const dir = (input.right ? 1 : 0) - (input.left ? 1 : 0);
  if (dir) {
    const before = Math.floor(s.dial);
    s.dial = (((s.dial + dir * DIAL_SPEED * (input.fine ? 0.3 : 1) * dt) % DIAL) + DIAL) % DIAL;
    if (Math.floor(s.dial) !== before) ev.push("tick");
  }
  const inWindow = dialDistance(s.dial, s.combo[s.index]) <= s.tolerance;
  if (inWindow && !s.hot) ev.push("click");
  s.hot = inWindow;
  if (input.press) {
    if (inWindow) {
      s.index++;
      s.hot = false;
      ev.push("set");
      if (s.index >= s.combo.length) { s.done = true; ev.push("open"); }
    } else {
      ev.push("miss");
      if (s.resetOnMiss) s.index = 0;
      addNoise(s, ev);
    }
  }
  return ev;
}

// ---- Hack: watch the arrow code, then type it back ----
const HACK = { length: [3, 4, 5, 6, 7], stepTime: [0.75, 0.6, 0.5, 0.42, 0.36], noise: [0.2, 0.25, 0.3, 0.34, 0.4] };

export function createHack({ challenge = 1, seed = 1 } = {}) {
  const i = lvl(challenge), r = rng(seed * 13 + 5);
  const seq = [];
  while (seq.length < HACK.length[i]) {
    const a = ARROWS[Math.floor(r() * 4)];
    if (seq.length >= 2 && seq[seq.length - 1] === a && seq[seq.length - 2] === a) continue;
    seq.push(a);
  }
  const stepTime = HACK.stepTime[i];
  return { kind: "plant", seq, phase: "show", t: 0, index: 0, stepTime, showLen: seq.length * stepTime + 0.35, noise: 0, missNoise: HACK.noise[i], done: false, failed: false, lastOk: -1 };
}

export function hackShowing(s) {
  if (s.phase !== "show") return -1;
  const k = Math.floor(s.t / s.stepTime);
  const within = s.t - k * s.stepTime;
  return k < s.seq.length && within < s.stepTime * 0.78 ? k : -1;
}

export function hackStep(s, dt, input = {}) {
  if (s.done || s.failed) return [];
  const ev = [];
  if (s.phase === "show") {
    const before = hackShowing(s);
    s.t += dt;
    const now = hackShowing(s);
    if (now >= 0 && now !== before) ev.push("beep");
    if (s.t >= s.showLen) { s.phase = "input"; s.t = 0; ev.push("go"); }
    return ev;
  }
  s.t += dt;
  if (!input.dir) return ev;
  if (input.dir === s.seq[s.index]) {
    s.lastOk = s.index;
    s.index++;
    ev.push("ok");
    if (s.index >= s.seq.length) { s.done = true; ev.push("done"); }
  } else {
    ev.push("miss");
    s.index = 0; s.lastOk = -1; s.phase = "show"; s.t = 0;
    addNoise(s, ev);
  }
  return ev;
}

// ---- Camera: keep the target in the crosshair until it is sharp, then snap ----
const PHOTO = { radius: [0.16, 0.13, 0.11, 0.095, 0.085], drift: [0.6, 0.8, 1.0, 1.2, 1.4], fill: [0.8, 1.0, 1.1, 1.25, 1.4], noise: [0.2, 0.25, 0.3, 0.34, 0.4] };
export const CROSSHAIR_SPEED = 0.9; // frame widths per second

export function createPhoto({ challenge = 1, seed = 1 } = {}) {
  const i = lvl(challenge), r = rng(seed * 31 + 9);
  const w = PHOTO.drift[i];
  return {
    kind: "photo", t: 0, cx: 0.5, cy: 0.75, focus: 0, noise: 0, done: false, failed: false, on: false,
    radius: PHOTO.radius[i], fillTime: PHOTO.fill[i], missNoise: PHOTO.noise[i],
    w1: w * (1 + 0.3 * r()), w2: w * 1.3 * (1 + 0.3 * r()), p1: r() * Math.PI * 2, p2: r() * Math.PI * 2,
  };
}

export function photoTarget(s) {
  return { x: 0.5 + 0.28 * Math.sin(s.w1 * s.t + s.p1), y: 0.5 + 0.22 * Math.sin(s.w2 * s.t + s.p2) };
}

export function photoStep(s, dt, input = {}) {
  if (s.done || s.failed) return [];
  const ev = [];
  s.t += dt;
  const clamp = v => Math.max(0, Math.min(1, v));
  s.cx = clamp(s.cx + (input.dx || 0) * CROSSHAIR_SPEED * dt);
  s.cy = clamp(s.cy + (input.dy || 0) * CROSSHAIR_SPEED * dt);
  const tg = photoTarget(s);
  const on = Math.hypot(tg.x - s.cx, tg.y - s.cy) <= s.radius;
  const before = s.focus;
  s.focus = on ? Math.min(1, s.focus + dt / s.fillTime) : Math.max(0, s.focus - (1.5 * dt) / s.fillTime);
  if (s.focus >= 1 && before < 1) ev.push("sharp");
  s.on = on;
  if (input.press) {
    if (s.focus >= 1) { s.done = true; ev.push("snap"); }
    else { ev.push("blur"); s.focus = 0; addNoise(s, ev); }
  }
  return ev;
}

export const MINIGAMES = {
  grab: { create: createSafe, step: safeStep, title: "CRACK THE SAFE", help: "LEFT/RIGHT turn · listen for the CLICK · A sets the number · B gives up" },
  plant: { create: createHack, step: hackStep, title: "HACK THE LOCK", help: "Watch the code, then press the same arrows · B gives up" },
  photo: { create: createPhoto, step: photoStep, title: "GET THE SHOT", help: "Arrows aim · hold on target until it's sharp · A snaps · B gives up" },
};
