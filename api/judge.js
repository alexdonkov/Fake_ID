// Vercel function: asks Claude whether the guard believes the spy's excuse.
// GET  /api/judge -> { ai: boolean, model } (the game checks this once)
// POST /api/judge { text, ctx } -> { source: "claude" | "rules", ok, reply, ... }
// Without ANTHROPIC_API_KEY, or on any problem, it answers with the rules engine instead.

import Anthropic from "@anthropic-ai/sdk";
import { analyzeExcuse, buildJudgePrompt, parseVerdict, sanitizeContext, JUDGE_SCHEMA, JUDGE_SYSTEM } from "../src/judge.js";

const MODEL = process.env.CLAUDE_MODEL || "claude-opus-5-5";
// Models that support server-side refusal fallbacks ("fallbacks": "default").
const SUPPORTS_FALLBACKS = ["claude-fable-5-2", "claude-fable-5-1", "claude-opus-5-5", "claude-opus-5", "claude-sonnet-5-5"];
const PER_MINUTE = 20;

const hasCredentials = () => Boolean(process.env.ANTHROPIC_API_KEY || process.env.ANTHROPIC_AUTH_TOKEN || process.env.CLAUDE_JUDGE === "on");

let client = null;
const getClient = () => (client ??= new Anthropic({ timeout: 15000, maxRetries: 1 }));

const recent = new Map();
function rateLimited(ip) {
  const now = Date.now();
  const list = (recent.get(ip) || []).filter(t => now - t < 60000);
  list.push(now);
  recent.set(ip, list);
  if (recent.size > 5000) recent.clear();
  return list.length > PER_MINUTE;
}

export async function GET() {
  const ai = hasCredentials();
  return Response.json({ ai, model: ai ? MODEL : null }, { headers: { "cache-control": "no-store" } });
}

export async function POST(request) {
  let body;
  try { body = await request.json(); } catch { return Response.json({ error: "Send JSON: { text, ctx }" }, { status: 400 }); }
  const text = String(body?.text ?? "").slice(0, 80);
  const ctx = sanitizeContext(body?.ctx);
  const rules = analyzeExcuse(text, ctx);
  const useRules = why => Response.json({
    source: "rules", why, ok: rules.ok, reply: rules.reply, notes: rules.notes, score: rules.score, threshold: rules.threshold,
  }, { headers: { "cache-control": "no-store" } });

  if (!hasCredentials()) return useRules("no API key configured");
  if (rules.hardFail || !text.trim()) return useRules("decided by the rules engine");
  const ip = (request.headers.get("x-forwarded-for") || "local").split(",")[0].trim();
  if (rateLimited(ip)) return useRules("rate limited");

  const params = {
    model: MODEL,
    max_tokens: 4000,
    system: JUDGE_SYSTEM,
    output_config: { effort: "low", format: { type: "json_schema", schema: JUDGE_SCHEMA } },
    messages: [{ role: "user", content: buildJudgePrompt(text, ctx, rules) }],
  };
  try {
    const msg = SUPPORTS_FALLBACKS.includes(MODEL)
      ? await getClient().beta.messages.create({ ...params, betas: ["server-side-fallback-2026-07-01"], fallbacks: "default" })
      : await getClient().messages.create(params);
    if (msg.stop_reason === "refusal") return useRules("Claude declined");
    if (msg.stop_reason === "max_tokens") return useRules("reply cut off");
    const block = msg.content.find(b => b.type === "text");
    if (!block) return useRules("empty reply");
    let parsed = null;
    try { parsed = JSON.parse(block.text); } catch { /* fall through */ }
    const verdict = parseVerdict(parsed);
    if (!verdict) return useRules("unreadable reply");
    return Response.json({
      source: "claude", ok: verdict.ok, reply: verdict.reply.slice(0, 110), note: verdict.note, model: msg.model,
      rules: { ok: rules.ok, score: rules.score, threshold: rules.threshold },
    }, { headers: { "cache-control": "no-store" } });
  } catch (err) {
    const status = err instanceof Anthropic.APIError ? err.status : undefined;
    console.error("judge: Claude call failed", status ?? "", err?.message ?? err);
    return useRules(status === 429 ? "Claude is busy" : "Claude unavailable");
  }
}
