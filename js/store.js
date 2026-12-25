// One local record of the learner. Every percentage, lock, badge and streak in the app is derived from it.
import { MODULES } from "./content/index.js";

const KEY = "vgraphiq:v1";
const blank = () => ({ user: null, done: {}, best: {}, quiz: {}, notes: {}, files: {}, days: [], prefs: {} });
const isObj = (v) => v && typeof v === "object" && !Array.isArray(v);

const num = Number.isFinite, text = (v) => typeof v === "string";
const VALID = { done: num, best: num, notes: text, prefs: () => true, quiz: (v) => isObj(v) && num(v.right) && num(v.total), files: (v) => isObj(v) && text(v.name) && num(v.size) };

const PHOTO = /^data:image\/jpeg;base64,[A-Za-z0-9+/=]+$/;
/** The name is required; a damaged photo or demo record is dropped and the rest of the profile kept. */
function cleanUser(u) {
  if (!isObj(u) || !text(u.name)) return null;
  const { photo, demo, ...out } = u;
  if (text(photo) && PHOTO.test(photo)) out.photo = photo;
  if (isObj(demo)) out.demo = { passwordAt: num(demo.passwordAt) ? demo.passwordAt : null, twoFactorAt: num(demo.twoFactorAt) ? demo.twoFactorAt : null, out: Array.isArray(demo.out) ? demo.out : [], privacy: isObj(demo.privacy) ? demo.privacy : {} };
  return out;
}

/** Accept only the shape we wrote; anything else in storage falls back to a blank record. */
export function clean(raw) {
  const out = blank();
  if (!isObj(raw)) return out;
  out.user = cleanUser(raw.user);
  for (const [k, ok] of Object.entries(VALID)) if (isObj(raw[k])) out[k] = Object.fromEntries(Object.entries(raw[k]).filter(([, v]) => ok(v)));
  if (out.prefs.lastUser) out.prefs.lastUser = cleanUser(out.prefs.lastUser);
  if (Array.isArray(raw.days)) out.days = raw.days.filter((d) => /^\d{4}-\d\d-\d\d$/.test(d));
  return out;
}

let state;
try { state = clean(JSON.parse(localStorage.getItem(KEY))); } catch { state = blank(); }

/** Close the profile but keep it on this device. A guest is never parked, so logging out as a guest keeps the real one. */
export const logOut = () => set((st) => { if (st.user && !st.user.guest) st.prefs.lastUser = st.user; st.user = null; });
export const get = () => state;
/** Returns false when the browser refused to save, for example because storage is full. */
export function set(change) {
  change(state);
  try { localStorage.setItem(KEY, JSON.stringify(state)); return true; } catch { return false; /* the session still works, it just won't persist */ }
}
export function wipe() { state = blank(); set(() => {}); }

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
