// Keeps the open account's record and the database in step. Guests are never sent anywhere.
import { db, ask, must, reason } from "./cloud.js";
import { get, set, adopt, open, slotId, progress, synced, onChange, GUEST } from "./store.js";
import { diff, merge, isEmpty } from "./sync-core.js";

export const sync = new EventTarget(); // "status" when the saved state changes, "lost" when the session is no longer accepted
let status = "saved", timer = 0, running = null;
export const saved = () => status;
const say = (next) => { if (next !== status) { status = next; sync.dispatchEvent(new Event("status")); } };
const online = () => slotId() && slotId() !== GUEST;
const later = (ms) => { clearTimeout(timer); timer = setTimeout(() => flush().catch(() => {}), ms); };

onChange(() => { if (online() && !isEmpty(diff(progress(), synced()))) { say("saving"); later(800); } });
globalThis.addEventListener?.("online", () => { if (online()) later(0); });
globalThis.document?.addEventListener("visibilitychange", () => { if (document.hidden && online() && status !== "saved") flush().catch(() => {}); });

async function round() {
  const who = slotId(), sent = structuredClone(progress());
  const remote = await ask(db.rpc("sync_progress", { p: { ...diff(sent, synced()), user: who } }));
  if (slotId() !== who) return; // someone else logged in while this was on its way
  adopt(merge(remote, diff(progress(), sent)), remote);
}
/** Send what changed and take what other devices added. Resolves when everything is saved, or throws. */
export function flush() {
  if (!online()) return Promise.resolve();
  clearTimeout(timer);
  running ||= (async () => {
    try {
      do await round(); while (online() && !isEmpty(diff(progress(), synced())) && tries++ < 3);
      say("saved");
    } catch (e) {
      const why = reason(e);
      if (why === "other_account") return location.reload();
      if (why === "session_ended" || why === "mfa_required") sync.dispatchEvent(new CustomEvent("lost", { detail: why }));
      else if (online()) { say("offline"); later(15000); }
      throw e;
    } finally { running = null; tries = 0; }
  })();
  return running;
}
let tries = 0;

const toUser = (p, account) => ({
  id: p.id, name: p.name, role: p.role, bio: p.bio, avatar: p.avatar, photo: p.photo || undefined, notify: p.notify, seenAt: Date.parse(p.seen_at),
  privacy: { profile: p.show_profile, activity: p.show_activity, personal: p.show_personal },
  className: p.classes?.name, inClass: !!p.class_id,
  email: account.email, newEmail: account.new_email, hasPassword: (account.identities || []).some((i) => i.provider === "email"),
});
const toFile = (s) => ({ id: s.id, path: s.path, name: s.filename, size: s.size, at: Date.parse(s.created_at), feedback: s.feedback, reviewedAt: s.reviewed_at && Date.parse(s.reviewed_at) });

/** Read the profile and hand-ins again. */
export async function refresh() {
  const id = slotId();
  if (!online()) return;
  const [account, p, files] = await Promise.all([
    ask(db.auth.getSession()).then((d) => d.session.user),
    ask(db.from("profiles").select("*, classes!class_id(name)").eq("id", id).single()),
    ask(db.from("submissions").select("*").eq("user_id", id)),
  ]);
  if (slotId() === id) adopt({ user: toUser(p, account), files: Object.fromEntries(files.map((f) => [f.lesson, toFile(f)])) }, synced());
}

/** Open an account. With a cached record the app can start at once and catch up; without one it has to wait. */
export async function start(id) {
  const cached = open(id);
  const loaded = Promise.all([refresh(), flush()]);
  if (!cached) return loaded;
  const wait = new Promise((done) => setTimeout(done, 3000));
  return Promise.race([wait, loaded.catch((e) => { if (["session_ended", "mfa_required"].includes(reason(e))) throw e; })]);
}

const COLUMN = { seenAt: "seen_at", name: "name", role: "role", bio: "bio", avatar: "avatar", photo: "photo", notify: "notify" };
/** Save profile fields. For an account the database goes first, so "saved" is never claimed too early. */
export async function saveUser(patch) {
  const id = slotId();
  if (online()) {
    const row = {};
    for (const [k, v] of Object.entries(patch)) {
      if (k === "privacy") for (const [p, on] of Object.entries(v)) row[`show_${p}`] = on;
      else row[COLUMN[k]] = k === "seenAt" ? new Date(v).toISOString() : v ?? null;
    }
    try { await must(db.from("profiles").update(row).eq("id", id)); } catch (e) { if (reason(e) === "session_ended") later(0); throw e; }
    if (slotId() !== id) return;
  }
  set((st) => { st.user = { ...get().user, ...patch }; });
}
