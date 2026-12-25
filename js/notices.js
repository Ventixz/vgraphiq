// Notifications the app can really give: feedback on a hand-in, a new sign-in, a streak about to end, a badge.
// All are worked out from data the learner already has, and shown while the app is open. Nothing is emailed.
import { icon, toast } from "./ui.js";
import { get, streak, badges, onChange } from "./store.js";
import { db, ask, deviceName } from "./cloud.js";
import { saveUser } from "./sync.js";
import { isGuest } from "./session.js";
import { findModule } from "./content/index.js";

const wants = (kind) => get().user?.notify?.[kind] !== false;
export const lessonName = (key) => { const [m, l] = key.split("/"); return findModule(m)?.lessons.find((x) => x.id === l)?.short || key; };

/** Newest first: { icon, text, at, href } */
export async function notices(now = new Date()) {
  const out = [], today = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime(), { week, run } = streak(now);
  if (wants("feedback")) for (const [key, f] of Object.entries(get().files)) if (f.reviewedAt) out.push({ icon: "clipboard", text: `Your instructor commented on ${lessonName(key)}`, at: f.reviewedAt, href: `#/m/${key}/transfer` });
  if (wants("reminders") && run > 0 && !week.find((d) => d.today).done) out.push({ icon: "calendar", text: `Practice today to keep your ${run}-day run`, at: today, href: "#/modules" });
  if (wants("security") && !isGuest()) for (const s of await ask(db.rpc("my_sessions"))) {
    const at = Date.parse(s.created_at);
    if (!s.current && now - at < 30 * 864e5) out.push({ icon: "shield", text: `Signed in on ${deviceName(s.user_agent)}`, at, href: "#/settings/privacy" });
  }
  return out.sort((a, b) => b.at - a.at);
}

/** Once per visit: show what is new since last time, two at most. */
export async function announce() {
  if (!get().user || isGuest()) return;
  const since = get().user.seenAt || 0, fresh = (await notices()).filter((n) => n.at > since);
  fresh.slice(0, 2).forEach((n) => toast(n.text, n.icon));
  if (fresh.length) await saveUser({ seenAt: Date.now() });
}

let had = null;
/** Badges are earned here, so they are announced the moment it happens. */
export function watchBadges() {
  const got = () => new Set(badges().filter((b) => b.got).map((b) => b.id));
  had = got();
  onChange(() => {
    const now = got();
    if (get().user && wants("rewards")) for (const b of badges()) if (now.has(b.id) && !had.has(b.id)) toast(`Badge earned: ${b.name}`, b.icon);
    had = now;
  });
}
