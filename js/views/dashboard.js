// Dashboard: every number about the learner comes from the store, and the class board from the database.
import { h, s, icon, bar, toast } from "../ui.js";
import { MODULES } from "../content/index.js";
import { get, nextUp, xp, streak, badges, moduleProgress, isDone, bezierPoints } from "../store.js";
import { avatar, avatarIndex } from "./auth.js";
import { sync, saved } from "../sync.js";
import { isGuest, guestWork, takeGuestWork, dropGuestWork } from "../session.js";
import { classBoard } from "./classroom.js";

const DAYS = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"];
const HEX = "50,4 93,27 93,73 50,96 7,73 7,27";
const pct = (v) => `${Math.round(v * 100)}%`;
const clamp01 = (v) => Math.min(1, Math.max(0, v));
const hasLessons = (m) => (m.lessons || []).some((l) => l.steps?.length);

/** Self-check accuracy across a module's lessons, or null if never answered. */
function quizAccuracy(m) {
  let right = 0, total = 0;
  for (const [k, v] of Object.entries(get().quiz)) {
    if (!k.startsWith(m.id + "/")) continue;
    right += Number(v?.right) || 0;
    total += Number(v?.total) || 0;
  }
  return total ? clamp01(right / total) : null;
}

/** Drill score 0..1 from the brief's formulas. A game not played counts as 0. */
function drillScore(m) {
  const best = get().best;
  if (m.id === "pen") return clamp01(bezierPoints() / 1000);
  if (m.id === "color") return (clamp01((best["color-match"] || 0) / 1000) + clamp01((best.harmony || 0) / 800)) / 2;
  return null;
}
const drillPlayed = (m) => (m.id === "pen" ? bezierPoints() > 0 : m.id === "color" ? !!(get().best["color-match"] || get().best.harmony) : false);

/** Average of self-check accuracy and drill score, whichever exists. null = no data yet. */
function proficiency(m) {
  const q = quizAccuracy(m), d = drillScore(m);
  const parts = [];
  if (q != null) parts.push(q);
  if (d != null && (q != null || drillPlayed(m))) parts.push(d);
  return parts.length ? parts.reduce((a, b) => a + b, 0) / parts.length : null;
}

/** "Module/lesson/step" key to a readable label for the notes list. */
function noteTitle(key) {
  const [mid, lid, sid] = key.split("/");
  const m = MODULES.find((x) => x.id === mid), l = m?.lessons?.find((x) => x.id === lid);
  if (!l) return key;
  const step = l.steps?.find((x) => x.id === sid);
  return step ? `${l.short}, ${step.title}` : l.short;
}

export default function dashboard() {
  const line = savedLine();
  const el = h("div", { class: "wrap db" },
    h("header", { class: "db-head" }, h("h1", null, "Dashboard"), line),
    guestOffer(),
    h("div", { class: "db-grid" },
      h("div", { class: "db-main" }, strip(), progress(), proficiencySection(), badgeSection()),
      h("div", { class: "db-side" }, streakSection(), tasks(), leaderboard(), notes())));
  el.title = "Dashboard";
  el.cleanup = () => line.stop?.();
  return el;
}

const SAVED = { saved: "Saved to your account.", saving: "Saving to your account...", offline: "Not saved to your account yet. It will be sent when the connection is back." };
function savedLine() {
  if (isGuest()) return h("p", { class: "muted" }, "You're a guest, so this stays in this browser. ", h("a", { href: "#/register" }, "Create an account"), " to keep it.");
  const p = h("p", { class: "muted", role: "status" }, SAVED[saved()]);
  const on = () => { p.textContent = SAVED[saved()]; };
  sync.addEventListener("status", on);
  p.stop = () => sync.removeEventListener("status", on);
  return p;
}

/** Someone practiced as a guest here before this account logged in. It may not be the same person, so ask. */
function guestOffer() {
  if (!guestWork()) return null;
  const n = Object.keys(guestWork().done).length;
  const done = (text) => { box.remove(); toast(text, "check"); };
  const box = h("section", { class: "panel db-offer", "aria-label": "Guest progress" },
    h("p", null, h("strong", null, "A guest practiced in this browser. "), `Was that you? ${n === 1 ? "1 step" : `${n} steps`} can move to your account.`),
    h("div", { class: "row" },
      h("button", { class: "btn dark sm", type: "button", onclick: () => { takeGuestWork(); done("Added to your account"); dispatchEvent(new Event("hashchange")); } }, "Add to my account"),
      h("button", { class: "btn quiet sm", type: "button", onclick: () => { dropGuestWork(); done("Guest progress removed"); } }, "Not me, remove it")));
  return box;
}

function strip() {
  const u = get().user || { name: "" };
  const name = u.name || "Learner";
  const total = xp(), level = Math.floor(total / 250) + 1, into = total % 250;
  const next = nextUp();
  return h("section", { class: "panel db-strip" },
    h("div", { class: "db-who" },
      avatar(name, avatarIndex(), "au-av-lg"),
      h("div", { class: "db-who-text" },
        h("p", { class: "db-name" }, name),
        h("p", null, h("span", { class: "tag" }, u.role || "Student")))),
    h("div", { class: "db-xp" },
      h("p", { class: "db-level" }, h("span", { class: "num db-xp-num" }, String(total)), " XP, level ", String(level)),
      h("p", { class: "small muted num" }, `${into} of 250 XP to level ${level + 1}`),
      bar(into / 250, "XP to next level")),
    next
      ? h("a", { class: "btn primary db-continue", href: next.href }, `Continue: ${next.lesson.short}, ${next.step.title}`, icon("right"))
      : h("a", { class: "btn quiet db-continue", href: "#/modules" }, "Browse modules", icon("right")));
}

function progress() {
  return h("section", { class: "db-progress db-sec", "aria-labelledby": "db-h-progress" },
    h("h2", { id: "db-h-progress" }, "Progress"),
    h("ul", { class: "db-rings" }, MODULES.map(ring)));
}

function ring(m) {
  const open = hasLessons(m), p = open ? moduleProgress(m) : 0;
  const arc = open && p > 0
    ? s("circle", { class: "db-ring-arc", cx: 50, cy: 50, r: 42, pathLength: 1, style: { "--off": String(1 - p) } })
    : null;
  const svg = s("svg", { class: "db-ring", viewBox: "0 0 100 100", "aria-hidden": "true" },
    s("circle", { class: "db-ring-track", cx: 50, cy: 50, r: 42, pathLength: 1 }), arc);
  return h("li", { class: "db-ring-item" },
    h("div", { class: "db-ring-wrap" }, svg, h("span", { class: "db-ring-val num" }, open ? pct(p) : "–")),
    h("p", { class: "db-ring-name" }, m.title),
    open ? null : h("p", { class: "small muted" }, "In preparation"));
}

function proficiencySection() {
  const rows = MODULES.map((m) => ({ m, v: hasLessons(m) ? proficiency(m) : undefined }));
  const any = rows.some((r) => r.v != null);
  const next = nextUp();
  return h("section", { class: "db-prof db-sec", "aria-labelledby": "db-h-prof" },
    h("h2", { id: "db-h-prof" }, "Proficiency"),
    h("p", { class: "muted small" }, "Average of your self-check accuracy and your best drill scores, per module. A drill you have not played counts as 0."),
    any
      ? h("ul", { class: "db-bars" }, rows.map(profRow))
      : h("div", { class: "db-empty" },
        h("p", null, "No scores yet. Answer a self check or play a drill, and your proficiency appears here."),
        h("a", { class: "btn sm", href: next ? next.href : "#/modules" }, next ? `Start: ${next.lesson.short}` : "Go to modules")));
}

function profRow({ m, v }) {
  const label = h("span", { class: "db-bar-label" }, m.title);
  if (v === undefined) return h("li", { class: "db-bar-row is-empty" }, label, h("span", { class: "muted small" }, "In preparation"));
  if (v === null) return h("li", { class: "db-bar-row is-empty" }, label, h("span", { class: "muted small" }, "Not started"));
  return h("li", { class: "db-bar-row" }, label, bar(v, `${m.title} proficiency`), h("span", { class: "db-bar-val num" }, pct(v)));
}

let hexN = 0;
/** Hexagon badge: violet-to-orange when earned, steel outline with a lock when not. */
function hexagon(b) {
  const id = "db-hx" + ++hexN;
  return h("span", { class: "db-hex", "aria-hidden": "true" },
    s("svg", { class: "db-hex-svg", viewBox: "0 0 100 100" },
      s("defs", null, s("linearGradient", { id, x1: 0, y1: 0, x2: 1, y2: 1 },
        s("stop", { offset: 0, style: { "stop-color": "var(--violet)" } }),
        s("stop", { offset: 1, style: { "stop-color": "var(--orange)" } }))),
      s("polygon", { class: "db-hex-shape", points: HEX, style: b.got ? { fill: `url(#${id})` } : null })),
    icon(b.icon),
    b.got ? null : h("span", { class: "db-lock" }, icon("lock")));
}

function badgeSection() {
  const how = h("p", { class: "db-how", "aria-live": "polite" }, "Select a badge to see how to earn it.");
  const list = badges();
  const buttons = [];
  const pick = (i) => {
    const b = list[i];
    buttons.forEach((btn, j) => {
      const on = j === i;
      btn.setAttribute("aria-pressed", on ? "true" : "false");
      btn.classList.toggle("is-sel", on);
    });
    how.textContent = `${b.name}: ${b.how}.${b.got ? " You have earned it." : ""}`;
  };
  list.forEach((b, i) => {
    buttons.push(h("button", {
      type: "button", class: "db-badge sel", "aria-pressed": "false",
      "aria-label": `${b.name}, ${b.got ? "earned" : "not earned yet"}`,
      onclick: () => pick(i), onfocus: () => pick(i),
    }, hexagon(b), h("span", { class: "db-badge-name" }, b.name)));
  });
  return h("section", { class: "db-badges-sec db-sec", "aria-labelledby": "db-h-badges" },
    h("h2", { id: "db-h-badges" }, "Badges"),
    h("ul", { class: "db-badges" }, buttons.map((btn) => h("li", null, btn))),
    how);
}

function notes() {
  const entries = Object.entries(get().notes).filter(([, t]) => typeof t === "string" && t.trim());
  return h("section", { class: "db-notes db-sec", "aria-labelledby": "db-h-notes" },
    h("h2", { id: "db-h-notes" }, "Notes"),
    entries.length
      ? h("ul", { class: "db-note-list" }, entries.map(([k, t]) => h("li", null, h("p", { class: "small muted" }, noteTitle(k)), h("p", { class: "db-note-text" }, t))))
      : h("p", { class: "muted" }, "Reflections you write at the end of a lesson appear here."));
}

function streakSection() {
  const { week, run } = streak();
  return h("section", { class: "db-streak db-sec", "aria-labelledby": "db-h-streak" },
    h("h2", { id: "db-h-streak" }, "Weekly streak"),
    h("ol", { class: "db-week" }, week.map((d, i) => h("li", {
      class: "db-day" + (d.done ? " is-done" : "") + (d.today ? " is-today" : "") + (d.future ? " is-future" : ""),
      "aria-current": d.today ? "date" : null,
    },
      h("span", { class: "db-dot" }, icon("flame")),
      h("span", { class: "db-dl", "aria-hidden": "true" }, DAYS[i].slice(0, 3)),
      h("span", { class: "sr" }, `${DAYS[i]}: ${d.done ? "practiced" : d.future ? "not yet" : "not practiced"}${d.today ? ", today" : ""}`)))),
    h("p", { class: "db-run" }, run > 0 ? `${run}-day run` : "Practice today to start a run."));
}

function tasks() {
  const next = nextUp();
  let body;
  if (!next) body = h("p", { class: "muted" }, "Every lesson you can reach is finished.");
  else {
    const { module: m, lesson: l } = next;
    body = h("ul", { class: "db-tasks" }, l.steps.map((x) => {
      if (isDone(`${m.id}/${l.id}/${x.id}`)) return h("li", { class: "is-done" }, h("span", { class: "db-box" }, icon("check")), h("span", null, x.title), h("span", { class: "sr" }, ", done"));
      return h("li", null, h("a", { href: `#/m/${m.id}/${l.id}/${x.id}` }, h("span", { class: "db-box", "aria-hidden": "true" }), h("span", null, x.title)));
    }));
  }
  return h("section", { class: "db-tasks-sec db-sec", "aria-labelledby": "db-h-tasks" },
    h("h2", { id: "db-h-tasks" }, "Finish tasks"),
    next ? h("p", { class: "small muted" }, `Open lesson: ${next.lesson.short}`) : null,
    body);
}

function leaderboard() {
  const best = get().best;
  const rows = [
    ["Bézier points", bezierPoints() ? `${bezierPoints()} of 1000` : "Not played"],
    ["Color match", best["color-match"] ? `${best["color-match"]} of 1000` : "Not played"],
    ["Harmony", best.harmony ? `${best.harmony} of 800` : "Not played"],
  ];
  return h("section", { class: "db-board db-sec", "aria-labelledby": "db-h-board" },
    h("h2", { id: "db-h-board" }, get().user?.className || "Leaderboard"),
    classBoard(),
    h("dl", { class: "db-bests" }, rows.map(([k, v]) => [h("dt", null, k), h("dd", { class: "num" }, v)])));
}
