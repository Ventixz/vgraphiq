// Account security and privacy preferences, as a demo: there is no server, so nothing here protects a real account.
// Passwords and codes are checked in place and never stored, not even hashed. Only dates and choices are saved.
import { h, icon, toast } from "../ui.js";
import { get, set } from "../store.js";
import { fieldBox, submitChecks, formActions } from "./auth.js";

const demo = () => get().user.demo || {};
const save = (patch) => set((st) => { st.user = { ...st.user, demo: { ...st.user.demo, ...patch } }; });
const day = (t) => new Date(t).toLocaleDateString("en", { day: "numeric", month: "long", year: "numeric" });

const BACKUP = ["DEMO-4821", "DEMO-7093", "DEMO-1566", "DEMO-9340"];
// id, device, place, days ago, time
const SAMPLES = [
  ["phone", "Chrome on Android", "Quezon City", 1, 20, 42],
  ["lab", "Edge on Windows", "Makati", 3, 9, 15],
  ["tablet", "Safari on iPad", "Cebu City", 8, 16, 30],
];
const PRIVACY = [
  ["profile", "Profile visibility", "Classmates can see your name and photo.", "user"],
  ["activity", "Learning activity visibility", "Classmates can see your progress and badges.", "eye"],
  ["personal", "Personal information", "Your instructor can see your email and bio.", "lock"],
];

const find = (list, ua) => list.find(([re]) => re.test(ua))?.[1];
export const deviceName = (ua) => {
  const browser = find([[/Edg/, "Edge"], [/OPR/, "Opera"], [/Firefox|FxiOS/, "Firefox"], [/Chrome|CriOS/, "Chrome"], [/Safari/, "Safari"]], ua) || "Browser";
  const os = find([[/Android/, "Android"], [/iPhone/, "iPhone"], [/iPad/, "iPad"], [/Windows/, "Windows"], [/CrOS/, "ChromeOS"], [/Mac/, "Mac"], [/Linux/, "Linux"]], ua);
  return os ? `${browser} on ${os}` : browser;
};

/** A row whose Manage button opens its controls underneath. `body(close)` is built fresh each time it opens. */
function row(id, ic, title, status, body) {
  const state = h("span", { class: "small muted" });
  const box = h("div", { id, class: "st-manage", hidden: true });
  const btn = h("button", { class: "btn sm", type: "button", "aria-controls": id, onclick: () => show(box.hidden) });
  const sync = () => { state.textContent = status(); };
  const show = (open) => {
    box.hidden = !open;
    btn.setAttribute("aria-expanded", String(open));
    btn.replaceChildren(open ? "Close" : "Manage", h("span", { class: "sr" }, ` ${title.toLowerCase()}`));
    box.replaceChildren(...(open ? [body({ sync, close: () => { show(false); btn.focus(); } })] : []));
    sync();
  };
  show(false);
  return h("div", { class: "st-item" },
    h("div", { class: "st-row is-static" }, icon(ic), h("span", { class: "st-row-text" }, h("span", { class: "st-row-title" }, title), state), btn),
    box);
}

function passwordForm({ close }) {
  const opts = { type: "password", autocomplete: "new-password" }; // "new-password" stops the browser filling in a real one
  const now = fieldBox("st-pw-now", "Current password", (v) => (v ? "" : "Enter a current password. Any made-up text works."), opts);
  const next = fieldBox("st-pw-new", "New password", (v) => ([...v].length < 8 ? "Use 8 characters or more." : v === now.input.value ? "Choose one that differs from the current password." : ""), opts);
  const again = fieldBox("st-pw-again", "Confirm new password", (v) => (v && v === next.input.value ? "" : "The two new passwords don't match."), opts);
  const fields = [now, next, again];
  return h("form", {
    class: "st-form", novalidate: true,
    onsubmit: (e) => {
      e.preventDefault();
      if (!submitChecks(fields)) return;
      fields.forEach((f) => { f.input.value = ""; });
      save({ passwordAt: Date.now() });
      close();
      toast("Demo password changed", "check");
    },
  },
    h("p", { class: "st-note" }, "Make up a password for this demo. Don't type a real one."),
    fields.map((f) => f.el),
    h("div", { class: "st-actions" }, h("button", { class: "btn quiet", type: "button", onclick: close }, "Cancel"), h("button", { class: "btn primary", type: "submit" }, "Change password")));
}

function twoFactor({ close }) {
  if (demo().twoFactorAt) {
    return h("div", { class: "st-form" },
      h("p", null, "Sample backup codes, for when you don't have your phone:"),
      h("ul", { class: "st-codes num" }, BACKUP.map((c) => h("li", null, c))),
      h("div", { class: "st-actions" }, h("button", {
        class: "btn", type: "button",
        onclick: () => { save({ twoFactorAt: null }); close(); toast("Two-factor authentication is off (demo)", "shield"); },
      }, "Turn off")));
  }
  const code = String(crypto.getRandomValues(new Uint32Array(1))[0] % 1e6).padStart(6, "0");
  const field = fieldBox("st-2fa", "6-digit code", (v) => (v.replace(/\s/g, "") === code ? "" : "That code doesn't match. Type the one shown above."), { autocomplete: "off" });
  field.input.inputMode = "numeric";
  return h("form", {
    class: "st-form", novalidate: true,
    onsubmit: (e) => {
      e.preventDefault();
      if (!submitChecks([field])) return;
      save({ twoFactorAt: Date.now() });
      close();
      toast("Two-factor authentication is on (demo)", "shield");
    },
  },
    h("p", null, "An authenticator app on your phone would show a code like this one. Type it below to turn on the second step."),
    h("p", { class: "st-code num" }, `${code.slice(0, 3)} ${code.slice(3)}`),
    field.el,
    h("div", { class: "st-actions" }, h("button", { class: "btn quiet", type: "button", onclick: close }, "Cancel"), h("button", { class: "btn primary", type: "submit" }, "Turn on")));
}

const others = () => SAMPLES.filter(([id]) => !(demo().out || []).includes(id));

function activity({ sync }) {
  const box = h("div", { class: "st-form", tabindex: -1 });
  const change = (out, message) => { save({ out }); sync(); paint(); box.focus({ preventScroll: true }); toast(message, "check"); };
  const paint = () => {
    const list = others(), now = new Date();
    const when = (ago, hh, mm) => new Date(now.getFullYear(), now.getMonth(), now.getDate() - ago, hh, mm).toLocaleString("en", { month: "short", day: "numeric", hour: "numeric", minute: "2-digit" });
    box.replaceChildren(
      h("p", { class: "muted" }, "The first device is the one you're using. The others are samples."),
      h("ul", { class: "st-devices" },
        h("li", null, h("span", { class: "st-row-text" }, h("span", { class: "st-row-title" }, deviceName(navigator.userAgent)), h("span", { class: "small muted" }, "This device")), h("span", { class: "tag good" }, "Active now")),
        list.map(([id, name, place, ...t]) => h("li", null,
          h("span", { class: "st-row-text" }, h("span", { class: "st-row-title" }, name), h("span", { class: "small muted" }, `${place}, ${when(...t)}`)),
          h("button", { class: "btn sm", type: "button", onclick: () => change([...(demo().out || []), id], `Signed out ${name} (demo)`) }, "Sign out", h("span", { class: "sr" }, ` ${name}`))))),
      h("div", { class: "st-actions" }, list.length
        ? h("button", { class: "btn", type: "button", onclick: () => change(SAMPLES.map(([id]) => id), "Signed out the other devices (demo)") }, "Sign out all other devices")
        : h("button", { class: "btn quiet", type: "button", onclick: () => change([], "Sample devices are back") }, "Bring back the samples")));
  };
  paint();
  return box;
}

export const securitySection = () => h("section", { class: "st-group", "aria-labelledby": "st-h-sec" },
  h("h2", { id: "st-h-sec", class: "st-tagged" }, "Account security", h("span", { class: "tag" }, "Demo")),
  h("p", { class: "small muted" }, "Try the controls. They don't protect a real account, and what you type is never saved or sent."),
  h("div", null,
    row("st-m-pw", "lock", "Change password", () => (demo().passwordAt ? `Last changed ${day(demo().passwordAt)}` : "Update your account password."), passwordForm),
    row("st-m-2fa", "shield", "Two-factor authentication", () => (demo().twoFactorAt ? `On since ${day(demo().twoFactorAt)}` : "Off. Add an extra layer of account protection."), twoFactor),
    row("st-m-log", "device", "Login activity", () => { const n = others().length + 1; return n === 1 ? "Signed in on this device only" : `Signed in on ${n} devices`; }, activity)));

export function privacyPrefs() {
  const saved = () => demo().privacy || {};
  const boxes = PRIVACY.map(([key]) => h("input", { type: "checkbox", class: "switch", checked: true, id: `st-p-${key}` }));
  const load = () => PRIVACY.forEach(([key], i) => { boxes[i].checked = saved()[key] !== false; });
  const actions = formActions(() => PRIVACY.some(([key], i) => boxes[i].checked !== (saved()[key] !== false)), () => { load(); actions.sync(); });
  load();
  actions.sync();
  return h("form", {
    class: "st-group", "aria-labelledby": "st-h-priv", onchange: () => actions.sync(),
    onsubmit: (e) => {
      e.preventDefault();
      if (actions.save.getAttribute("aria-disabled") === "true") return;
      save({ privacy: Object.fromEntries(PRIVACY.map(([key], i) => [key, boxes[i].checked])) });
      actions.sync();
      toast("Changes saved", "check");
    },
  },
    h("h2", { id: "st-h-priv", class: "st-tagged" }, "Privacy preferences", h("span", { class: "tag" }, "Demo")),
    h("p", { class: "small muted" }, "Your choices are saved here, but nobody else can see your profile yet."),
    h("div", null, PRIVACY.map(([, name, desc, ic], i) => h("label", { class: "st-row" }, icon(ic),
      h("span", { class: "st-row-text" }, h("span", { class: "st-row-title" }, name), h("span", { class: "small muted" }, desc)), boxes[i]))),
    h("div", { class: "st-actions" }, actions.cancel, actions.save));
}
