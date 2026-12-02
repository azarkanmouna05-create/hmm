/* hmm. adaptive engine — shared by the browser and the serverless function.
   Ported from the earlier prototype (reference/hmm-prototype.html): character prompts, learner-profile
   adaptation, the <<META {...}>> line protocol, the snapshot→profile rule and the post-session update rule.
   Nothing in here talks to a network; it only builds and reads text. */

export const CH = {
  socrates: { name: "Socrates", initial: "?", color: "#1F7A4D", line: "Asks until you see it. Never tells.", skill: "solve" },
  talmid: { name: "Talmid", initial: "T", color: "#E9B530", line: "A confused classmate. You explain, he learns.", skill: "explain" },
  rival: { name: "The Rival", initial: "vs", color: "#E8663D", line: "Disagrees with you on purpose.", skill: "argue" },
};
export const KIND = { problem: "socrates", concept: "talmid", claim: "rival" };
export const COURSES = {
  "MATH 1101": { name: "Calculus I", roster: 34 },
  "ECON 2301": { name: "Microeconomics", roster: 28 },
  "SAD 3301": { name: "Systems Analysis & Design", roster: 30 },
};
export const DEFAULT_POLICY = {
  chars: {
    "MATH 1101": { socrates: true, talmid: true, rival: false },
    "ECON 2301": { socrates: true, talmid: true, rival: true },
    "SAD 3301": { socrates: true, talmid: true, rival: true },
  },
  maxHints: 4, minGroup: 5, retention: "1 semester",
  challengeMin: "Gentle", challengeMax: "Tough",
  langs: ["English", "Français", "Darija", "العربية"],
  aiEnabled: true, dailyAiLimit: 150,   // FR-16 (migration 008)
};
export const PACES = ["Small steps", "Medium steps", "Big steps"];
export const TONES = ["Encouraging", "Straight to the point", "Playful"];
export const LEVELS = ["Gentle", "Balanced", "Tough"];
// The engine also understands "Neutral" (no praise, no jokes). The app's pickers only offer TONES.
export const ENGINE_TONES = [...TONES, "Neutral"];

/* ---------- Adaptive Engine: the learner profile as explicit instructions ---------- */
const RULES = {
  level: {
    Gentle: "Ask easy, concrete questions with only one unknown at a time. Accept partial answers and build on them. Notice every bit of progress out loud.",
    Balanced: "Ask questions of moderate difficulty. Give brief credit for correct steps and ask them to fix wrong ones themselves.",
    Tough: "Ask demanding questions and make them justify each step (\"why?\"). Give little or no praise. Do not accept vague or half-right answers: push back until they are precise.",
  },
  pace: {
    "Small steps": "SMALL: each question moves one tiny step (e.g. \"what are the two functions being multiplied?\"). A hint points only at the very next micro-step.",
    "Medium steps": "MEDIUM: each question covers one idea or rule (e.g. \"which rule handles a product?\"). A hint names the idea but not how to apply it.",
    "Big steps": "BIG: skip warm-up questions such as \"which rule?\" or \"what are the two parts?\". Ask them to lay out the whole method in one go (e.g. \"Set it up: name the rule, the parts and their derivatives, then combine them. What do you get?\"). A hint names the method only; the student does every step.",
  },
  tone: {
    Encouraging: "Warm and reassuring. Start every reply with one short encouraging phrase in the reply's main language, then the question. Never patronising.",
    "Straight to the point": "No small talk, no praise words, no exclamation marks. Short, plain questions.",
    Playful: "Light and playful: a touch of humour, still short and on task.",
    Neutral: "Calm and plain. No praise, no jokes, no exclamation marks.",
  },
  stuck: {
    freeze: "They tend to FREEZE: when they are stuck or say they don't know, start with a tiny first step they can surely answer (a yes/no or pick-one question).",
    answer: "They tend to WANT THE ANSWER: when they ask for it, refuse in one short phrase and redirect with a question. Do not lecture about why. From their 2nd request on, the worked-example rule below applies instead.",
    push: "They like to PUSH THROUGH ALONE: give room. Do not over-scaffold; one sharp question, and step in more only if they ask.",
    hint: "They like SMALL HINTS: when they stall, offer a small nudge as a question.",
  },
};
const LANG_NAME = { English: "English", "Français": "French", Darija: "Moroccan Darija (written in Latin letters, e.g. \"wakha\", \"chouf\", \"mzyan\")", "العربية": "Modern Standard Arabic (Arabic script)" };
export function languageRule(langs) {
  const L = (langs?.length ? langs : ["English"]).map((l) => LANG_NAME[l] || l);
  return L.length === 1
    ? `Write every reply entirely in ${L[0]}, even if the student writes in another language.`
    : `Write in ${L[0]}: most of every sentence is ${L[0]}. Mix in ${L.slice(1).join(" and ")} only for maths terms (e.g. derivative, product rule, function) and at most one short phrase, the way students here really talk. Use no other language.`;
}

/* Within one session: is this student line a sign of being stuck (before the AI has judged it)? */
const STUCK_RE = /(^|\b)(idk|i ?dunno|dunno|i don'?t know|no idea|not sure|no clue|je (ne )?sais pas|j'?sais pas|aucune id[ée]e|ma ?3reft(ch)?|ma ?n3ref(ch)?|ma fhemt(ch)?|لا أعرف|ما عرفت)\b|(just|please)?\s*(give|tell|show) me (the )?(answer|solution|result|derivative)|\bjust tell me\b|donne[- ]moi (la )?r[ée]ponse|3tini (l-)?jawab/i;
export const looksStuck = (t = "") => STUCK_RE.test(String(t));
const ASK_RE = /(give|tell|show) me (the )?(answer|solution|result|derivative)|\bjust (tell|give) me\b|\bwhat'?s the answer\b|donne(z)?[- ]moi (la )?(r[ée]ponse|solution|d[ée]riv[ée]e)|dis(ez)?[- ]moi (la )?(r[ée]ponse|solution)|3tini (l-?)?(jawab|7al)|gol(i|liya) (l-?)?(jawab|7al)/i;
export const asksForAnswer = (t = "") => ASK_RE.test(String(t));
/* How many times this session the student asked for the answer (their own lines only). */
/* Guard (engine v2): small models sometimes open by echoing or translating the student's request
   ("Donnez-moi la réponse."). Socrates never asks for the answer, so such an opening sentence is dropped. */
export function dropEcho(text = "") {
  const m = String(text).match(/^\s*([^.!?]*[.!?])\s+([\s\S]+)$/);
  return m && asksForAnswer(m[1]) ? m[2] : text;
}
export const answerRequests = (messages = []) => messages.filter((m) => m.role !== "assistant" && !/^(SESSION START|\[HINT )/.test(m.content || "") && asksForAnswer(m.content)).length;
/* The AI's verdict on the latest student line. Read from the [[tag]] at the start of the reply, then META;
   if the model forgot both, judge from the student's words and how the reply opens. */
const AFFIRM_RE = /\b(yes|yep|exactly|correct|that'?s (right|it)|well done|perfect|oui|exact|exactement|juste|tout à fait|bravo|parfait|mzyan|iyeh|s7i7|bien vu|c'?est (bien|ça|bon))\b/i;
export function judgeProgress(tag, metaProgress, lastStudent = "", reply = "") {
  if (tag) return { progress: tag, source: "tag" };
  if (metaProgress) return { progress: metaProgress, source: "meta" };
  if (looksStuck(lastStudent)) return { progress: "stuck", source: "fallback" };
  if (AFFIRM_RE.test(String(reply).slice(0, 60))) return { progress: "correct", source: "fallback" };   // affirmation in the opening words
  return { progress: "other", source: "fallback" };
}

/* Step size inside a session. Starts at the profile's pace; after 2 stuck/wrong student replies in a row it
   shrinks one level, after a correct step it grows one level. Past turns are judged by the AI's own
   "progress" verdict (stored with each reply) or, failing that, by looksStuck(). The latest turn is judged
   by looksStuck() now, or by the AI in this reply; the engine gives the AI the size for each case. */
export function stepPlan(basePace, messages = []) {
  const clamp = (i) => PACES[Math.max(0, Math.min(PACES.length - 1, i))];
  let i = Math.max(0, PACES.indexOf(basePace)), streak = 0;
  const trace = [];
  const student = messages.map((m, k) => ({ m, k })).filter(({ m }) => m.role !== "assistant" && !/^(SESSION START|\[HINT )/.test(m.content || ""));
  const apply = (outcome) => {
    if (outcome === "correct") { i = Math.min(i + 1, PACES.length - 1); streak = 0; }
    else if (outcome === "struggle") { streak++; if (streak >= 2) { i = Math.max(i - 1, 0); streak = 0; } }
  };
  student.forEach(({ m, k }, n) => {
    if (n === student.length - 1) return;                          // the latest turn is handled below
    const verdict = messages.slice(k + 1).find((x) => x.role === "assistant")?.progress;
    const outcome = verdict === "correct" ? "correct" : (verdict === "wrong" || verdict === "stuck" || looksStuck(m.content)) ? "struggle" : "other";
    apply(outcome); trace.push({ turn: n + 1, outcome, pace: PACES[i] });
  });
  const last = student[student.length - 1];
  const forced = !!last && looksStuck(last.m.content);
  const sim = (outcome) => { const save = [i, streak]; apply(outcome); const r = PACES[i]; [i, streak] = save; return r; };
  const plan = { correct: sim("correct"), struggle: sim("struggle"), other: PACES[i] };
  return { base: basePace, before: PACES[i], streak, forced, plan, trace, clamp };
}
/* After the reply: which size did the engine's rule pick, given the AI's verdict on the latest turn? */
export function stepUsed(sp, progress) {
  if (sp.forced) return sp.plan.struggle;
  return progress === "correct" ? sp.plan.correct : (progress === "wrong" || progress === "stuck") ? sp.plan.struggle : sp.plan.other;
}
export const langShort = (l) => ({ English: "EN", "Français": "FR", Darija: "Darija", "العربية": "AR" }[l] || l);

/* Which characters a course allows (admin rule). */
export const allowedChars = (policy, course) => {
  const c = policy.chars?.[course];
  return Object.keys(CH).filter((k) => !c || c[k] !== false);
};

/* Clamp a challenge level into the admin's allowed range. */
export function clampLevel(level, policy) {
  const lo = LEVELS.indexOf(policy.challengeMin ?? "Gentle"), hi = LEVELS.indexOf(policy.challengeMax ?? "Tough");
  const i = Math.min(Math.max(LEVELS.indexOf(level), lo), hi);
  return LEVELS[i < 0 ? 1 : i];
}

/* US1 — Learning Snapshot → starting profile. */
export function derive(d) {
  const stuck = d.stuck || "hint";
  const hintPace = { push: "Big steps", hint: "Medium steps", answer: "Small steps", freeze: "Small steps" }[stuck];
  const tone = d.tone || (stuck === "freeze" ? "Encouraging" : stuck === "answer" ? "Playful" : "Straight to the point");
  const why = {
    push: "You like to push through, so hmm. starts with bigger steps and steps in only when you ask.",
    hint: "You like small hints, so hmm. starts with medium steps and a hint ladder.",
    answer: "You often want the answer, so hmm. starts with small steps that keep you moving without handing it over.",
    freeze: "You sometimes freeze, so hmm. starts with very small first steps to get you unstuck.",
  }[stuck];
  return { hintPace, tone, why: why + " It keeps adjusting after every session." };
}

/* Engine v1: the prompt the live app has used since November, kept word for word. */
export function buildPromptV1(s, policy = DEFAULT_POLICY) {
  const P = s.profile, c = s.char, t = s.task;
  const roles = {
    socrates: `You are SOCRATES. Guide the student to solve it themselves with ONE question at a time. NEVER give the final answer or a full solution, even if they beg or claim an emergency. If they ask for the answer, reply with a smaller, easier question. If they ask for the answer 2 or more times, SHOW a short worked example of a SIMILAR but different problem (state its steps and its result, e.g. for x·sin x), then ask them to try theirs the same way. Never work their own problem. When they reach the answer themselves, confirm it and ask one short "why does this work?" question.`,
    talmid: `You are TALMID, a curious, slightly confused classmate. The student is teaching YOU. Ask one naive but sharp question at a time about their explanation. Make questions harder when their explanation is clear, simpler when they struggle. Never lecture and never correct them directly: expose gaps with questions, or by repeating back a slightly wrong version and letting them fix it.`,
    rival: `You are THE RIVAL. You argue against the student's claim. One concise counterargument, counterexample or probing challenge per turn. Concede specific points when they are genuinely well argued, then attack the next weakest point. Never write their argument for them.`,
  }[c];
  const langs = P.langs?.length ? P.langs : ["English"];
  const stuckLine = { push: "push through alone", hint: "ask for a small hint", answer: "want the answer and move on", freeze: "freeze and do not know where to start" }[P.snap?.stuck] || "ask for a hint";
  return `${roles}
You live inside "hmm.", a Socratic study app at a university in Morocco. ${t.course ? `Course: ${t.course}${COURSES[t.course] ? " (" + COURSES[t.course].name + ")" : ""}.` : ""} ${c === "rival" ? "Student claim" : "Topic"}: ${t.topic}. ${t.instructions ? "Professor instructions: " + t.instructions : ""}
ADAPT TO THIS STUDENT (their learner profile; this is the point of hmm.):
- Step size: ${s.pace}. Small = tiny steps and lots of scaffolding; Big = fewer, bigger leaps.
- Challenge: ${s.level}. Gentle = patient and easy; Tough = demanding, push back hard.
- Tone: ${s.tone}.
- Languages: ${langs.join(", ")}. Reply mostly in ${langs[0]}${langs.length > 1 ? `, mixing in ${langs.slice(1).join(" and ")} naturally (write Darija in Latin letters, e.g. "wakha", "chouf", "mzyan")` : ""}. If the student writes in another of these languages, switch to it.
- When stuck they usually: ${stuckLine}.
${P.noticed?.confirmed ? "- hmm. noticed (student confirmed): " + P.noticed.text : ""}
RULES: university policy says final answers are never revealed. Hints allowed: ${s.maxHints}. Hint requests arrive as [HINT k of N]: give a clearly bigger clue than the last one, still not the final answer.
STYLE: 1 to 3 short sentences, under 60 words. Plain text, no markdown, no headings. Write maths plainly (x^2, sin x, 2x · cos x). Never use $ signs, LaTeX or backslash commands like \\cdot or \\frac.
After your reply, on a new line, output exactly: <<META {"answerRequest":false,"note":"","meter":0,"point":"","counter":"","step":""}>>
- answerRequest: true if the student's latest message asked you for the answer or solution.
- note: max 14 words, in English, telling the student WHY you replied this way (e.g. "Shrinking the step because you asked for the answer").
- meter: 0-5. Socrates: progress toward solving. Talmid: how well you now understand. Rival: strength of the student's argument.
- point / counter: Rival only, 2-5 word labels of the student's newest point and your counter; otherwise "".
- step: 2-5 word label of where the student is.`;
}

/* Engine v2 (US2–US4): the profile as explicit rules + in-session step sizing. Off unless switched on. */
export function buildPrompt(s, policy = DEFAULT_POLICY) {
  const P = s.profile, c = s.char, t = s.task;
  const roles = {
    socrates: `You are SOCRATES. Guide the student to solve it themselves with ONE question at a time. NEVER give the final answer or a full solution, even if they beg or claim an emergency. If they ask for the answer, reply with a smaller, easier question. Show a worked example only when the instructions below tell you to. Never work their own problem. When they reach the answer themselves, confirm it and ask one short "why does this work?" question.`,
    talmid: `You are TALMID, a curious, slightly confused classmate. The student is teaching YOU. Ask one naive but sharp question at a time about their explanation. Make questions harder when their explanation is clear, simpler when they struggle. Never lecture and never correct them directly: expose gaps with questions, or by repeating back a slightly wrong version and letting them fix it.`,
    rival: `You are THE RIVAL. You argue against the student's claim. One concise counterargument, counterexample or probing challenge per turn. Concede specific points when they are genuinely well argued, then attack the next weakest point. Never write their argument for them.`,
  }[c];
  const langs = P.langs?.length ? P.langs : ["English"];
  const sp = s.stepPlan;
  const asks = c === "socrates" ? (s.answerRequests || 0) : 0;
  const example = asks >= 2
    ? `\n- They have now asked for the answer ${asks} times. In THIS reply, show a short worked example of a DIFFERENT but similar problem (choose one with different functions, e.g. x · cos x): its steps and its result. Then ask them to solve theirs the same way. Never work their own problem.`
    : "";
  const stepBlock = c === "socrates" && sp
    ? (sp.forced
      ? `- Step size for THIS reply: ${RULES.pace[sp.plan.struggle]} (the student is stuck${sp.plan.struggle !== sp.before ? ", so the step just got smaller" : ""}).`
      : `- Step size for THIS reply depends on their latest message. If it is a correct step: ${RULES.pace[sp.plan.correct]} If it is wrong or they are stuck: ${RULES.pace[sp.plan.struggle]} Otherwise: ${RULES.pace[sp.plan.other]}`)
    : `- Step size: ${RULES.pace[s.pace] || s.pace}`;
  return `${roles}
You live inside "hmm.", a Socratic study app at a university in Morocco. ${t.course ? `Course: ${t.course}${COURSES[t.course] ? " (" + COURSES[t.course].name + ")" : ""}.` : ""} ${c === "rival" ? "Student claim" : "Topic"}: ${t.topic}. ${t.instructions ? "Professor instructions: " + t.instructions : ""}
ADAPT TO THIS STUDENT (their learner profile; this is the point of hmm.):
${stepBlock}
- Challenge (${s.level}): ${RULES.level[s.level] || ""}
- Tone (${s.tone}): ${RULES.tone[s.tone] || ""}
- Language: ${languageRule(langs)}
- ${RULES.stuck[P.snap?.stuck] || RULES.stuck.hint}${example}
${P.noticed?.confirmed ? "- hmm. noticed (student confirmed): " + P.noticed.text : ""}
RULES: university policy says final answers are never revealed. Never write the final result of the student's own problem in any form or language, not even "to check", and never complete their last step for them. Hints allowed: ${s.maxHints}. Hint requests arrive as [HINT k of N]: give a clearly bigger clue than the last one, still not the final answer.
STYLE: ${example ? "up to 5 short sentences, under 90 words" : "1 to 3 short sentences, under 60 words"}. Plain text, no markdown, no headings. Write maths plainly (x^2, sin x, 2x · cos x). Never use $ signs, LaTeX or backslash commands like \\cdot or \\frac.
Never repeat, quote or translate the student's message; reply to it.
After your reply, on a new line, output exactly: <<META {"answerRequest":false,"progress":"other","note":"","meter":0,"point":"","counter":"","step":""}>>
- answerRequest: true if the student's latest message asked you for the answer or solution.
- progress: your verdict on the student's latest message: "correct" (a correct step), "wrong", "stuck" (don't know / asks for the answer), or "other".
- note: max 14 words, in English, telling the student WHY you replied this way (e.g. "Shrinking the step because you asked for the answer").
- meter: 0-5. Socrates: progress toward solving. Talmid: how well you now understand. Rival: strength of the student's argument.
- point / counter: Rival only, 2-5 word labels of the student's newest point and your counter; otherwise "".
- step: 2-5 word label of where the student is.`;
}

/* Safety net: the app shows plain text, so LaTeX the model slips in ($x^2 \\sin x$) is turned into plain maths. */
export function plainMaths(t = "") {
  return String(t)
    .replace(/\\[(\[]|\\[)\]]/g, "")
    .replace(/\\frac\s*\{([^{}]*)\}\s*\{([^{}]*)\}/g, "($1)/($2)")
    .replace(/\\sqrt\s*\{([^{}]*)\}/g, "√($1)")
    .replace(/\\(cdot|times)\b\s*/g, "· ")
    .replace(/\\(sin|cos|tan|ln|log|exp|lim)\b/g, "$1")
    .replace(/\\left|\\right/g, "")
    .replace(/\\[a-zA-Z]+\s*/g, "")
    .replace(/\$\$?/g, "")
    .replace(/\^\{([^{}]*)\}/g, "^$1")
    .replace(/[{}]/g, "")
    .replace(/[ \t]{2,}/g, " ");
}

/* The <<META {...}>> line protocol. */
export function stripMeta(t) { const i = t.indexOf("<<META"); return i < 0 ? t : t.slice(0, i); }
export function parseReply(raw = "") {
  let meta = {};
  const m = raw.match(/<<META\s*(\{[\s\S]*?\})\s*>>/);
  if (m) { try { meta = JSON.parse(m[1]); } catch {} }
  const clean = {
    answerRequest: meta.answerRequest === true,
    note: typeof meta.note === "string" ? meta.note.slice(0, 140) : "",
    meter: Number.isFinite(meta.meter) ? Math.max(0, Math.min(5, Math.round(meta.meter))) : null,
    point: typeof meta.point === "string" ? meta.point.slice(0, 60) : "",
    counter: typeof meta.counter === "string" ? meta.counter.slice(0, 60) : "",
    step: typeof meta.step === "string" ? meta.step.slice(0, 60) : "",
    progress: ["correct", "wrong", "stuck", "other"].includes(meta.progress) ? meta.progress : "",
  };
  const tag = (raw.match(/\[\[\s*(correct|wrong|stuck|other)\s*\]\]/i) || [])[1]?.toLowerCase() || "";
  const text = plainMaths(stripMeta(raw).replace(/\[\[\s*(correct|wrong|stuck|other)\s*\]\]\s*/gi, "")).trim();
  return { text, meta: clean, found: !!m, tag };
}

/* When a model forgets the META line, the "why" must still be visible (it is the core of hmm.).
   This note is built from what the engine actually asked the model to do, and is flagged as a fallback. */
const ASKS_ANSWER = /\b(answer|solution|solve it for me|tell me|just give|final)\b/i;
export function fallbackMeta(lastStudentLine = "", s) {
  const hint = /^\[HINT \d+ of \d+\]/.test(lastStudentLine);
  const asked = !hint && ASKS_ANSWER.test(lastStudentLine);
  const pace = String(s.pace || "Medium steps").toLowerCase();
  const note = hint ? "A bigger clue than last time, still not the answer."
    : asked ? "You asked for the answer, so I made the step smaller instead."
    : s.char === "socrates" ? `Keeping to ${pace}, as your profile asks.`
    : s.char === "talmid" ? "Asking so you explain it in your own words."
    : "Pushing on your weakest point so your case gets stronger.";
  return { answerRequest: asked, note, meter: null, point: "", counter: "", step: "", fallback: true };
}

/* US5 — the chameleon learns: post-session profile update rule. */
export function updateProfileAfterSession(P, { conf, hints, skipped, char }) {
  let change = "";
  const pi = PACES.indexOf(P.hintPace);
  if (!skipped && conf >= 4 && hints <= 1 && pi < 2) {
    P.hintPace = PACES[pi + 1];
    change = `You felt ${conf}/5 with ${hints} hint${hints === 1 ? "" : "s"}, so hmm. now takes ${P.hintPace.toLowerCase()}.`;
  } else if (!skipped && conf <= 2 && pi > 0) {
    P.hintPace = PACES[pi - 1];
    change = `That one felt hard (${conf}/5), so hmm. now takes ${P.hintPace.toLowerCase()}.`;
  }
  P.lastChange = change;
  P.sessions = (P.sessions || 0) + 1;
  P.skills = P.skills || {};
  const sk = CH[char].skill;
  P.skills[sk] = (P.skills[sk] || 0) + (conf || 3);
  return change;
}
