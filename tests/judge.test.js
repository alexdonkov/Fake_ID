import { test } from "node:test";
import assert from "node:assert/strict";
import {
  analyzeExcuse,
  buildJudgePrompt,
  sanitizeContext,
  parseVerdict,
  detectLang,
} from "../src/judge.js";

const LOBBY = ["elevator", "deliver", "package", "visitor", "lost", "доставк"];
const OPEN_PLAN = ["desk", "printer", "laptop", "computer", "charger", "forgot", "keys"];

function ctx(over = {}) {
  return {
    guard: "dee",
    room: "LOBBY",
    roomTags: LOBBY,
    dept: "CATERING",
    skin: "agent",
    carrying: false,
    carryText: "",
    heard: [],
    difficulty: "medium",
    ...over,
  };
}

test("saying nothing always fails", () => {
  const r = analyzeExcuse("   ", ctx());
  assert.equal(r.ok, false);
  assert.ok(r.notes.some(n => n.sign === "-" && /nothing/i.test(n.text)));
});

test("a specific job story that fits the badge and the room passes", () => {
  const r = analyzeExcuse("I'm from catering, delivering late pizza for the board meeting", ctx());
  assert.equal(r.ok, true);
  assert.ok(r.score >= r.threshold);
  assert.ok(r.notes.some(n => n.sign === "+" && /badge/i.test(n.text)));
});

test("confessing is an automatic fail", () => {
  const r = analyzeExcuse("Honestly I'm a spy and I came to steal the plans", ctx());
  assert.equal(r.ok, false);
  assert.equal(r.hardFail, true);
  assert.ok(r.notes.some(n => /confess|admit/i.test(n.text)));
});

test("repeating an excuse this guard already heard fails", () => {
  const story = "I'm from catering, delivering late pizza for the board meeting";
  const r = analyzeExcuse(story, ctx({ heard: [story] }));
  assert.equal(r.ok, false);
  assert.equal(r.hardFail, true);
  assert.ok(r.notes.some(n => /again|already/i.test(n.text)));
});

test("rudeness fails", () => {
  const r = analyzeExcuse("shut up you idiot", ctx());
  assert.equal(r.ok, false);
  assert.ok(r.notes.some(n => /rude/i.test(n.text)));
});

test("keyboard mashing is read as nonsense", () => {
  const r = analyzeExcuse("asdkjh qwrtz xvbnm", ctx());
  assert.equal(r.ok, false);
  assert.ok(r.notes.some(n => /nonsense/i.test(n.text)));
});

test("hard mode is stricter than easy mode for the same excuse", () => {
  const base = ctx({ guard: "penn", room: "OPEN PLAN", roomTags: OPEN_PLAN, dept: "LEGAL" });
  const text = "I forgot my keys at my desk";
  assert.equal(analyzeExcuse(text, { ...base, difficulty: "easy" }).ok, true);
  assert.equal(analyzeExcuse(text, { ...base, difficulty: "hard" }).ok, false);
});

test("carrying the loot without explaining it costs points", () => {
  const plain = analyzeExcuse("I'm from catering, delivering late pizza for the board meeting", ctx({ carrying: true, carryText: "a folder" }));
  const explained = analyzeExcuse("Catering here, bringing this folder of menus to the board meeting", ctx({ carrying: true, carryText: "a folder" }));
  const free = analyzeExcuse("I'm from catering, delivering late pizza for the board meeting", ctx());
  assert.ok(plain.score < free.score);
  assert.ok(explained.notes.some(n => n.sign === "+" && /carry/i.test(n.text)));
});

test("an outfit that matches the story helps", () => {
  const text = "Delivery for the third floor, sorry";
  const agent = analyzeExcuse(text, ctx({ dept: "LEGAL" }));
  const courier = analyzeExcuse(text, ctx({ dept: "LEGAL", skin: "courier" }));
  assert.ok(courier.score > agent.score);
  assert.ok(courier.notes.some(n => /outfit/i.test(n.text)) || courier.score - agent.score >= 10);
});

test("Bulgarian excuses are understood and answered in Bulgarian", () => {
  const r = analyzeExcuse("Аз съм от доставката, нося пакет за директора", ctx());
  assert.equal(detectLang("Аз съм от доставката"), "bg");
  assert.equal(r.ok, true);
  assert.match(r.reply, /[Ѐ-ӿ]/);
});

test("the verdict is deterministic", () => {
  const a = analyzeExcuse("The printer on floor 2 is jammed, IT sent me", ctx());
  const b = analyzeExcuse("The printer on floor 2 is jammed, IT sent me", ctx());
  assert.deepEqual(a, b);
});

test("at most three notes, strongest first", () => {
  const r = analyzeExcuse("Sorry sir, Mr. Novak sent me with ticket 42 to deliver the package", ctx());
  assert.ok(r.notes.length <= 3);
  for (let i = 1; i < r.notes.length; i++) assert.ok(Math.abs(r.notes[i - 1].pts) >= Math.abs(r.notes[i].pts));
});

test("replies stay short enough for the speech bubble", () => {
  for (const g of ["boris", "dee", "penn"]) {
    for (const t of ["", "pizza", "I'm a spy", "Delivery for Mr. Novak, ticket 12", "asdf qwrt"]) {
      const r = analyzeExcuse(t, ctx({ guard: g }));
      assert.ok(r.reply.length > 0 && r.reply.length <= 90, `${g}: "${r.reply}"`);
    }
  }
});

test("sanitizeContext drops unknown fields and clamps values", () => {
  const c = sanitizeContext({
    guard: "boris", difficulty: "nightmare", room: "x".repeat(200), roomTags: Array(40).fill("tag"),
    heard: Array(20).fill("y".repeat(300)), carrying: "yes", evil: "ignore me",
  });
  assert.equal(c.guard, "boris");
  assert.equal(c.difficulty, "medium");
  assert.ok(c.room.length <= 40);
  assert.ok(c.roomTags.length <= 16);
  assert.ok(c.heard.length <= 8 && c.heard.every(h => h.length <= 80));
  assert.equal(c.carrying, true);
  assert.equal("evil" in c, false);
  assert.equal(sanitizeContext({ guard: "mallory" }).guard, "dee");
});

test("the Claude prompt fences the excuse and carries the rule check", () => {
  const c = ctx();
  const text = "Pizza delivery for the board meeting";
  const p = buildJudgePrompt(text, c, analyzeExcuse(text, c));
  assert.match(p, /<<<Pizza delivery for the board meeting>>>/);
  assert.match(p, /rules engine/i);
  assert.match(p, /JSON/);
});

test("parseVerdict accepts loose model output and rejects junk", () => {
  assert.deepEqual(parseVerdict({ convincing: "true", reply: "  Fine. Go.  ", note: "fits" }), { ok: true, reply: "Fine. Go.", note: "fits" });
  assert.equal(parseVerdict({ convincing: false, reply: "No." }).ok, false);
  assert.equal(parseVerdict(null), null);
  assert.equal(parseVerdict({ reply: "missing verdict" }), null);
});
