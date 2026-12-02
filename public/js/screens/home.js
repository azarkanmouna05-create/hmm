/* S03 · Student Home (MP4 wireframe S03, Flow 1 end / Flows 2–4 start).
   Greeting + avatar → Profile · current adaptation strip ("why this is happening") · Due soon (suggested
   character per task) · Start a session (3 character cards) · tab bar Home · Reflect · Profile. */
import * as db from "../db.js";
import { store } from "../store.js";
import { locale } from "../i18n/index.js";
import { CH, langShort } from "../engine/engine.js";
import { tabbar, header } from "./courses.js";
import { suggestFor, pickCharacter, freeStart } from "../ui/start.js";
import { engineBox } from "../ui/engine.js";
import { noticeCard, noticeSeen, markNoticeSeen } from "../ui/notice.js";

const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const dueShort = (d) => { if (!d) return ""; const t = new Date(d + "T12:00"); return isNaN(t) ? d : t.toLocaleDateString(locale(), { weekday: "short" }); };
const SHORT = { socrates: "asks", talmid: "learns from you", rival: "argues" };
const LINES = { socrates: "Guides you with questions, never the answer", talmid: "A confused student you teach", rival: "Argues against you until your case is solid" };

export function render() {
  const P = store.profile;
  const courses = store.courses;
  const enrolled = new Set(courses.map((c) => c.code));
  const tasks = store.tasks.filter((t) => !db.isConfigured() || enrolled.has(t.course)).slice(0, 6);
  const noticed = P.noticed && P.noticed.confirmed == null ? P.noticed.text : "";
  const strip = `${P.hintPace} · ${P.challenge} · ${(P.langs || ["English"]).join(" + ")}`;

  const [first, ...rest] = tasks;
  const hero = first ? (() => { const sg = suggestFor(first); return `
    <div class="paper tilt-l hero"><div class="paper__body">
      <span class="stamp" data-no-i18n>${esc(first.course)}</span>
      ${first.sample ? `<span class="sample-label">Sample task</span>` : ""}
      <h2 class="headline" data-no-i18n>${esc(first.topic)}</h2>
      <p class="hero__aside"><span>${esc(CH[sg.k].name)}</span> · <span>${esc(sg.why)}</span></p>
    </div></div>
    <div class="hero__go">
      <button class="btn btn--ink btn--lg" data-task="${esc(first.id)}">Start thinking</button>
      ${first.due ? `<span>due ${esc(dueShort(first.due))}</span>` : ""}
    </div>`; })()
    : `<div class="paper tilt-l"><div class="paper__body empty-card">
        <span class="note__cham" data-chameleon="72" style="width:72px"></span>
        <h2 class="headline headline--sm">Nothing to think about… yet.</h2>
        <p class="dek">${courses.length ? "When a professor assigns something, it shows up here." : "Join your course with the code from your professor, and its tasks show up here."}</p>
        ${courses.length ? `<button class="btn btn--ink" data-free="socrates">Start a free session</button>` : `<a class="btn btn--ink" href="#/courses">Join a course</a>`}
      </div></div>`;

  const html = `
  ${header("you", `<h1 class="apphead__title hello"><span>Hi,</span> <span data-no-i18n>${esc(P.name || "there")}</span></h1>`)}

  <section class="feed">
    ${noticeSeen() ? "" : noticeCard(store.policy, { dismissible: true })}
    ${hero}

    <h2 class="label-caps">Start a session</h2>
    <ul class="trio" aria-label="Start a session">
      ${Object.entries(CH).map(([key, c]) => `<li><button data-free="${key}" title="${LINES[key]}">
        <span class="trio__body trio__body--${key}"><b aria-hidden="true">${c.initial}</b><strong>${key === "rival" ? "Rival" : c.name}</strong><span>${SHORT[key]}</span></span></button></li>`).join("")}
    </ul>

    ${engineBox(`<span>Today you are on:</span> <b data-no-i18n>${esc(strip)}</b> <a href="#/me">Change</a>${P.lastChange ? `<br><span>${esc(P.lastChange)}</span>` : ""}`)}
    <div id="invites"></div>
    ${noticed ? engineBox(`<span>hmm. noticed:</span> ${esc(noticed)} <span>Is this right?</span> <button class="link-inline" data-noticed="yes">Yes</button> · <button class="link-inline" data-noticed="no">No</button>`, { id: "noticed" }) : ""}

    ${rest.length ? `<h2 class="label-caps">Due soon</h2>
    <ul class="cards">${rest.map((t) => { const s = suggestFor(t); return `
      <li><button class="card-row" data-task="${esc(t.id)}">
        <span class="initial initial--${s.k}" aria-hidden="true">${CH[s.k].initial}</span>
        <span class="card-row__text"><b data-no-i18n>${esc(t.topic)}</b><span><span data-no-i18n>${esc(t.course)}</span> · <span>suggested for you:</span> ${CH[s.k].name}</span></span>
        <span class="card-row__end">${esc(dueShort(t.due))}</span></button></li>`; }).join("")}</ul>` : ""}
  </section>
  ${tabbar("home")}`;

  return {
    html,
    mount(el) {
      const ok = el.querySelector("#notice-ok");   // FR-17: shown once to students who joined before the notice existed
      if (ok) ok.onclick = () => { markNoticeSeen(); el.querySelector("#notice").remove(); };
      el.querySelectorAll("[data-task]").forEach((b) => b.onclick = () => pickCharacter(store.tasks.find((t) => String(t.id) === b.dataset.task)));
      el.querySelectorAll("[data-free]").forEach((b) => b.onclick = () => freeStart(b.dataset.free));
      el.querySelectorAll("[data-noticed]").forEach((b) => b.onclick = async () => {
        const yes = b.dataset.noticed === "yes";
        await store.saveProfile({ ...store.profile, noticed: { text: noticed, confirmed: yes } });
        el.querySelector("#noticed .engine__body").innerHTML = yes ? "Noted. I’ll keep doing that." : "Thanks, I’ll stop assuming that.";
      });
      if (!db.isConfigured()) return;
      // Help-session invites (only if YOUR private history says the course felt hard) and class reminders.
      const hard = new Set((P.history || []).filter((h) => h.conf != null && h.conf <= 2).map((h) => h.course));
      db.listInvites().then((inv) => {
        const mine = inv.filter((i) => enrolled.has(i.course) && (i.kind === "reminder" || hard.has(i.course)));
        el.querySelector("#invites").innerHTML = mine.slice(0, 2).map((i) => engineBox(i.kind === "reminder" ? esc(i.topic)
          : `Your professor is running an optional help session for ${esc(i.course)}${i.when ? " · " + esc(i.when) : ""}. Only you can see this invite; nobody knows who got it.`)).join("");
        import("../chameleon/chameleon.js").then((m) => m.mountInlineChameleons(el));
      }).catch(() => {});
    },
  };
}
