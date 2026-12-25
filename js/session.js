// Who is using the app: an account, a guest, or nobody. Also the steps in between: a code, or a new password.
import { db, ask, must, HOME, explain, offline, reason } from "./cloud.js";
import { get, set, open, close, peek, forget, unsent, wipe, slotId, progress, GUEST } from "./store.js";
import { sync, start, flush, refresh } from "./sync.js";
import { merge, isEmpty } from "./sync-core.js";

const RESET = "vgraphiqlive:reset", NEXT = "vgraphiqlive:next", SEEN = "vgraphiqlive:seen", LAST = "vgraphiqlive:last";
let step = null; // null, or "code" while a two-factor code is still needed
export const needsCode = () => step === "code";
export const needsPassword = () => !needsCode() && !!get().user?.id && sessionStorage.getItem(RESET) === get().user.id;
export const isGuest = () => !!get().user?.guest;
export const knownBrowser = () => !!localStorage.getItem(SEEN);

let notice = "";
export const hasNotice = () => !!notice;
/** A message for the login screen, shown once. */
export const takeNotice = () => { const n = notice; notice = ""; return n; };

export const remember = (hash) => sessionStorage.setItem(NEXT, hash);
/** Back to where the gate stopped the learner, else home. Only ever an in-app route. */
export function goNext() {
  const next = sessionStorage.getItem(NEXT);
  sessionStorage.removeItem(NEXT);
  const to = next && /^#\/(?!(login|register|forgot|code|reset)(\/|$))/.test(next) ? next : "#/";
  if (location.hash === to) dispatchEvent(new Event("hashchange"));
  else location.hash = to;
}
const show = (hash) => { if (location.hash === hash) dispatchEvent(new Event("hashchange")); else location.replace(hash); };

/** Remove the last account's cached copy from this browser. Work the server never got is kept, unless they logged out themselves. */
function clearLast(always) {
  const last = localStorage.getItem(LAST);
  localStorage.removeItem(LAST);
  if (last && (always || !unsent(last))) forget(last);
}
const storedUser = () => { try { return JSON.parse(localStorage.getItem("vgraphiqlive:auth")).user.id; } catch { return null; } };

/** After any sign-in: ask for the code if one is due, otherwise open the account. */
async function enter() {
  const { session } = await ask(db.auth.getSession());
  if (!session) return false;
  const factor = (await ask(db.auth.getUser())).user.factors?.some((f) => f.status === "verified");
  const aal = (await ask(db.auth.mfa.getAuthenticatorAssuranceLevel())).currentLevel;
  if (factor && aal !== "aal2") { step = "code"; clearLast(); return true; }
  step = null;
  localStorage.setItem(SEEN, "1");
  localStorage.setItem(LAST, session.user.id);
  try { await start(session.user.id); } catch (e) { close(false); throw e; }
  return true;
}

/** Links from emails and Google come back as ?code= or an error, in the query or in the hash. */
async function fromLink() {
  const query = new URLSearchParams(location.search), hash = new URLSearchParams(location.hash.startsWith("#/") ? "" : location.hash.slice(1));
  const code = query.get("code"), problem = query.get("error_code") || hash.get("error_code") || query.get("error") || hash.get("error"), message = query.get("message") || hash.get("message");
  if (!code && !problem && !message) return;
  history.replaceState(null, "", location.pathname + (location.hash.startsWith("#/") ? location.hash : "#/"));
  if (code) {
    const { data, error } = await db.auth.exchangeCodeForSession(code);
    if (!error) { if (data.redirectType === "recovery") sessionStorage.setItem(RESET, data.user.id); return; }
    notice = offline(error) ? explain(error) : "Log in to continue. If you were resetting your password, open the link in the browser you asked from.";
  } else if (message) notice = "Link accepted. If you are changing your email, open the link in your other inbox too.";
  else notice = "That link has expired or was already used. Log in, or ask for a new one.";
}

export async function boot() {
  await fromLink();
  db.auth.onAuthStateChange((event, session) => {
    // the client holds a lock while this runs, so anything that calls it back has to wait a tick
    if (event === "SIGNED_OUT") setTimeout(() => { if (slotId() && slotId() !== GUEST || step) ended(""); });
    // another tab logged in as someone else
    if (event === "SIGNED_IN" && slotId() && slotId() !== GUEST && session.user.id !== slotId()) location.reload();
    if (event === "USER_UPDATED") setTimeout(() => refresh().catch(() => {}));
  });
  sync.addEventListener("lost", ({ detail }) => { if (detail === "mfa_required") askCode(); else ended("You were signed out on this device. Log in again."); });
  try {
    if (await enter()) return;
  } catch (e) {
    const last = localStorage.getItem(LAST);
    if (offline(e) && last && last === storedUser() && peek(last).user) return void open(last); // no server: carry on with the saved copy
    if (offline(e)) throw e;
    if (reason(e) === "mfa_required") return askCode();
    await db.auth.signOut({ scope: "local" });
    close(false);
    notice = explain(e);
  }
  clearLast(); // nobody is logged in here any more
  if (peek(GUEST).user) open(GUEST);
}

/** The session is gone, so its cached copy goes too. */
function ended(message) {
  step = null;
  notice ||= message;
  close(false);
  clearLast();
  sessionStorage.removeItem(RESET);
  db.auth.signOut({ scope: "local" }).catch(() => {});
  show("#/login");
}
function askCode() { step = "code"; close(false); show("#/code"); }

export async function logIn(email, password) { await ask(db.auth.signInWithPassword({ email, password })); await enter(); }
export async function withGoogle() { await ask(db.auth.signInWithOAuth({ provider: "google", options: { redirectTo: HOME } })); }
/** True when the account is ready now, false when the email has to be confirmed first. */
export async function register(name, email, password) {
  const { session } = await ask(db.auth.signUp({ email, password, options: { data: { name }, emailRedirectTo: HOME } }));
  localStorage.setItem(SEEN, "1");
  if (session) await enter();
  return !!session;
}
export const resend = (email) => ask(db.auth.resend({ type: "signup", email, options: { emailRedirectTo: HOME } }));
export const sendReset = (email) => ask(db.auth.resetPasswordForEmail(email, { redirectTo: HOME }));
export async function enterCode(code) {
  const { totp } = await ask(db.auth.mfa.listFactors());
  await ask(db.auth.mfa.challengeAndVerify({ factorId: totp[0].id, code }));
  await enter();
}
export async function finishReset(password) {
  await ask(db.auth.updateUser({ password }));
  sessionStorage.removeItem(RESET);
  await ask(db.auth.signOut({ scope: "others" }));
}

export function beGuest() {
  close(false);
  open(GUEST);
  set((st) => { st.user = { name: "Guest", role: "Student", bio: "", guest: true }; });
}
/** Unsent work is worth a question. Returns false when the learner should decide. */
export async function logOut(anyway) {
  if (isGuest()) { set((st) => { st.user = null; }); close(false); return true; }
  if (get().user) try { await flush(); } catch (e) { if (!anyway && reason(e) !== "session_ended") return false; }
  step = null;
  sessionStorage.removeItem(RESET);
  close(true);
  clearLast(true);
  await db.auth.signOut({ scope: "local" });
  return true;
}

/** Work done as a guest on this browser, if any. */
export const guestWork = () => { const g = progress(peek(GUEST)); return isGuest() || isEmpty(g) ? null : g; };
export function takeGuestWork() { const g = guestWork(); if (g) set((st) => Object.assign(st, merge(g, progress(st)))); forget(GUEST); }
export const dropGuestWork = () => forget(GUEST);

const BUCKET = "submissions";
async function removeFiles() {
  const id = slotId(), files = await ask(db.storage.from(BUCKET).list(id, { limit: 100 }));
  if (files.length) await ask(db.storage.from(BUCKET).remove(files.map((f) => `${id}/${f.name}`)));
  await ask(db.from("submissions").delete().eq("user_id", id));
}
export async function eraseProgress() {
  if (!isGuest()) { await removeFiles(); await ask(db.rpc("erase_progress")); }
  wipe();
}
export async function deleteAccount() {
  await removeFiles();
  await ask(db.rpc("delete_account"));
  step = null;
  close(true);
  clearLast(true);
  notice = "Your account and everything in it was deleted.";
  await db.auth.signOut({ scope: "local" }).catch(() => {});
}

const current = async (lesson) => (await ask(db.from("submissions").select("id,path").eq("user_id", slotId()).eq("lesson", lesson)))[0];
/** Hand in a file. It uploads beside the current one, then the database swaps them in one step. */
export async function handIn(lesson, file) {
  const files = db.storage.from(BUCKET), was = await current(lesson);
  const path = `${slotId()}/${lesson.replace("/", "-")}-${was?.path.endsWith("-0") ? 1 : 0}`;
  await files.remove([path]); // left over if an earlier try stopped halfway
  await ask(files.upload(path, file, { contentType: "application/octet-stream" }));
  const p_filename = file.name.replace(/[\p{C}/\\]/gu, "").slice(-200);
  try { await ask(db.rpc("hand_in", { p_lesson: lesson, p_path: path, p_filename, p_size: file.size })); }
  catch (e) { if ((await current(lesson))?.path !== path) { await files.remove([path]); throw e; } } // the answer may be lost after the swap worked
  if (was) await files.remove([was.path]);
  await refresh();
}
export async function takeBack(lesson) {
  const { id, path } = get().files[lesson];
  await must(db.from("submissions").delete().eq("id", id));
  await db.storage.from(BUCKET).remove([path]);
  await refresh();
}
/** Always saved as a file, never opened: a hand-in can hold anything. */
export async function download(path, name) {
  const blob = await ask(db.storage.from(BUCKET).download(path));
  const url = URL.createObjectURL(new Blob([blob], { type: "application/octet-stream" })), a = document.createElement("a");
  a.href = url; a.download = name; a.hidden = true;
  document.body.append(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 10000);
}
