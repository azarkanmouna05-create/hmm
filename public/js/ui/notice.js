/* FR-17 · "How hmm. works and what it keeps". Shown on the first Snapshot step, once on a student's Home
   (dismissible), and in Profile → Privacy. The text follows the university's live rules (policy). */
const KEY = "hmm.notice.seen";

export const noticeSeen = () => { try { return localStorage.getItem(KEY) === "1"; } catch { return false; } };
export const markNoticeSeen = () => { try { localStorage.setItem(KEY, "1"); } catch {} };

export function noticeItems(pol) {
  return [
    "hmm. uses AI (Google Gemini) to ask you questions. It never gives you the final answer.",
    `Your chats and reflections are private to you. Professors see class patterns only, for groups of ${pol.minGroup || 5} or more students, never your name or your chats.`,
    `hmm. keeps your Learning Snapshot, your profile and your sessions. Detailed sessions are deleted after ${pol.retention || "1 semester"}.`,
    "Please don’t type personal information (ID numbers, health details, passwords) into a chat.",
    "Your university sets these rules. You can read them again any time in Profile → Privacy.",
  ];
}

export function noticeCard(pol, { dismissible = false } = {}) {
  return `
  <aside class="paper notice" id="notice" aria-labelledby="notice-title"><div class="paper__body">
    <p class="label-caps" id="notice-title">Before you start: how hmm. works</p>
    <ul class="notice__list">${noticeItems(pol).map((x) => `<li>${x}</li>`).join("")}</ul>
    ${dismissible ? `<button type="button" class="btn btn--sm btn--ink" id="notice-ok">Got it</button>` : ""}
  </div></aside>`;
}
