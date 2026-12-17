import { test } from "node:test";
import assert from "node:assert/strict";
import {
  DIAL, dialDistance, createSafe, safeStep, safeProximity,
  createHack, hackStep, createPhoto, photoStep, photoTarget, MINIGAMES,
} from "../src/minigames.js";

const DT = 1 / 60;

function turnTo(s, n, max = 4000) {
  const events = [];
  for (let i = 0; i < max && dialDistance(s.dial, n) > 0.15; i++) events.push(...safeStep(s, DT, { right: true }));
  return events;
}

test("safe combos are seeded, inside the dial and grow with the challenge", () => {
  assert.deepEqual(createSafe({ challenge: 2, seed: 7 }).combo, createSafe({ challenge: 2, seed: 7 }).combo);
  const lens = [1, 2, 3, 4, 5].map(c => createSafe({ challenge: c, seed: 3 }).combo.length);
  for (let i = 1; i < lens.length; i++) assert.ok(lens[i] >= lens[i - 1]);
  assert.ok(lens[0] >= 2 && lens[4] > lens[0]);
  for (let seed = 1; seed < 30; seed++) {
    const s = createSafe({ challenge: 5, seed });
    for (const n of s.combo) assert.ok(Number.isInteger(n) && n >= 0 && n < DIAL);
    for (let i = 1; i < s.combo.length; i++) assert.ok(dialDistance(s.combo[i], s.combo[i - 1]) >= 5);
  }
});

test("the dial clicks on the right number and opens after the last one", () => {
  const s = createSafe({ challenge: 1, seed: 11 });
  for (let i = 0; i < s.combo.length; i++) {
    const ev = turnTo(s, s.combo[i]);
    assert.ok(ev.includes("click"), `digit ${i} should click`);
    assert.equal(ev.filter(e => e === "click").length >= 1, true);
    const pressed = safeStep(s, DT, { press: true });
    assert.ok(pressed.includes("set"));
    if (i === s.combo.length - 1) assert.ok(pressed.includes("open"));
  }
  assert.equal(s.done, true);
});

test("setting the wrong number makes noise, and resets the safe on harder levels", () => {
  const easy = createSafe({ challenge: 1, seed: 5 });
  turnTo(easy, easy.combo[0]); safeStep(easy, DT, { press: true });
  turnTo(easy, (easy.combo[1] + 20) % DIAL);
  assert.ok(safeStep(easy, DT, { press: true }).includes("miss"));
  assert.ok(easy.noise > 0);
  assert.equal(easy.index, 1, "easy keeps the digits you already set");

  const hard = createSafe({ challenge: 4, seed: 5 });
  turnTo(hard, hard.combo[0]); safeStep(hard, DT, { press: true });
  turnTo(hard, (hard.combo[1] + 20) % DIAL);
  safeStep(hard, DT, { press: true });
  assert.equal(hard.index, 0, "hard starts over");
});

test("enough mistakes set off the alarm", () => {
  const s = createSafe({ challenge: 3, seed: 2 });
  let ev = [];
  for (let i = 0; i < 20 && !s.failed; i++) {
    turnTo(s, (s.combo[s.index] + 20) % DIAL);
    ev = safeStep(s, DT, { press: true });
  }
  assert.equal(s.failed, true);
  assert.ok(ev.includes("alarm"));
  assert.ok(safeStep(s, DT, { press: true }).length === 0, "a failed safe ignores input");
});

test("the stethoscope hears the number only up close, and less far on harder safes", () => {
  const s = createSafe({ challenge: 2, seed: 9 });
  s.dial = s.combo[0];
  assert.equal(safeProximity(s), 1);
  s.dial = (s.combo[0] + 20) % DIAL;
  assert.equal(safeProximity(s), 0);
  const easy = createSafe({ challenge: 1, seed: 9 }), hard = createSafe({ challenge: 5, seed: 9 });
  assert.ok(easy.hearing > hard.hearing && easy.tolerance > hard.tolerance);
});

test("the hack shows a code, ignores keys while showing, then takes it back", () => {
  const s = createHack({ challenge: 2, seed: 4 });
  assert.equal(s.phase, "show");
  assert.deepEqual(hackStep(s, DT, { dir: "up" }), []);
  for (let i = 0; i < 2000 && s.phase === "show"; i++) hackStep(s, DT, {});
  assert.equal(s.phase, "input");
  let last = [];
  for (const d of s.seq) last = hackStep(s, DT, { dir: d });
  assert.ok(last.includes("done"));
  assert.equal(s.done, true);
  const lens = [1, 2, 3, 4, 5].map(c => createHack({ challenge: c, seed: 1 }).seq.length);
  assert.ok(lens[4] > lens[0]);
  assert.ok(createHack({ challenge: 5, seed: 1 }).stepTime < createHack({ challenge: 1, seed: 1 }).stepTime);
});

test("a wrong arrow makes noise and replays the code from the start", () => {
  const s = createHack({ challenge: 1, seed: 8 });
  for (let i = 0; i < 2000 && s.phase === "show"; i++) hackStep(s, DT, {});
  hackStep(s, DT, { dir: s.seq[0] });
  const wrong = ["up", "down", "left", "right"].find(d => d !== s.seq[1]);
  assert.ok(hackStep(s, DT, { dir: wrong }).includes("miss"));
  assert.ok(s.noise > 0);
  assert.equal(s.phase, "show");
  assert.equal(s.index, 0);
});

test("the camera needs focus: snapping early blurs, holding on target focuses", () => {
  const s = createPhoto({ challenge: 2, seed: 6 });
  const ev = photoStep(s, DT, { press: true });
  assert.ok(ev.includes("blur"));
  assert.ok(s.noise > 0);
  let snapped = false;
  for (let i = 0; i < 60 * 20 && !snapped; i++) {
    const t = photoTarget(s);
    const dx = Math.sign(t.x - s.cx), dy = Math.sign(t.y - s.cy);
    const press = s.focus >= 1;
    snapped = photoStep(s, DT, { dx, dy, press }).includes("snap");
  }
  assert.ok(snapped, "a player who tracks the target gets the shot");
  const away = createPhoto({ challenge: 2, seed: 6 });
  away.focus = 0.8; away.cx = photoTarget(away).x + 0.5;
  photoStep(away, 0.2, {});
  assert.ok(away.focus < 0.8, "focus drains off target");
});

// A simple scripted player must finish every mini-game at every challenge level.
function autoplay(kind, challenge, seed) {
  const g = MINIGAMES[kind];
  const s = g.create({ challenge, seed });
  for (let i = 0; i < 60 * 90 && !s.done && !s.failed; i++) {
    let input = {};
    if (kind === "grab") {
      const target = s.combo[s.index];
      input = dialDistance(s.dial, target) <= s.tolerance * 0.5 ? { press: true } : { right: true };
    } else if (kind === "plant") {
      input = s.phase === "input" ? { dir: s.seq[s.index] } : {};
    } else {
      const t = photoTarget(s);
      input = { dx: Math.abs(t.x - s.cx) > 0.01 ? Math.sign(t.x - s.cx) : 0, dy: Math.abs(t.y - s.cy) > 0.01 ? Math.sign(t.y - s.cy) : 0, press: s.focus >= 1 };
    }
    g.step(s, DT, input);
  }
  return s;
}

test("every mini-game can be finished at every challenge level", () => {
  for (const kind of ["grab", "plant", "photo"]) {
    for (let c = 1; c <= 5; c++) {
      for (let seed = 1; seed <= 5; seed++) {
        const s = autoplay(kind, c, seed);
        assert.equal(s.done, true, `${kind} challenge ${c} seed ${seed}`);
        assert.equal(s.noise, 0, `${kind} challenge ${c}: a perfect player makes no noise`);
      }
    }
  }
});
