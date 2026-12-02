/* POST /api/think — the adaptive engine's one door to the AI.
   - The AI key lives only here (Vercel environment variable), never in the browser.
   - The system prompt is built HERE from the profile + policy, so a student can't edit the rules
     (e.g. "never reveal the answer", the hint limit, which characters a course allows).
   - Model-agnostic: any OpenAI-compatible chat endpoint works. Default = Google Gemini.
     Swap provider by changing AI_BASE_URL / AI_MODEL / AI_API_KEY in Vercel; no code change. */
import { CH, PACES, TONES, ENGINE_TONES, LEVELS, allowedChars, clampLevel, buildPrompt, buildPromptV1, parseReply, fallbackMeta, stepPlan, stepUsed, answerRequests, judgeProgress, dropEcho } from "../public/js/engine/engine.js";

import { authAndPolicy, aiGate, chat, bad, aiConfigured } from "./_shared.js";

const MAX_TURNS = 40, MAX_CHARS = 2000;
const pick = (v, list, dflt) => (list.includes(v) ? v : dflt);
// Which engine the app uses. "v1" = the November prompts (live default). "v2" = explicit profile rules +
// in-session step sizing. Switch everyone over by setting HMM_ENGINE=v2 in Vercel (no code change);
// a single request can ask for one with body.engine (used by scripts/adaptation-test.js).
const DEFAULT_ENGINE = process.env.HMM_ENGINE === "v2" ? "v2" : "v1";

export async function POST(request) {
  let body;
  try { body = await request.json(); } catch { return bad(400, "Bad JSON"); }
  const auth = await authAndPolicy(request);
  if (!auth.ok) return bad(401, "Please sign in again.");
  const stop = await aiGate(auth);   // FR-16: kill switch + daily limit
  if (stop) return stop;
  // Optional, for scripts/adaptation-test.js: a fixed temperature (0–1) and the exact prompt used. The app sends neither.
  const t = Number(body?.temperature);
  const out = await think(body, auth.policy, { temperature: Number.isFinite(t) ? Math.min(1, Math.max(0, t)) : undefined, debug: body?.debug === true });
  return Response.json(out.json, { status: out.status });
}

/* The whole engine turn, without HTTP: validate → build the adapted prompt → ask the AI → read the reply.
   The app (POST above) and scripts/adaptation-test.js both call this. `debug` returns the exact prompt. */
export async function think(body, policy, { temperature, debug = false } = {}) {
  const bad = (status, error) => ({ status, json: { error } });
  const { char, task = {}, profile = {}, state = {}, messages = [] } = body || {};
  const engine = body?.engine === "v2" || body?.engine === "v1" ? body.engine : DEFAULT_ENGINE;

  // ---- enforce rules server-side ----
  if (!CH[char]) return bad(400, "Unknown character");
  if (task.course && !allowedChars(policy, task.course).includes(char))
    return bad(403, `${CH[char].name} is turned off for ${task.course} by your university.`);
  const maxHints = Math.min(Number(task.maxHints ?? policy.maxHints) || policy.maxHints, policy.maxHints);
  const hints = Number(state.hints) || 0;
  if (hints > maxHints) return bad(403, "No hints left for this task.");
  if (!Array.isArray(messages) || !messages.length || messages.length > MAX_TURNS) return bad(400, "Bad conversation");

  const s = {
    char,
    task: { course: String(task.course || "").slice(0, 20), topic: String(task.topic || "").slice(0, 300), instructions: String(task.instructions || "").slice(0, 600) },
    profile: {
      langs: (Array.isArray(profile.langs) ? profile.langs : ["English"]).filter((l) => policy.langs.includes(l)).slice(0, 4),
      snap: { stuck: profile.snap?.stuck },
      noticed: profile.noticed?.confirmed ? { text: String(profile.noticed.text).slice(0, 160), confirmed: true } : null,
    },
    pace: pick(state.pace, PACES, "Medium steps"),
    level: clampLevel(pick(state.level, LEVELS, "Balanced"), policy),
    tone: pick(state.tone, engine === "v2" ? ENGINE_TONES : TONES, "Encouraging"),
    maxHints,
  };
  if (!s.profile.langs.length) s.profile.langs = ["English"];
  // Within-session adaptation (Socrates): step size moves with how the student is doing in this session.
  const turns = messages.map((m) => ({ role: m.role === "assistant" ? "assistant" : "user", content: String(m.content || ""), progress: m.progress }));
  if (engine === "v2" && char === "socrates") { s.stepPlan = stepPlan(s.pace, turns); s.answerRequests = answerRequests(turns); }
  const system = engine === "v2" ? buildPrompt(s, policy) : buildPromptV1(s, policy);

  const convo = [
    { role: "system", content: system },
    ...messages.map((m) => ({ role: m.role === "assistant" ? "assistant" : "user", content: String(m.content || "").slice(0, MAX_CHARS) })),
  ];

  if (!aiConfigured()) return bad(503, "AI is not configured (missing AI_API_KEY).");

  try {
    const r = await chat(convo, temperature != null ? { temperature } : {});
    if (!r.ok) return { status: 502, json: { error: `AI provider error ${r.status}`, detail: r.detail, tried: r.tried } };
    const used = r.model, raw = r.text;
    let { text, meta, found, tag } = parseReply(raw);
    if (!text) return bad(502, "Empty reply");
    if (!found || !meta.note) {
      const lastUser = [...messages].reverse().find((m) => m.role !== "assistant")?.content || "";
      const fb = fallbackMeta(String(lastUser), s);
      meta = found ? { ...meta, note: fb.note, fallback: true } : fb;
    }
    if (engine === "v2") {
      const cleaned = dropEcho(text);
      if (cleaned !== text) { text = cleaned; meta = { ...meta, echoDropped: true }; }
      const lastUser = [...messages].reverse().find((m) => m.role !== "assistant")?.content || "";
      const v = judgeProgress(tag, meta.progress, String(lastUser), text);
      meta = { ...meta, progress: v.progress, progressSource: v.source };
    }
    const pace = s.stepPlan ? stepUsed(s.stepPlan, meta.progress) : s.pace;
    const adapted = { engine, answerRequests: s.answerRequests ?? null, pace, basePace: s.pace, level: s.level, tone: s.tone, langs: s.profile.langs, stuck: s.profile.snap.stuck, maxHints,
      ...(s.stepPlan ? { stepPlan: { before: s.stepPlan.before, forced: s.stepPlan.forced, plan: s.stepPlan.plan } } : {}) };
    return { status: 200, json: { text, meta, model: used, tried: r.tried, adapted, ...(debug ? { system, raw } : {}) } };
  } catch (e) {
    return bad(504, "AI timed out");
  }
}
