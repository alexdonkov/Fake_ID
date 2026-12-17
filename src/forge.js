// The level forge: generate a building, let the bot play it, keep it only if the
// bot clears it by the rules. Used by the release build (scripts/build-levels.mjs)
// and by the game's "random building" option, which forges a fresh level live.

import { DIFFICULTIES } from "./data.js";
import { generateLevel } from "./levelgen.js";
import { solveLevel, routeIsWatched } from "./solver.js";

// How long the bot must at least wait for a gap in the patrols, per level. Rises with the level number.
const MIN_WAITS = { easy: [0, 0, 0, 1, 1, 2], medium: [0, 1, 1, 2, 3, 4], hard: [0, 1, 2, 3, 4, 5] };

export function judgeLevel(lv, mode) {
  const diff = DIFFICULTIES[mode];
  const run = solveLevel(lv, diff);
  if (!run.solved) return { ok: false, why: run.reason, run };
  if (run.seconds > diff.levelSeconds * 0.6) return { ok: false, why: "too slow", run };
  const lvl = Math.min(6, lv.level || 1);
  if (lvl > 1 && !routeIsWatched(lv, diff)) return { ok: false, why: "guards don't matter", run };
  const need = (MIN_WAITS[mode] || MIN_WAITS.medium)[lvl - 1] || 0;
  if (run.waits < need) return { ok: false, why: "too easy", run };
  return { ok: true, run };
}

export function forgeLevel({ mode, level, startSeed = 1, maxTries = 400, onTry } = {}) {
  for (let i = 0; i < maxTries; i++) {
    const seed = startSeed + i;
    const lv = generateLevel({ mode, level, seed });
    const verdict = judgeLevel(lv, mode);
    if (onTry) onTry({ seed, lv, verdict, tries: i + 1 });
    if (verdict.ok) return { lv, seed, run: verdict.run, tries: i + 1 };
  }
  return null;
}
