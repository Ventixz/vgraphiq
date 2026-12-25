// Log in and register: one view, two tabs. Switching tabs repaints in place, so the route never remounts.
// Also exports the small helpers settings and the dashboard share: avatars, validators, the field builder and Save/Cancel.
import { h, s, icon } from "../ui.js";
import { get, set } from "../store.js";
import { mark, wordmark } from "../logo.js";

// Six brand colour pairs, all from tokens. The chosen index lives in prefs.avatar.
export const AVATAR_NAMES = ["Gold", "Coral", "Peach", "Rose", "Amber", "Steel"];
const PAIRS = [["gold", "amber"], ["pink", "coral"], ["cream", "orange"], ["pink", "gold"], ["amber", "orange"], ["steel", "gold"]];

export const avatarIndex = (prefs = get().prefs) => {
  const n = Number(prefs?.avatar);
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
  return t && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(t) ? "Enter an email like name@example.com, or leave it empty." : "";
};

/** A labelled text input with its own error line. Errors show only after the first submit, then on every input. */
export function fieldBox(id, label, check, opts = {}) {
  const errId = id + "-err";
  const input = h("input", { id, class: "input", type: opts.type || "text", autocomplete: opts.autocomplete, value: opts.value ?? "", "aria-describedby": errId });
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
  f.el = h("div", { class: "au-field" }, h("label", { class: "field", for: id }, h("span", null, label), input), err);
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

/** The saved profile on this device: the signed-in user, or the one parked under prefs.lastUser at sign-out. */
export function savedProfile() {
  const p = get().user || get().prefs.lastUser;
  if (!p || typeof p.name !== "string" || !p.name.trim()) return null;
  const str = (v) => (typeof v === "string" ? v : "");
  return { name: p.name.trim(), email: str(p.email), bio: str(p.bio), role: str(p.role) || "Student", photo: p.photo, demo: p.demo };
}

/** After a successful sign-in: back to where the gate sent the learner, else home. */
export function goNext() {
  const next = sessionStorage.getItem("vgraphiq:next");
  sessionStorage.removeItem("vgraphiq:next");
  const ok = next && next.startsWith("#/") && !/^#\/(login|register)(\/|$)/.test(next);
  location.hash = ok ? next : "#/";
}

const G = [
  ["#4285F4", "M45.12 24.5c0-1.56-.14-3.06-.4-4.5H24v8.51h11.84c-.51 2.75-2.06 5.08-4.39 6.64v5.52h7.11c4.16-3.83 6.56-9.47 6.56-16.17z"],
  ["#34A853", "M24 46c5.94 0 10.92-1.97 14.56-5.33l-7.11-5.52c-1.97 1.32-4.49 2.1-7.45 2.1-5.73 0-10.58-3.87-12.31-9.07H4.34v5.7C7.96 41.07 15.4 46 24 46z"],
  ["#FBBC05", "M11.69 28.18C11.25 26.86 11 25.45 11 24s.25-2.86.69-4.18v-5.7H4.34C2.85 17.09 2 20.45 2 24c0 3.55.85 6.91 2.34 9.88l7.35-5.7z"],
  ["#EA4335", "M24 10.75c3.23 0 6.13 1.11 8.41 3.29l6.31-6.31C34.91 4.18 29.93 2 24 2 15.4 2 7.96 6.93 4.34 14.12l7.35 5.7c1.73-5.2 6.58-9.07 12.31-9.07z"],
];
const googleG = () => s("svg", { class: "au-g", viewBox: "0 0 48 48", "aria-hidden": "true" }, G.map(([fill, d]) => s("path", { fill, d })));

export default function auth(params) {
  const ind = h("span", { class: "au-ind", "aria-hidden": "true" });
  const tabLinks = [h("a", { class: "au-tab", href: "#/login" }, "Log in"), h("a", { class: "au-tab", href: "#/register" }, "Register")];
  const body = h("div", { class: "au-body" });
  const el = h("div", { class: "au" },
    h("aside", { class: "au-brand" }, mark("big"), wordmark("au-word")),
    h("div", { class: "au-main" }, h("nav", { class: "au-tabs", "aria-label": "Log in or register" }, tabLinks, ind), body));
  let tab = null;

  const paint = (t) => {
    tab = t;
    const reg = t === "register";
    tabLinks.forEach((a, i) => (i === (reg ? 1 : 0) ? a.setAttribute("aria-current", "page") : a.removeAttribute("aria-current")));
    ind.style.transform = reg ? "translateX(100%)" : "translateX(0)";
    body.replaceChildren(reg ? registerBody() : loginBody());
    el.title = reg ? "Register" : "Log in";
  };

  el.update = (p) => {
    const t = p.tab === "register" ? "register" : "login";
    if (t !== tab) paint(t);
    return true;
  };
  paint(params.tab === "register" ? "register" : "login");
  el.bare = true;
  return el;
}

function registerBody() {
  const name = fieldBox("au-name", "Full name", nameError, { autocomplete: "name" });
  const email = fieldBox("au-email", "Email (optional)", emailError, { type: "email", autocomplete: "email" });
  const fields = [name, email];
  const form = h("form", {
    class: "au-form", novalidate: true,
    onsubmit: (e) => {
      e.preventDefault();
      if (!submitChecks(fields)) return;
      const user = { name: name.input.value.trim(), email: email.input.value.trim(), bio: "", role: "Student" };
      set((st) => { st.user = user; });
      goNext();
    },
  }, name.el, email.el, h("button", { class: "btn primary lg au-submit", type: "submit" }, "Create profile"));

  return h("div", { class: "au-stack" },
    h("h1", null, "Start learning"),
    h("p", { class: "au-lede" }, "Make a profile for this browser. Your name shows on your dashboard."),
    form,
    guestButton(),
    h("p", { class: "au-or" }, h("span", null, "or")),
    googleRow(),
    foot());
}

function loginBody() {
  const p = savedProfile();
  return h("div", { class: "au-stack" },
    h("h1", null, "Welcome back"),
    h("p", { class: "au-lede" }, p ? "Pick up where you left off." : "Your progress lives in the browser you learned with."),
    p
      ? h("button", {
        class: "au-profile", type: "button",
        onclick: () => { set((st) => { st.user = p; }); goNext(); },
      }, avatar(p.name, avatarIndex(), "", p.photo), h("span", null, `Continue as ${p.name}`), icon("right"))
      : h("p", { class: "au-none" }, "No profile on this device yet."),
    !p && h("a", { class: "btn primary lg au-submit", href: "#/register" }, "Create a profile"),
    guestButton(),
    h("p", { class: "au-or" }, h("span", null, "or")),
    googleRow(),
    foot());
}

function guestButton() {
  return h("button", {
    class: "btn quiet au-guest", type: "button",
    onclick: () => { set((st) => { st.user = { name: "Guest", email: "", bio: "", role: "Student", guest: true }; }); goNext(); },
  }, "Continue as guest");
}

function googleRow() {
  return h("div", { class: "au-google" },
    h("button", {
      class: "au-gbtn", type: "button", "aria-describedby": "au-g-state",
      // marked as a guest, so logging out never replaces a real profile parked on this device
      onclick: () => { set((st) => { st.user = { name: "Alex Rivera", email: "alex.rivera@example.com", bio: "", role: "Student", guest: true }; }); goNext(); },
    }, googleG(), "Continue with Google"),
    h("p", { id: "au-g-state", class: "au-g-state" }, "Demo: opens a sample profile, not a Google account"));
}

const foot = () => h("p", { class: "au-foot" }, "Your progress is saved in this browser. No password needed.");
