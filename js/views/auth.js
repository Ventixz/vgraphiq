// Everything before the app opens: log in, register, forgotten password, two-factor code, new password.
// One view; moving between them repaints in place, so the route never remounts.
// Also exports the small helpers settings and the dashboard share: avatars, validators, the field builder and Save/Cancel.
import { h, s, icon, toast, busy } from "../ui.js";
import { get } from "../store.js";
import { explain, google } from "../cloud.js";
import { logIn, register, resend, sendReset, enterCode, finishReset, withGoogle, beGuest, logOut, goNext, takeNotice, needsPassword } from "../session.js";
import { mark, wordmark } from "../logo.js";

// Six brand colour pairs, all from tokens. The chosen index is saved with the profile.
export const AVATAR_NAMES = ["Gold", "Coral", "Peach", "Rose", "Amber", "Steel"];
const PAIRS = [["gold", "amber"], ["pink", "coral"], ["cream", "orange"], ["pink", "gold"], ["amber", "orange"], ["steel", "gold"]];

export const avatarIndex = (u = get().user) => {
  const n = Number(u?.avatar);
  return Number.isInteger(n) && n >= 0 && n < PAIRS.length ? n : 0;
};
export const avatarStyle = (i) => ({ "--a": `var(--${PAIRS[i][0]})`, "--b": `var(--${PAIRS[i][1]})` });
export const initials = (name) => [...String(name || "").trim().split(/\s+/).filter(Boolean).slice(0, 2)].map((w) => [...w][0].toUpperCase()).join("") || "?";
export const avatar = (name, index = avatarIndex(), cls = "", photo = get().user?.photo) =>
  h("span", { class: "au-av " + cls, style: avatarStyle(index), "aria-hidden": "true" }, photo ? h("img", { src: photo, alt: "" }) : initials(name));

export const nameError = (v) => {
  const t = v.trim();
  return !t ? "Enter your full name." : [...t].length > 60 ? "Keep your name to 60 characters or fewer." : "";
};
export const emailError = (v) => {
  const t = v.trim();
  return t && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(t) ? "Enter an email like name@example.com." : t ? "" : "Enter your email address.";
};
export const MIN_PASSWORD = 10;
export const passwordError = (v) => ([...v].length < MIN_PASSWORD ? `Use ${MIN_PASSWORD} characters or more.` : new TextEncoder().encode(v).length > 72 ? "Use a shorter password, 72 characters at most." : "");

/** A labelled text input with its own error line. Errors show only after the first submit, then on every input. */
export function fieldBox(id, label, check, opts = {}) {
  const errId = id + "-err", hintId = id + "-hint";
  const input = h("input", { id, class: "input", type: opts.type || "text", autocomplete: opts.autocomplete, value: opts.value ?? "", inputmode: opts.inputmode, "aria-describedby": opts.hint ? `${hintId} ${errId}` : errId });
  const err = h("p", { class: "err", id: errId });
  const f = {
    input, touched: false,
    check() {
      const e = check(input.value);
      err.textContent = e;
      input.setAttribute("aria-invalid", e ? "true" : "false");
      return !e;
    },
    clear() { f.touched = false; err.textContent = ""; input.setAttribute("aria-invalid", "false"); },
  };
  input.addEventListener("input", () => { if (f.touched) f.check(); });
  f.el = h("div", { class: "au-field" }, h("label", { class: "field", for: id }, h("span", null, label), input), opts.hint ? h("p", { id: hintId, class: "small muted au-hint" }, opts.hint) : null, err);
  return f;
}

/** Submit-time validation: marks every field touched, returns true when all pass, and focuses the first bad one. */
export function submitChecks(fields) {
  fields.forEach((f) => { f.touched = true; });
  let first = null;
  for (const f of fields) if (!f.check()) first ||= f.input;
  first?.focus();
  return !first;
}

/** Save and Cancel for a small form. `dirty` compares against the store, so a saved value becomes the new baseline. */
export function formActions(dirty, onCancel) {
  const save = h("button", { class: "btn primary", type: "submit", "aria-disabled": "true" }, "Save changes");
  const cancel = h("button", { class: "btn quiet", type: "button", onclick: onCancel }, "Cancel");
  return { save, cancel, sync: () => save.setAttribute("aria-disabled", dirty() ? "false" : "true") };
}

const G = [
  ["#4285F4", "M45.12 24.5c0-1.56-.14-3.06-.4-4.5H24v8.51h11.84c-.51 2.75-2.06 5.08-4.39 6.64v5.52h7.11c4.16-3.83 6.56-9.47 6.56-16.17z"],
  ["#34A853", "M24 46c5.94 0 10.92-1.97 14.56-5.33l-7.11-5.52c-1.97 1.32-4.49 2.1-7.45 2.1-5.73 0-10.58-3.87-12.31-9.07H4.34v5.7C7.96 41.07 15.4 46 24 46z"],
  ["#FBBC05", "M11.69 28.18C11.25 26.86 11 25.45 11 24s.25-2.86.69-4.18v-5.7H4.34C2.85 17.09 2 20.45 2 24c0 3.55.85 6.91 2.34 9.88l7.35-5.7z"],
  ["#EA4335", "M24 10.75c3.23 0 6.13 1.11 8.41 3.29l6.31-6.31C34.91 4.18 29.93 2 24 2 15.4 2 7.96 6.93 4.34 14.12l7.35 5.7c1.73-5.2 6.58-9.07 12.31-9.07z"],
];
const googleG = () => s("svg", { class: "au-g", viewBox: "0 0 48 48", "aria-hidden": "true" }, G.map(([fill, d]) => s("path", { fill, d })));

const VIEWS = { login: loginBody, register: registerBody, forgot: forgotBody, code: codeBody, reset: resetBody };
const TITLES = { login: "Log in", register: "Register", forgot: "Reset your password", code: "Two-factor code", reset: "New password" };

export default function auth(params) {
  const ind = h("span", { class: "au-ind", "aria-hidden": "true" });
  const tabLinks = [h("a", { class: "au-tab", href: "#/login" }, "Log in"), h("a", { class: "au-tab", href: "#/register" }, "Register")];
  const tabs = h("nav", { class: "au-tabs", "aria-label": "Log in or register" }, tabLinks, ind);
  const body = h("div", { class: "au-body" });
  const el = h("div", { class: "au" },
    h("aside", { class: "au-brand" }, mark("big"), wordmark("au-word")),
    h("div", { class: "au-main" }, tabs, body));
  let tab = null;

  const paint = (t) => {
    tab = t;
    const at = ["login", "register"].indexOf(t);
    tabs.hidden = at < 0;
    tabLinks.forEach((a, i) => (i === at ? a.setAttribute("aria-current", "page") : a.removeAttribute("aria-current")));
    ind.style.transform = at === 1 ? "translateX(100%)" : "translateX(0)";
    body.replaceChildren(VIEWS[t]((next) => { body.replaceChildren(next); next.querySelector("h1")?.focus(); }));
    el.title = TITLES[t];
  };
  el.update = (p) => { if (p.tab !== tab || takeable()) paint(p.tab); return true; };
  paint(params.tab);
  el.bare = true;
  return el;
}

let pending = "";
/** A notice that arrived while this view was already open. */
const takeable = () => { pending = takeNotice(); return !!pending; };
const noticeLine = () => { const n = pending || takeNotice(); pending = ""; return n ? h("p", { class: "au-none", role: "status" }, n) : null; };
const title = (text) => h("h1", { tabindex: -1 }, text);

/** A form with one submit button and one line for what went wrong on the server. */
function serverForm(fields, label, work) {
  const btn = h("button", { class: "btn primary lg au-submit", type: "submit" }, label);
  const err = h("p", { class: "err", role: "alert" });
  return h("form", {
    class: "au-form", novalidate: true,
    onsubmit: (e) => {
      e.preventDefault();
      err.textContent = "";
      if (submitChecks(fields)) busy(btn, work, (x) => { err.textContent = explain(x); });
    },
  }, fields.map((f) => f.el), err, btn);
}

function registerBody(swap) {
  const name = fieldBox("au-name", "Full name", nameError, { autocomplete: "name" });
  const email = fieldBox("au-email", "Email", emailError, { type: "email", autocomplete: "email" });
  const pass = fieldBox("au-pass", "Password", passwordError, { type: "password", autocomplete: "new-password", hint: `${MIN_PASSWORD} characters or more.` });
  const form = serverForm([name, email, pass], "Create account", async () => {
    const to = email.input.value.trim();
    if (await register(name.input.value.trim(), to, pass.input.value)) goNext();
    else swap(checkEmail(to));
  });
  return h("div", { class: "au-stack" }, title("Start learning"),
    h("p", { class: "au-lede" }, "Your progress follows you to any device."),
    form, orRow());
}

function checkEmail(to) {
  const again = h("button", { class: "btn", type: "button", onclick: () => busy(again, async () => { await resend(to); toast("Sent again", "check"); }, (e) => toast(explain(e), "info")) }, "Send it again");
  return h("div", { class: "au-stack" }, title("Check your email"),
    h("p", null, "We sent a link to ", h("strong", null, to), ". Open it to finish creating your account."),
    h("p", { class: "small muted" }, "Nothing after a few minutes? Check your spam folder. If you already have an account with this email, log in instead."),
    h("div", { class: "row" }, again, h("a", { class: "btn quiet", href: "#/login" }, "Log in")));
}

function loginBody() {
  const email = fieldBox("au-email", "Email", emailError, { type: "email", autocomplete: "username" });
  const pass = fieldBox("au-pass", "Password", (v) => (v ? "" : "Enter your password."), { type: "password", autocomplete: "current-password" });
  return h("div", { class: "au-stack" }, title("Welcome back"), noticeLine(),
    serverForm([email, pass], "Log in", async () => { await logIn(email.input.value.trim(), pass.input.value); goNext(); }),
    h("a", { class: "au-link", href: "#/forgot" }, "Forgot your password?"),
    orRow());
}

function forgotBody(swap) {
  const email = fieldBox("au-email", "Email", emailError, { type: "email", autocomplete: "username" });
  return h("div", { class: "au-stack" }, title("Reset your password"),
    h("p", { class: "au-lede" }, "We'll email you a link. Open it in this browser."),
    serverForm([email], "Email me a link", async () => {
      const to = email.input.value.trim();
      await sendReset(to);
      swap(h("div", { class: "au-stack" }, title("Check your email"),
        h("p", null, "If ", h("strong", null, to), " has an account, a link is on its way. Open it in this browser."),
        h("a", { class: "btn", href: "#/login" }, "Back to log in")));
    }),
    h("a", { class: "au-link", href: "#/login" }, "Back to log in"));
}

function codeBody() {
  const code = fieldBox("au-code", "6-digit code", (v) => (/^\d{6}$/.test(v.replace(/\s/g, "")) ? "" : "Type the 6 digits from your app."), { autocomplete: "one-time-code", inputmode: "numeric" });
  return h("div", { class: "au-stack" }, title("Enter your code"),
    h("p", { class: "au-lede" }, "Open your authenticator app and type the code for VGRAPHIQ."),
    serverForm([code], "Continue", async () => { await enterCode(code.input.value.replace(/\s/g, "")); needsPassword() ? location.replace("#/reset") : goNext(); }),
    h("button", { class: "au-link", type: "button", onclick: async () => { await logOut(true); location.replace("#/login"); } }, "Use a different account"));
}

function resetBody() {
  const pass = fieldBox("au-pass", "New password", passwordError, { type: "password", autocomplete: "new-password", hint: `${MIN_PASSWORD} characters or more.` });
  return h("div", { class: "au-stack" }, title("Choose a new password"),
    h("p", { class: "au-lede" }, "Your other devices will be signed out."),
    serverForm([pass], "Save password", async () => { await finishReset(pass.input.value); toast("Password changed", "check"); goNext(); }));
}

function orRow() {
  const btn = google && h("button", { class: "au-gbtn", type: "button", onclick: () => busy(btn, withGoogle, (e) => toast(explain(e), "info")) }, googleG(), "Continue with Google");
  return [h("p", { class: "au-or" }, h("span", null, "or")), btn,
    h("button", { class: "btn quiet au-guest", type: "button", onclick: () => { beGuest(); goNext(); } }, "Continue as guest"),
    h("p", { class: "au-foot" }, "A guest's progress stays in this browser only.")];
}
