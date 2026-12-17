import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { ART, UI, LOOT } from "../src/palette.js";
import { SKINS, GUARD_PERSONAS } from "../src/data.js";
import { oklch, contrast, hueFamilies } from "./color.js";

// Look: realistic night-time buildings, but still colorful.
// OKLCH chroma above NEON reads as candy or neon; real materials stay under SURFACE.
const NEON = 0.16;
const SURFACE = 0.08;
const THEMES = ["office", "lab", "museum"];
const SURFACES = ["floor", "check", "wall", "wallHi", "wallLine", "wallTop"];
const ART_KEYS = [
  "floor", "check", "alt", "altDot", "wall", "wallHi", "wallLine", "wallTop", "trim",
  "wood", "woodTop", "outline", "metal", "metalDark", "glass", "screen", "accent", "accent2",
  "plant", "plantDark", "pot", "flower", "exit", "exitDark", "art", "machine", "rack",
];
const UI_ACCENTS = ["red", "rust", "amber", "green", "teal", "blue", "orange", "plum", "slate"];
const isHex = v => typeof v === "string" && /^#[0-9a-f]{6}$/i.test(v);
const fmt = (hex) => { const c = oklch(hex); return `${hex} (C ${c.C.toFixed(3)}, L ${c.L.toFixed(2)})`; };

test("every building has a full palette of plain hex colors", () => {
  for (const t of THEMES) {
    assert.ok(ART[t], `missing theme ${t}`);
    for (const k of ART_KEYS) assert.ok(isHex(ART[t][k]), `${t}.${k} = ${ART[t][k]}`);
  }
});

test("floors and walls look like real materials, not candy", () => {
  for (const t of THEMES) for (const k of SURFACES) {
    assert.ok(oklch(ART[t][k]).C <= SURFACE, `${t}.${k} is too saturated: ${fmt(ART[t][k])}`);
  }
});

test("floors are lit, neither gloomy nor washed-out pastel", () => {
  for (const t of THEMES) for (const k of ["floor", "check"]) {
    const { L } = oklch(ART[t][k]);
    assert.ok(L >= 0.6 && L <= 0.86, `${t}.${k} lightness out of range: ${fmt(ART[t][k])}`);
  }
});

test("no candy or neon colors anywhere in the game", () => {
  const found = [];
  const add = (where, v) => { if (isHex(v)) found.push([where, v]); };
  for (const t of THEMES) for (const [k, v] of Object.entries(ART[t])) add(`ART.${t}.${k}`, v);
  for (const [k, v] of Object.entries(UI)) (Array.isArray(v) ? v : [v]).forEach((x, i) => add(`UI.${k}${Array.isArray(v) ? `[${i}]` : ""}`, x));
  for (const [k, v] of Object.entries(LOOT)) add(`LOOT.${k}`, v);
  for (const s of SKINS) for (const [k, v] of Object.entries(s.colors)) add(`skin ${s.id}.${k}`, v);
  for (const g of Object.values(GUARD_PERSONAS)) for (const [k, v] of Object.entries(g.colors)) add(`guard ${g.id}.${k}`, v);
  for (const f of ["src/palette.js", "src/sprites.js", "src/main.js", "styles.css", "index.html"]) {
    const src = readFileSync(new URL(`../${f}`, import.meta.url), "utf8");
    for (const m of src.matchAll(/#[0-9a-fA-F]{6}\b/g)) add(f, m[0]);
  }
  const loud = found.filter(([, v]) => oklch(v).C > NEON).map(([w, v]) => `${w}: ${fmt(v)}`);
  assert.deepEqual(loud, [], `too loud:\n${loud.join("\n")}`);
});

test("no neon hsl() colors either", () => {
  const loud = [];
  for (const f of ["src/sprites.js", "src/main.js", "styles.css"]) {
    const src = readFileSync(new URL(`../${f}`, import.meta.url), "utf8");
    for (const m of src.matchAll(/hsla?\(([^,]+),\s*(\d+)%/g)) if (+m[2] > 50) loud.push(`${f}: ${m[0]}`);
  }
  assert.deepEqual(loud, [], `saturation over 50%:\n${loud.join("\n")}`);
});

test("each building still has a colorful accent set", () => {
  for (const t of THEMES) {
    const all = Object.values(ART[t]);
    const fams = hueFamilies(all, 0.05);
    assert.ok(fams.size >= 4, `${t} only uses ${fams.size} hue families`);
    const rich = all.filter(v => oklch(v).C >= 0.09);
    assert.ok(rich.length >= 3, `${t} has only ${rich.length} rich accent colors`);
  }
});

test("the interface uses several accent hues, not just grays", () => {
  for (const k of UI_ACCENTS) assert.ok(isHex(UI[k]), `UI.${k}`);
  const fams = hueFamilies(UI_ACCENTS.map(k => UI[k]), 0.08);
  assert.ok(fams.size >= 5, `UI accents span only ${fams.size} hue families`);
});

test("the logo is not a rainbow", () => {
  assert.equal(UI.logo.length, 7, "one color per character of FAKE ID");
  const fams = hueFamilies(UI.logo.filter(Boolean), 0.05);
  assert.ok(fams.size <= 2, `logo uses ${fams.size} hue families`);
});

test("everything stays readable", () => {
  for (const t of THEMES) {
    const A = ART[t];
    assert.ok(contrast(A.outline, A.floor) >= 4.5, `${t}: outlines vs floor ${contrast(A.outline, A.floor).toFixed(2)}`);
    assert.ok(contrast(A.floor, A.wallTop) >= 3, `${t}: walls vs floor ${contrast(A.floor, A.wallTop).toFixed(2)}`);
    assert.ok(contrast(A.floor, A.alt) >= 1.4, `${t}: carpet vs floor ${contrast(A.floor, A.alt).toFixed(2)}`);
  }
  const pairs = [
    ["ink", "paper", 7], ["text", "panel", 7], ["muted", "paper", 4.5], ["heading", "paper", 4.5],
    ["okText", "paper", 4.5], ["badText", "paper", 4.5],
  ];
  for (const [a, b, min] of pairs) {
    assert.ok(isHex(UI[a]) && isHex(UI[b]), `UI.${a} / UI.${b}`);
    assert.ok(contrast(UI[a], UI[b]) >= min, `UI.${a} on UI.${b}: ${contrast(UI[a], UI[b]).toFixed(2)} < ${min}`);
  }
});
