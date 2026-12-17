// Chiptune sound effects and a looping tune, made with the Web Audio API.

let ac = null, master = null, musicGain = null;
let soundOn = true, musicOn = true;
let musicTimer = null, nextNote = 0, step = 0, tempo = 132, songMood = "sneak";

export function unlockAudio() {
  if (ac) { if (ac.state === "suspended") ac.resume(); return; }
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return;
  ac = new AC();
  master = ac.createGain(); master.gain.value = 0.5; master.connect(ac.destination);
  musicGain = ac.createGain(); musicGain.gain.value = 0.22; musicGain.connect(master);
}

export function setSound(on) { soundOn = on; }
export function setMusic(on) { musicOn = on; if (!on) stopMusic(); }
export const soundState = () => ({ soundOn, musicOn });

function tone(freq, dur, { type = "square", vol = 0.25, slide = 0, delay = 0, dest = null } = {}) {
  if (!ac || (!soundOn && !dest)) return;
  const t = ac.currentTime + delay;
  const o = ac.createOscillator(), g = ac.createGain();
  o.type = type;
  o.frequency.setValueAtTime(freq, t);
  if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(30, freq + slide), t + dur);
  g.gain.setValueAtTime(vol, t);
  g.gain.exponentialRampToValueAtTime(0.0008, t + dur);
  o.connect(g); g.connect(dest || master);
  o.start(t); o.stop(t + dur + 0.02);
}

function noise(dur, { vol = 0.2, delay = 0, hp = 800, dest = null } = {}) {
  if (!ac || (!soundOn && !dest)) return;
  const t = ac.currentTime + delay;
  const len = Math.floor(ac.sampleRate * dur);
  const buf = ac.createBuffer(1, len, ac.sampleRate);
  const d = buf.getChannelData(0);
  for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
  const src = ac.createBufferSource(); src.buffer = buf;
  const f = ac.createBiquadFilter(); f.type = "highpass"; f.frequency.value = hp;
  const g = ac.createGain();
  g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0008, t + dur);
  src.connect(f); f.connect(g); g.connect(dest || master);
  src.start(t);
}

const N = n => 440 * Math.pow(2, (n - 69) / 12);

export const sfx = {
  blip: () => tone(880, 0.05, { vol: 0.12 }),
  move: () => tone(660, 0.04, { vol: 0.1 }),
  select: () => { tone(988, 0.06, { vol: 0.15 }); tone(1319, 0.08, { vol: 0.15, delay: 0.05 }); },
  back: () => tone(440, 0.08, { vol: 0.12, slide: -120 }),
  chime: () => [72, 76, 79, 84, 88].forEach((n, i) => tone(N(n), 0.25, { type: "triangle", vol: 0.2, delay: i * 0.07 })),
  step: () => noise(0.02, { vol: 0.03, hp: 3000 }),
  run: () => noise(0.03, { vol: 0.07, hp: 1800 }),
  banner: () => { tone(N(79), 0.08, { vol: 0.12 }); tone(N(84), 0.12, { vol: 0.12, delay: 0.08 }); },
  huh: () => { tone(500, 0.1, { vol: 0.15, slide: 300 }); },
  caught: () => { tone(N(84), 0.08, { vol: 0.25 }); tone(N(91), 0.3, { vol: 0.25, delay: 0.08 }); noise(0.2, { vol: 0.1, delay: 0.05 }); },
  type: () => tone(1200 + Math.random() * 400, 0.015, { vol: 0.05 }),
  think: () => tone(700, 0.05, { type: "triangle", vol: 0.08 }),
  stamp: () => { noise(0.12, { vol: 0.4, hp: 100 }); tone(90, 0.15, { type: "sine", vol: 0.4, slide: -40 }); },
  pass: () => [72, 76, 79, 84].forEach((n, i) => tone(N(n), 0.12, { vol: 0.15, delay: 0.25 + i * 0.08 })),
  fail: () => [67, 63, 60, 55].forEach((n, i) => tone(N(n), 0.16, { type: "sawtooth", vol: 0.12, delay: 0.25 + i * 0.12 })),
  tick: () => tone(2400, 0.01, { vol: 0.04 }),
  click: () => { tone(3200, 0.02, { vol: 0.2 }); noise(0.03, { vol: 0.12, hp: 4000 }); },
  set: () => { tone(N(84), 0.06, { vol: 0.15 }); tone(N(88), 0.08, { vol: 0.15, delay: 0.05 }); },
  open: () => [72, 76, 79, 84, 88, 91].forEach((n, i) => tone(N(n), 0.12, { vol: 0.15, delay: i * 0.06 })),
  miss: () => { tone(160, 0.18, { type: "sawtooth", vol: 0.2, slide: -60 }); },
  alarm: () => { for (let i = 0; i < 4; i++) { tone(900, 0.18, { type: "sawtooth", vol: 0.18, delay: i * 0.36, slide: 500 }); tone(1400, 0.18, { type: "sawtooth", vol: 0.18, delay: i * 0.36 + 0.18, slide: -500 }); } },
  beep: dir => tone({ up: N(84), right: N(88), down: N(76), left: N(79) }[dir] || 880, 0.12, { vol: 0.15 }),
  ok: () => tone(N(91), 0.05, { vol: 0.12 }),
  go: () => tone(N(96), 0.1, { vol: 0.15 }),
  sharp: () => tone(N(96), 0.06, { type: "triangle", vol: 0.15 }),
  shutter: () => { noise(0.05, { vol: 0.35, hp: 2000 }); noise(0.05, { vol: 0.25, hp: 2000, delay: 0.07 }); },
  blur: () => { noise(0.1, { vol: 0.2, hp: 500 }); tone(220, 0.15, { vol: 0.12, slide: -80 }); },
  grab: () => [84, 88, 91, 96].forEach((n, i) => tone(N(n), 0.08, { type: "triangle", vol: 0.18, delay: i * 0.05 })),
  win: () => [72, 72, 72, 76, 79, 79, 76, 79, 84].forEach((n, i) => tone(N(n), 0.14, { vol: 0.16, delay: i * 0.11 })),
  lose: () => [64, 63, 62, 61].forEach((n, i) => tone(N(n), 0.28, { type: "triangle", vol: 0.2, delay: i * 0.25 })),
};

// ---- Music: a tiny 3-channel sequencer ----
const SONGS = {
  sneak: {
    tempo: 132,
    bass: [45, 0, 45, 0, 48, 0, 45, 0, 43, 0, 43, 0, 47, 0, 43, 0],
    lead: [69, 0, 72, 0, 76, 0, 74, 72, 0, 0, 71, 0, 67, 0, 69, 0, 69, 0, 72, 0, 76, 0, 79, 76, 74, 0, 72, 0, 71, 0, 0, 0],
    drum: [1, 0, 2, 0, 1, 1, 2, 0],
  },
  menu: {
    tempo: 118,
    bass: [48, 0, 55, 0, 53, 0, 55, 0, 45, 0, 52, 0, 50, 0, 52, 0],
    lead: [72, 76, 79, 76, 81, 79, 76, 72, 74, 77, 81, 77, 79, 0, 0, 0, 72, 76, 79, 84, 83, 79, 76, 74, 72, 0, 74, 0, 72, 0, 0, 0],
    drum: [1, 0, 2, 0, 1, 0, 2, 2],
  },
  tense: {
    tempo: 156,
    bass: [45, 45, 0, 45, 46, 46, 0, 46, 45, 45, 0, 45, 44, 44, 0, 44],
    lead: [81, 0, 80, 0, 81, 0, 0, 0, 84, 0, 83, 0, 81, 0, 0, 0],
    drum: [1, 2, 1, 2, 1, 2, 1, 1],
  },
};

export function playMusic(mood = "sneak") {
  if (!ac || !musicOn) return;
  if (musicTimer && mood === songMood) return;
  songMood = mood;
  tempo = SONGS[mood].tempo;
  if (musicTimer) return;
  nextNote = ac.currentTime + 0.05;
  step = 0;
  musicTimer = setInterval(scheduler, 25);
}

export function stopMusic() {
  if (musicTimer) clearInterval(musicTimer);
  musicTimer = null;
}

function scheduler() {
  if (!ac || !musicOn) return;
  const song = SONGS[songMood];
  const sixteenth = 60 / tempo / 4;
  while (nextNote < ac.currentTime + 0.12) {
    const delay = nextNote - ac.currentTime;
    const b = song.bass[step % song.bass.length];
    if (b) tone(N(b), sixteenth * 1.8, { type: "triangle", vol: 0.5, delay, dest: musicGain });
    const l = song.lead[step % song.lead.length];
    if (l) tone(N(l), sixteenth * 1.6, { type: "square", vol: 0.18, delay, dest: musicGain });
    const d = song.drum[step % song.drum.length];
    if (d === 1) noise(0.04, { vol: 0.25, hp: 4000, delay, dest: musicGain });
    if (d === 2) { noise(0.08, { vol: 0.3, hp: 900, delay, dest: musicGain }); }
    step++;
    nextNote += sixteenth;
  }
}
