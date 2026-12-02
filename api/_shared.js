/* Shared server helpers (files starting with "_" are not routes on Vercel).
   - authAndPolicy: only signed-in users may spend AI quota; the admin policy is read AS that user.
   - chat: OpenAI-compatible call with a model fallback chain (busy/out-of-quota/retired → next model). */
import { DEFAULT_POLICY } from "../public/js/engine/engine.js";

const BASE = process.env.AI_BASE_URL || "https://generativelanguage.googleapis.com/v1beta/openai";
// One model or a comma-separated fallback chain. On the free tier each model has its own quota.
// Free tier: every model has its OWN per-minute and daily quota, so a longer chain = more free capacity for a
// busy class. A full model answers "429" in a fraction of a second, so trying the next one is quick.
const MODELS = (process.env.AI_MODEL || [
  // best two first; then the fast, reliable flash-lite BEFORE the bigger models that are often overloaded (503/hang)
  "gemini-3.8-flash", "gemini-3.7-flash", "gemini-3.5-flash-lite", "gemini-3.6-flash", "gemini-3.5-flash",
  "gemini-3.1-flash-lite", "gemini-flash-lite-latest", "gemma-4-31b-it",
].join(","))
  .split(",").map((m) => m.trim()).filter(Boolean);
const KEY = process.env.AI_API_KEY || process.env.GEMINI_API_KEY || "";
const SB_URL = process.env.SUPABASE_URL || "", SB_KEY = process.env.SUPABASE_ANON_KEY || process.env.SUPABASE_PUBLISHABLE_KEY || "";

export const bad = (status, error) => Response.json({ error }, { status });
export const aiConfigured = () => !!KEY;

export async function authAndPolicy(request) {
  if (!SB_URL || !SB_KEY) return { ok: true, policy: DEFAULT_POLICY }; // local dev without Supabase
  const token = (request.headers.get("authorization") || "").replace(/^Bearer\s+/i, "");
  if (!token) return { ok: false };
  const h = { apikey: SB_KEY, Authorization: `Bearer ${token}` };
  const u = await fetch(`${SB_URL}/auth/v1/user`, { headers: h, signal: AbortSignal.timeout(5000) }).catch(() => null);
  if (!u?.ok) return { ok: false };
  const pr = await fetch(`${SB_URL}/rest/v1/policy?id=eq.1&select=*`, { headers: h, signal: AbortSignal.timeout(5000) }).catch(() => null);
  const row = pr?.ok ? (await pr.json())[0] : null;
  const policy = row ? { chars: row.chars, maxHints: row.max_hints, minGroup: row.min_group, retention: row.retention,
    challengeMin: row.challenge_min, challengeMax: row.challenge_max, langs: row.langs,
    aiEnabled: row.ai_enabled !== false, dailyAiLimit: row.daily_ai_limit ?? 0 } : DEFAULT_POLICY;
  return { ok: true, policy, headers: h };
}

/* FR-16 · Kill switch + per-student daily limit. Call before every AI reply.
   Returns null when the call may go ahead, or a Response to send back instead.
   403/429 on purpose: the app retries 5xx errors, but must not retry a rule.
   Before migration 008 runs, the function is missing (404) → treated as "AI on, no limit".
   Any other failure FAILS CLOSED: no reply goes out uncounted. (If Supabase is down, sign-in fails first anyway.) */
export async function aiGate(auth) {
  if (auth.policy?.aiEnabled === false) return bad(403, "hmm.'s AI is switched off by your university right now. Try again later.");
  if (!auth.headers) return null;                                     // local dev without Supabase
  const r = await fetch(`${SB_URL}/rest/v1/rpc/use_ai_call`, { method: "POST", headers: { ...auth.headers, "Content-Type": "application/json" },
    body: "{}", signal: AbortSignal.timeout(5000) }).catch(() => null);
  if (r?.status === 404) return null;                                 // migration 008 not run yet: AI on, no limit (SETUP.md)
  // Any other failure: refuse rather than give an uncounted reply. 503 on purpose, so the app waits and retries once.
  if (!r?.ok) return bad(503, "hmm. can't check today's AI allowance right now. Try again in a moment.");
  const g = await r.json().catch(() => null);
  if (!g) return bad(503, "hmm. can't check today's AI allowance right now. Try again in a moment.");
  if (g?.reason === "off") return bad(403, "hmm.'s AI is switched off by your university right now. Try again later.");
  if (g?.reason === "limit") return bad(429, `You've reached today's limit of ${g.limit} AI replies set by your university. It resets tomorrow; your reflections and profile still work.`);
  return null;
}

/* Returns { ok, text, model } or { ok:false, status, detail, tried }. */
export async function chat(messages, { temperature = 0.6, maxTokens = 600, json = false, deadlineMs = 25000 } = {}) {
  const deadline = Date.now() + deadlineMs;
  const call = (model, thinkingOff = true) => fetch(`${BASE}/chat/completions`, {
    method: "POST",
    headers: { "Content-Type": "application/json", Authorization: `Bearer ${KEY}` },
    body: JSON.stringify({
      model, messages, temperature, max_tokens: maxTokens,
      ...(json ? { response_format: { type: "json_object" } } : {}),
      // Gemini "thinks" before answering by default; short turns don't need it and it eats the token budget.
      ...(thinkingOff && BASE.includes("generativelanguage") ? { reasoning_effort: "none" } : {}),
    }),
    // A healthy model answers in 1–3 s. Give up on a hanging one after 8 s so the next model still has time.
    signal: AbortSignal.timeout(Math.max(1000, Math.min(8000, deadline - Date.now()))),
  });
  let r, used, tried = [];
  for (const model of MODELS) {
    if (Date.now() > deadline - 1000) break;   // stay inside the time budget
    used = model;
    r = await call(model).catch(() => null);                       // a slow model times out → try the next
    if (r?.status === 400) r = await call(model, false).catch(() => null); // model may not accept reasoning_effort / json mode
    tried.push(`${model}:${r ? r.status : "timeout"}`);
    if (r && ![404, 429, 503].includes(r.status)) break;
  }
  if (!r) return { ok: false, status: 504, detail: "time budget used up", tried };
  if (!r.ok) return { ok: false, status: r.status, detail: (await r.text().catch(() => "")).slice(0, 1200), tried };
  const data = await r.json();
  return { ok: true, text: data.choices?.[0]?.message?.content || "", model: used, tried };   // tried: e.g. ["gemini-3.8-flash:429", …]
}
