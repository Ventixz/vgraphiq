// The learner's record. Every percentage, lock, badge and streak in the app is derived from it.
// It lives in memory and in localStorage, one slot per account, so one person's record never mixes with another's.
// js/sync.js listens for changes and keeps the database up to date.
import { MODULES } from "./content/index.js";
import { empty, diff, merge, isEmpty } from "./sync-core.js";

const PREFIX = "vgraphiqlive:";
export const GUEST = "guest";
const blank = () => ({ user: null, ...empty(), files: {} });
const isObj = (v) => v && typeof v === "object" && !Array.isArray(v);

const num = Number.isFinite, text = (v) => typeof v === "string";
const VALID = { done: num, best: num, notes: text, quiz: (v) => isObj(v) && num(v.right) && num(v.total) && v.total > 0, files: (v) => isObj(v) && text(v.name) && num(v.size) };

/** Accept only the shape we wrote; anything else in storage falls back to a blank record. */
export function clean(raw) {
  const out = blank();
  if (!isObj(raw)) return out;
  if (isObj(raw.user) && text(raw.user.name)) out.user = raw.user;
  for (const [k, ok] of Object.entries(VALID)) if (isObj(raw[k])) out[k] = Object.fromEntries(Object.entries(raw[k]).filter(([, v]) => ok(v)));
  if (Array.isArray(raw.days)) out.days = raw.days.filter((d) => /^\d{4}-\d\d-\d\d$/.test(d));
  return out;
}

const read = (name) => { try { return JSON.parse(localStorage.getItem(PREFIX + name)); } catch { return null; } };
const listeners = new Set();
let slot = null, state = blank(), base = empty(), erased = 0;
/** Returns false when the browser refused to save. An account still syncs; a guest's work lasts until the tab closes. */
function save() {
  if (!slot) return true;
  try { localStorage.setItem(PREFIX + slot, JSON.stringify({ ...state, base, erased })); return true; } catch { return false; }
}

export const get = () => state;
export const slotId = () => slot;
export const progress = ({ done, best, quiz, notes, days } = state) => ({ done, best, quiz, notes, days });
/** What the server had when we last spoke to it. */
export const synced = () => base;
export const onChange = (fn) => listeners.add(fn);

export function set(change) {
  change(state);
  const ok = save();
  listeners.forEach((fn) => fn());
  return ok;
}
/** Open an account's slot, or the guest's. Returns true when it already held a profile. */
export function open(name) {
  const raw = read(name);
  slot = name; state = clean(raw); base = progress(clean(raw?.base)); erased = raw?.erased || 0;
  return !!state.user;
}
/** Leave the slot. `forget` also removes it from this browser, which a shared computer needs. */
export function close(forget) {
  if (forget && slot) localStorage.removeItem(PREFIX + slot);
  slot = null; state = blank(); base = empty();
}
/** Take the server's copy. Does not count as a change. */
export function adopt(next, remote) { state = { ...state, ...next }; base = remote; save(); }
export const peek = (name) => clean(read(name));
/** Work in a slot that the server never got. */
export const unsent = (name) => { const raw = read(name); return !!raw && !isEmpty(diff(progress(clean(raw)), progress(clean(raw.base)))); };
export const forget = (name) => localStorage.removeItem(PREFIX + name);
export function wipe() { state = { ...blank(), user: state.user }; base = empty(); erased = Date.now(); save(); }

// Another tab wrote to the same slot: take its work too, or this tab would overwrite it. An erase is taken whole.
globalThis.addEventListener?.("storage", (e) => {
  if (!slot || e.key !== PREFIX + slot || !e.newValue) return;
  const raw = read(slot), theirs = clean(raw);
  if ((raw?.erased || 0) > erased) { erased = raw.erased; state = theirs; base = progress(clean(raw.base)); }
  else state = { ...state, ...merge(progress(state), progress(theirs)), files: { ...theirs.files, ...state.files } };
});

export const dayKey = (d = new Date()) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;

/** key is "module/lesson/step" or "module/about/doc". Returns true the first time. */
export function complete(key) {
  const first = !state.done[key];
  set((st) => {
    st.done[key] ||= Date.now();
    const today = dayKey();
    if (!st.days.includes(today)) st.days.push(today);
  });
  return first;
}
export const isDone = (key) => !!state.done[key];

/** Keep the best score only. game: "bezier/3", "color-match", "harmony" */
export function score(game, points) {
  const improved = points > (state.best[game] || 0);
  if (improved) set((st) => { st.best[game] = points; });
  return improved;
}
export const bezierPoints = () => Object.entries(state.best).reduce((n, [k, v]) => n + (k.startsWith("bezier/") ? v : 0), 0);

export function lessonProgress(m, l) {
  const steps = l.steps || [];
  return steps.length ? steps.filter((x) => isDone(`${m.id}/${l.id}/${x.id}`)).length / steps.length : 0;
}
export function moduleProgress(m) {
  const open = (m.lessons || []).filter((l) => l.steps?.length);
  return open.length ? open.reduce((n, l) => n + lessonProgress(m, l), 0) / open.length : 0;
}
/** "soon" = no curriculum yet, "locked" = finish the previous lesson first */
export function lessonState(m, l) {
  if (!l.steps?.length) return "soon";
  const i = m.lessons.indexOf(l);
  if (i > 0 && lessonProgress(m, m.lessons[i - 1]) < 1) return "locked";
  return lessonProgress(m, l) === 1 ? "done" : "open";
}
/** The next unfinished step anywhere, for "Continue" buttons. */
export function nextUp() {
  for (const m of MODULES) for (const l of m.lessons || []) {
    if (lessonState(m, l) !== "open") continue;
    const step = l.steps.find((x) => !isDone(`${m.id}/${l.id}/${x.id}`));
    return { module: m, lesson: l, step, href: `#/m/${m.id}/${l.id}/${step.id}` };
  }
  return null;
}

const STEP_XP = { read: 40, drill: 60, transfer: 50, check: 40, reflect: 20 };
export const xp = () => Object.keys(state.done).reduce((n, k) => n + (k.includes("/about/") ? 10 : STEP_XP[k.split("/")[2]] || 0), 0) + Math.round(bezierPoints() / 10);

/** Days Monday..Sunday of this week, plus the current run of consecutive days. */
export function streak(now = new Date()) {
  const has = (d) => state.days.includes(dayKey(d));
  const back = (n) => new Date(now.getFullYear(), now.getMonth(), now.getDate() - n);
  const monday = (now.getDay() + 6) % 7;
  const week = Array.from({ length: 7 }, (_, i) => ({ done: has(back(monday - i)), today: i === monday, future: i > monday }));
  let run = 0;
  for (let n = has(now) ? 0 : 1; has(back(n)); n++) run++;
  return { week, run };
}

export function badges() {
  const lv = (n) => (state.best["bezier/" + n] || 0) > 0;
  const all = (a, b) => Array.from({ length: b - a + 1 }, (_, i) => a + i).every(lv);
  return [
    { id: "first", icon: "pen", name: "First path", how: "Finish Bézier level 1", got: lv(1) },
    { id: "straight", icon: "target", name: "Straight shooter", how: "Finish Bézier levels 1 to 5", got: all(1, 5) },
    { id: "curves", icon: "undo", name: "Curve control", how: "Finish Bézier levels 6 to 8", got: all(6, 8) },
    { id: "tracer", icon: "letter", name: "Tracer", how: "Finish Bézier levels 9 and 10", got: all(9, 10) },
    { id: "economy", icon: "star", name: "Node economy", how: "Score 95 or more on any Bézier level", got: Object.entries(state.best).some(([k, v]) => k.startsWith("bezier/") && v >= 95) },
    { id: "eye", icon: "eye", name: "Sharp eye", how: "Score 800 or more in Color Match", got: (state.best["color-match"] || 0) >= 800 },
    { id: "harmony", icon: "wheel", name: "In harmony", how: "Finish all Harmony Schemes stages", got: (state.best.harmony || 0) > 0 },
    { id: "check", icon: "check", name: "Clean check", how: "Answer a whole self check right first time", got: Object.values(state.quiz).some((q) => q.total && q.right === q.total) },
  ];
}
