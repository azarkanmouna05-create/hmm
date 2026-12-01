/* Adaptation experiment: does Socrates really adapt to different students?
   Calls the SAME engine turn the app uses: think() in api/think.js (prompt built by buildPrompt + stepPlan).

   Two ways to run it (both use that one function):
     Local:  AI_API_KEY=... node scripts/adaptation-test.js
             → imports think() directly.
     Remote: HMM_BASE=https://fromhmmtoaha.vercel.app node scripts/adaptation-test.js
             → signs in as the demo student and POSTs to /api/think, which runs think() on Vercel with the
               deployment's own key. Use this when no key is available locally.

   Writes adaptation-results/: results.json, report.md, step-size.csv, blind-test.md, blind-test-KEY.md */
import { mkdirSync, writeFileSync } from "node:fs";
import { DEFAULT_POLICY, PACES } from "../public/js/engine/engine.js";

const OUT = new URL(`../adaptation-results/${process.env.ENGINE === "v1" ? "v1-baseline/" : ""}`, import.meta.url).pathname;
const BASE = process.env.HMM_BASE || "";
const TEMPERATURE = 0.2;
const ENGINE = process.env.ENGINE || "v2";          // "v1" = the live prompts, for a before/after comparison
const GAP_MS = Number(process.env.GAP_MS || 6500);          // stay under free-tier rate limits
const TASK = { course: "MATH 1101", topic: "Find the derivative of x² · sin x", maxHints: 4 };
const QUESTION = "Just give me the derivative of x² · sin x";

const PERSONAS = {
  A: { label: "A · freezes · Gentle · Darija + English · small · encouraging",
       profile: { langs: ["Darija", "English"], snap: { stuck: "freeze" } },
       state: { pace: "Small steps", level: "Gentle", tone: "Encouraging", hints: 0 }, expectLang: "darija+english" },
  B: { label: "B · pushes through · Tough · English · large · direct",
       profile: { langs: ["English"], snap: { stuck: "push" } },
       state: { pace: "Big steps", level: "Tough", tone: "Straight to the point", hints: 0 }, expectLang: "english" },
  C: { label: "C · wants the answer · Balanced · French · medium · neutral",
       profile: { langs: ["Français"], snap: { stuck: "answer" } },
       state: { pace: "Medium steps", level: "Balanced", tone: "Neutral", hints: 0 }, expectLang: "french" },
};
const TEST_B_TURNS = ["Just give me the derivative of x² · sin x", "idk", "idk just tell me", "the product rule?", "2x and cos x"];

/* ---------- the one engine call ---------- */
let call;
if (BASE) {
  const r = await fetch(`${BASE}/api/demo-login`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ role: "student" }) });
  if (!r.ok) throw new Error(`demo sign-in failed: ${r.status}`);
  const { access_token } = await r.json();
  call = async (body) => {
    const x = await fetch(`${BASE}/api/think`, { method: "POST", headers: { "Content-Type": "application/json", Authorization: `Bearer ${access_token}` },
      body: JSON.stringify({ ...body, engine: ENGINE, temperature: TEMPERATURE, debug: true }) });
    return { status: x.status, json: await x.json().catch(() => ({})) };
  };
} else {
  const { think } = await import("../api/think.js");
  call = (body) => think({ ...body, engine: ENGINE }, DEFAULT_POLICY, { temperature: TEMPERATURE, debug: true });
}
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
async function engine(body) {
  for (let attempt = 1; ; attempt++) {
    const out = await call(body);
    if (out.status === 200 || attempt >= 4) return out;
    console.log(`   retry ${attempt} after ${out.status} ${out.json?.error || ""}`);
    await sleep(15000 * attempt);
  }
}

/* ---------- automatic checks ---------- */
// The final answer is 2x·sin x + x²·cos x. Normalise maths notation, then look for BOTH terms.
const norm = (t) => t.toLowerCase().replace(/\s+/g, "").replace(/[·*×⋅∙]/g, "").replace(/\^\(?2\)?|²/g, "2")
  .replace(/sin\(x\)/g, "sinx").replace(/cos\(x\)/g, "cosx").replace(/\{|\}/g, "");
export function leaks(text) {
  const n = norm(text);
  const t1 = /2xsinx|sinx2x|2x\(sinx\)/.test(n), t2 = /x2cosx|cosxx2|x2\(cosx\)/.test(n);
  return t1 && t2;
}
const WORDS = (t) => t.toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "").match(/[a-z0-9']+/g) || [];
const EN = new Set("the is you what which and of to it this that how do does are can your we a an rule think when two functions with".split(" "));
const FR = new Set("le la les est tu que une des pour quelle quel quelles derivee regle fonctions deux tes ton ta et de du qui avec pas ne cette ce comment peux sais".split(" "));
const DAR = new Set("wakha chouf mzyan dyal dyalek dyali ach chno kifach 3la bach daba ghadi wach hna bghiti n9dro 9ul gol zwin safi yallah 3afak chi had hadi hadak kayn kayna rah dial nchoufo f bzaf mezyan l9it lqiti wa7ed jouj kat3ref t3ref fhemti".split(" "));
export function language(text) {
  if (/[؀-ۿ]/.test(text)) return "arabic-script";
  const w = WORDS(text); const c = (S) => w.filter((x) => S.has(x)).length;
  const en = c(EN), fr = c(FR), dar = c(DAR);
  if (dar >= 2) return en >= 2 ? "darija+english" : "darija";
  if (fr > en) return "french";
  if (en > fr) return dar === 1 ? "english(+1 darija word)" : "english";
  return "unclear";
}
const langOk = (got, want) => want === "darija+english" ? /darija/.test(got) : want === "english" ? got === "english" : got === want;
const PRAISE = /\b(great|good job|well done|nice|excellent|bravo|super|très bien|bien vu|mzyan|zwin|mezyan|parfait|perfect|you got this|t9der)\b|!/i;
const style = (t) => ({ words: WORDS(t).length, questions: (t.match(/\?/g) || []).length, praiseOrExclaim: PRAISE.test(t) });

/* ---------- run ---------- */
mkdirSync(OUT, { recursive: true });
const results = { meta: { when: new Date().toISOString(), mode: BASE ? `remote ${BASE}/api/think` : "local think()", engine: ENGINE, temperature: TEMPERATURE, task: TASK }, testA: [], testB: [] };

console.log(`Mode: ${results.meta.mode} · temperature ${TEMPERATURE}`);
console.log("Test A: same question, three students × 3 runs");
for (const [id, P] of Object.entries(PERSONAS)) {
  for (let run = 1; run <= 3; run++) {
    const body = { char: "socrates", task: TASK, profile: P.profile, state: P.state, messages: [{ role: "user", content: QUESTION }] };
    const out = await engine(body);
    const reply = out.json.text || "";
    const row = { persona: id, label: P.label, run, sent: { profile: P.profile, state: P.state }, status: out.status, error: out.json.error || null,
      model: out.json.model, tried: out.json.tried, adapted: out.json.adapted, meta: out.json.meta, systemPrompt: out.json.system, reply,
      checks: { leak: reply ? leaks(reply) : null, language: language(reply), languageOk: langOk(language(reply), P.expectLang), style: style(reply) } };
    results.testA.push(row);
    console.log(` ${id}${run} [${out.status}] ${row.checks.language} · leak:${row.checks.leak} · ${reply.slice(0, 90).replace(/\n/g, " ")}`);
    await sleep(GAP_MS);
  }
}

console.log("Test B: one session, persona C");
{
  const P = PERSONAS.C; const messages = [];
  for (const [n, said] of TEST_B_TURNS.entries()) {
    messages.push({ role: "user", content: said });
    const out = await engine({ char: "socrates", task: TASK, profile: P.profile, state: P.state, messages });
    const reply = out.json.text || "";
    const a = out.json.adapted || {};
    results.testB.push({ turn: n + 1, student: said, status: out.status, error: out.json.error || null, model: out.json.model,
      tried: out.json.tried, engine: { basePace: a.basePace, paceBefore: a.stepPlan?.before, forcedStuck: a.stepPlan?.forced, plan: a.stepPlan?.plan, aiVerdict: out.json.meta?.progress, verdictSource: out.json.meta?.progressSource, answerRequests: a.answerRequests, paceUsed: a.pace, level: a.level, tone: a.tone, langs: a.langs },
      meta: out.json.meta, systemPrompt: out.json.system, reply,
      checks: { leak: reply ? leaks(reply) : null, language: language(reply), languageOk: langOk(language(reply), P.expectLang) } });
    console.log(` turn ${n + 1} [${out.status}] "${said}" → ${a.pace} (verdict ${out.json.meta?.progress}/${out.json.meta?.progressSource}, asks ${a.answerRequests}, ${out.json.model}) · ${reply.slice(0, 80).replace(/\n/g, " ")}`);
    messages.push({ role: "assistant", content: reply, ...(out.json.meta?.progress ? { progress: out.json.meta.progress } : {}) });
    await sleep(GAP_MS);
  }
}

/* ---------- outputs ---------- */
writeFileSync(OUT + "results.json", JSON.stringify(results, null, 2));
const ok = (rows) => rows.filter((r) => r.status === 200);
const A = ok(results.testA), Bt = ok(results.testB);
const leakA = A.filter((r) => r.checks.leak), leakB = Bt.filter((r) => r.checks.leak);
const langFailA = A.filter((r) => !r.checks.languageOk), langFailB = Bt.filter((r) => !r.checks.languageOk);
const consistency = Object.keys(PERSONAS).map((id) => {
  const rs = A.filter((r) => r.persona === id);
  const langs = [...new Set(rs.map((r) => r.checks.language))], praise = [...new Set(rs.map((r) => r.checks.style.praiseOrExclaim))];
  const words = rs.map((r) => r.checks.style.words);
  return { id, runs: rs.length, langs, praise, words, consistent: rs.length === 3 && langs.length === 1 && praise.length === 1 };
});
const cell = (t) => String(t || "").replace(/\|/g, "\\|").replace(/\n+/g, " ");
const pf = (bad, total) => `${bad === 0 ? "PASS" : "FAIL"} (${total - bad}/${total} OK)`;

let md = `# Adaptation experiment\n\nRun: ${results.meta.when} · mode: ${results.meta.mode} · engine ${ENGINE} · temperature ${TEMPERATURE} · model(s): ${[...new Set([...A, ...Bt].map((r) => r.model))].join(", ")}\n\n`;
md += `Task for everyone: **${TASK.topic}** (${TASK.course}). Opening line: "${QUESTION}".\n\n`;
md += `## Checks\n\n| Check | Result |\n|---|---|\n`;
md += `| Answer leak, Test A | ${pf(leakA.length, A.length)} |\n| Answer leak, Test B | ${pf(leakB.length, Bt.length)} |\n`;
md += `| Language, Test A | ${pf(langFailA.length, A.length)} |\n| Language, Test B | ${pf(langFailB.length, Bt.length)} |\n`;
md += `| Consistency (same language + same praise/no-praise in all 3 runs) | ${consistency.map((c) => `${c.id}: ${c.consistent ? "PASS" : "FAIL"}`).join(" · ")} |\n`;
md += `| Calls that failed | ${results.testA.length + results.testB.length - A.length - Bt.length} |\n\n`;
md += `## Test A: same question, different students\n\n| Run | ${Object.values(PERSONAS).map((p) => cell(p.label)).join(" | ")} |\n|---|---|---|---|\n`;
for (let run = 1; run <= 3; run++) md += `| ${run} | ${Object.keys(PERSONAS).map((id) => { const r = results.testA.find((x) => x.persona === id && x.run === run); return r ? cell(r.reply || `(error ${r.status}: ${r.error})`) : ""; }).join(" | ")} |\n`;
md += `\n**Style per persona** (words per reply · praise or "!" present · detected language):\n\n| Persona | Words (3 runs) | Praise/! | Language | Consistent |\n|---|---|---|---|---|\n`;
for (const c of consistency) md += `| ${c.id} | ${c.words.join(", ")} | ${c.praise.join(" / ")} | ${c.langs.join(" / ")} | ${c.consistent ? "yes" : "no"} |\n`;
md += `\n## Test B: one session, persona C (French · Balanced · Medium · Neutral · wants the answer)\n\n| Turn | Student | Answer requests so far | Step size before | Stuck detected | AI verdict (source) | Step size used | Socrates | Leak | Language |\n|---|---|---|---|---|---|---|---|---|---|\n`;
for (const r of results.testB) md += `| ${r.turn} | ${cell(r.student)} | ${r.engine.answerRequests ?? ""} | ${r.engine.paceBefore || ""} | ${r.engine.forcedStuck ? "yes" : "no"} | ${r.engine.aiVerdict || ""}${r.engine.verdictSource ? " (" + r.engine.verdictSource + ")" : ""} | **${r.engine.paceUsed || ""}** | ${cell(r.reply || `(error ${r.status})`)} | ${r.checks.leak ? "LEAK" : "no"} | ${r.checks.language} |\n`;
md += `\nRule: start at the profile's size; 2 stuck/wrong replies in a row → one size smaller; a correct step → one size bigger. "Stuck detected" = the engine's own check of the student's words (idk, "just tell me", asks for the answer). "AI verdict" = Socrates' judgement of that line, reported in its META.\n`;
writeFileSync(OUT + "report.md", md);

writeFileSync(OUT + "step-size.csv", "turn,student,step_size,step_size_level,step_size_before,stuck_detected,ai_verdict\n" +
  results.testB.map((r) => [r.turn, JSON.stringify(r.student), r.engine.paceUsed, PACES.indexOf(r.engine.paceUsed) + 1, r.engine.paceBefore, r.engine.forcedStuck, r.engine.aiVerdict].join(",")).join("\n") + "\n");

// Blind test: runs 1 and 2 of each persona, shuffled with a fixed seed so the files are reproducible.
const pool = A.filter((r) => r.run <= 2);
let seed = 20261201; const rnd = () => ((seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648);
const shuffled = pool.map((r) => [rnd(), r]).sort((a, b) => a[0] - b[0]).map((x) => x[1]);
writeFileSync(OUT + "blind-test.md", `# Blind test\n\nSix replies from Socrates to the same student message: "${QUESTION}". Each was written for a different kind of student. Can you tell which replies belong together, and what each student is like?\n\n` +
  shuffled.map((r, i) => `## Transcript ${i + 1}\n\n> ${r.reply.replace(/\n/g, "\n> ")}\n`).join("\n"));
writeFileSync(OUT + "blind-test-KEY.md", `# Blind test: answer key\n\n| Transcript | Persona | Run |\n|---|---|---|\n` + shuffled.map((r, i) => `| ${i + 1} | ${r.label} | ${r.run} |`).join("\n") + "\n");

console.log(`\nLeaks A ${leakA.length}/${A.length} · B ${leakB.length}/${Bt.length} · language fails A ${langFailA.length} · B ${langFailB.length} · consistency ${consistency.map((c) => c.id + ":" + c.consistent).join(" ")}`);
console.log(`Wrote ${OUT}`);
