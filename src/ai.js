// Decides whether the guard buys an excuse.
// 1. The rules engine (judge.js) always runs first; confessions, silence and repeats fail on the spot.
// 2. If the site has the Claude judge (/api/judge on Vercel), Claude makes the call,
//    with the rules engine's score as a hint.
// 3. If Claude is unavailable, slow or declines, the rules engine's verdict stands.

import { analyzeExcuse, sanitizeContext } from "./judge.js";

let apiState = null; // null = unknown, then { ai: boolean, model }

export async function checkApi() {
  if (apiState) return apiState;
  try {
    const ctl = new AbortController();
    const timer = setTimeout(() => ctl.abort(), 2500);
    const r = await fetch("/api/judge", { signal: ctl.signal, cache: "no-store" });
    clearTimeout(timer);
    const j = r.ok ? await r.json() : null;
    apiState = { ai: Boolean(j && j.ai), model: (j && j.model) || null };
  } catch {
    apiState = { ai: false, model: null };
  }
  return apiState;
}

export const aiAvailable = () => Boolean(apiState && apiState.ai);

export async function judgeExcuse(text, rawCtx) {
  const ctx = sanitizeContext(rawCtx);
  const rules = analyzeExcuse(text, ctx);
  const base = { ...rules, source: "rules" };
  if (rules.hardFail || !String(text).trim()) return base;
  const api = await checkApi();
  if (!api.ai) return base;
  try {
    const ctl = new AbortController();
    const timer = setTimeout(() => ctl.abort(), 12000);
    const r = await fetch("/api/judge", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ text: String(text).slice(0, 80), ctx }),
      signal: ctl.signal,
    });
    clearTimeout(timer);
    if (!r.ok) return base;
    const j = await r.json();
    if (j.source !== "claude" || typeof j.ok !== "boolean" || !j.reply) return base;
    return { ...rules, ok: j.ok, reply: String(j.reply).slice(0, 110), aiNote: j.note || "", source: "claude", model: j.model || api.model };
  } catch {
    return base;
  }
}
