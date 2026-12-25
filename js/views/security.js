// Account security and privacy for a real account. Every control here talks to the server; nothing is kept in the browser.
import { h, icon, toast, busy, load } from "../ui.js";
import { get } from "../store.js";
import { db, ask, explain, deviceName } from "../cloud.js";
import { saveUser } from "../sync.js";
import { sendReset } from "../session.js";
import { fieldBox, submitChecks, formActions, passwordError, MIN_PASSWORD } from "./auth.js";

const oops = (e) => toast(explain(e), "info");
const PRIVACY = [
  ["profile", "Profile visibility", "Classmates can see your name and photo.", "user"],
  ["activity", "Learning activity visibility", "Classmates can see your XP.", "eye"],
  ["personal", "Personal information", "Your instructor can see your email and bio.", "lock"],
];
const ago = (t) => {
  const min = Math.round((Date.now() - Date.parse(t)) / 60000);
  return min < 2 ? "just now" : min < 60 ? `${min} minutes ago` : min < 1440 ? `${Math.round(min / 60)} hours ago` : new Date(t).toLocaleDateString("en", { month: "long", day: "numeric" });
};

/** A row whose Manage button opens its controls underneath. `body({ close, say })` is built fresh each time it opens. */
function row(id, ic, title, lede, body) {
  const state = h("span", { class: "small muted" }, lede);
  const box = h("div", { id, class: "st-manage", hidden: true });
  const btn = h("button", { class: "btn sm", type: "button", "aria-controls": id, onclick: () => show(box.hidden) });
  const say = (text) => { state.textContent = text; };
  const show = (open) => {
    box.hidden = !open;
    btn.setAttribute("aria-expanded", String(open));
    btn.replaceChildren(open ? "Close" : "Manage", h("span", { class: "sr" }, ` ${title.toLowerCase()}`));
    box.replaceChildren(...(open ? [body({ say, close: () => { show(false); btn.focus(); } })] : []));
  };
  show(false);
  return { say, el: h("div", { class: "st-item" }, h("div", { class: "st-row is-static" }, icon(ic), h("span", { class: "st-row-text" }, h("span", { class: "st-row-title" }, title), state), btn), box) };
}

/** Fields, one server error line, Cancel and a submit button. */
function form(fields, label, close, work, ...before) {
  const btn = h("button", { class: "btn primary", type: "submit" }, label), err = h("p", { class: "err", role: "alert" });
  return h("form", {
    class: "st-form", novalidate: true,
    onsubmit: (e) => { e.preventDefault(); err.textContent = ""; if (submitChecks(fields)) busy(btn, work, (x) => { err.textContent = explain(x); }); },
  }, before, fields.map((f) => f.el), err,
    h("div", { class: "st-actions" }, h("button", { class: "btn quiet", type: "button", onclick: close }, "Cancel"), btn));
}

function password({ close, say }) {
  const { email, hasPassword } = get().user;
  const link = h("button", { class: "btn", type: "button", onclick: () => busy(link, async () => { await sendReset(email); toast("Check your email for the link", "check"); close(); }, oops) }, "Email me a link");
  if (!hasPassword) return h("div", { class: "st-form" }, h("p", null, "You log in with Google. To add a password, open the link we email you in this browser."), h("div", { class: "st-actions" }, link));
  const now = fieldBox("st-pw-now", "Current password", (v) => (v ? "" : "Enter your current password."), { type: "password", autocomplete: "current-password" });
  const next = fieldBox("st-pw-new", "New password", (v) => passwordError(v) || (v === now.input.value ? "Choose one that differs from the current password." : ""), { type: "password", autocomplete: "new-password", hint: `${MIN_PASSWORD} characters or more.` });
  const again = fieldBox("st-pw-again", "Confirm new password", (v) => (v && v === next.input.value ? "" : "The two new passwords don't match."), { type: "password", autocomplete: "new-password" });
  return form([now, next, again], "Change password", close, async () => {
    await ask(db.auth.updateUser({ password: next.input.value, current_password: now.input.value }));
    await ask(db.auth.signOut({ scope: "others" }));
    say("Changed just now. Your other devices were signed out.");
    close();
    toast("Password changed", "check");
  }, h("p", { class: "small muted" }, "Your other devices will be signed out. Forgot the current one? ", h("button", { class: "au-link", type: "button", onclick: () => link.click() }, "Email me a link"), "."));
}

const factorOf = async () => (await ask(db.auth.mfa.listFactors())).totp[0];
const twoFactorText = (f) => (f ? `On since ${new Date(f.created_at).toLocaleDateString("en", { month: "long", day: "numeric", year: "numeric" })}` : "Off. Add an extra layer of account protection.");

function twoFactor({ close, say }) {
  const box = h("div");
  load(box, async () => {
    const all = await ask(db.auth.mfa.listFactors());
    if (all.totp.length) return { on: all.totp[0] };
    for (const f of all.all) await ask(db.auth.mfa.unenroll({ factorId: f.id })); // left over from a setup nobody finished
    return { setup: await ask(db.auth.mfa.enroll({ factorType: "totp", issuer: "VGRAPHIQ" })) };
  }, ({ on, setup }) => {
    const code = fieldBox("st-2fa", "6-digit code", (v) => (/^\d{6}$/.test(v.replace(/\s/g, "")) ? "" : "Type the 6 digits from your app."), { autocomplete: "one-time-code", inputmode: "numeric" });
    const verify = (f) => ask(db.auth.mfa.challengeAndVerify({ factorId: f.id, code: code.input.value.replace(/\s/g, "") }));
    if (on) return form([code], "Turn off", close, async () => {
      await verify(on);
      await ask(db.auth.mfa.unenroll({ factorId: on.id }));
      await ask(db.auth.refreshSession());
      say(twoFactorText(null)); close(); toast("Two-factor authentication is off", "shield");
    }, h("p", null, "To turn it off, type the code your authenticator app shows now."));
    return form([code], "Turn on", close, async () => {
      await verify(setup);
      say(twoFactorText({ created_at: Date.now() })); close(); toast("Two-factor authentication is on", "shield");
    },
      h("p", null, "Scan this with an authenticator app, such as Google Authenticator or Authy. Then type the code it shows."),
      h("img", { class: "st-qr", src: setup.totp.qr_code, alt: "QR code for your authenticator app", width: 180, height: 180 }),
      h("p", { class: "small" }, "Can't scan? Type this key instead: ", h("strong", { class: "st-key" }, setup.totp.secret)),
      h("p", { class: "st-note" }, "Write that key down and keep it safe. If you lose your phone, it is the only way back in without help."));
  }, explain);
  return box;
}

const sessionText = (n) => (n === 1 ? "Signed in on this device only" : `Signed in on ${n} devices`);
const sessions = () => ask(db.rpc("my_sessions"));

function activity({ say }) {
  const box = h("div", { class: "st-form", tabindex: -1 });
  const draw = () => load(box, sessions, (list) => {
    say(sessionText(list.length));
    const change = (btn, work, text) => busy(btn, async () => { await work(); toast(text, "check"); await draw(); box.focus({ preventScroll: true }); }, oops);
    return [
      h("ul", { class: "st-devices" }, list.map((s) => {
        const name = deviceName(s.user_agent);
        return h("li", null,
          h("span", { class: "st-row-text" }, h("span", { class: "st-row-title" }, name), h("span", { class: "small muted" }, s.current ? "This device" : `Last active ${ago(s.last_seen)}`)),
          s.current ? h("span", { class: "tag good" }, "Active now") : h("button", { class: "btn sm", type: "button", onclick: (e) => change(e.currentTarget, () => ask(db.rpc("end_session", { p_id: s.id })), `Signed out ${name}`) }, "Sign out", h("span", { class: "sr" }, ` ${name}`)));
      })),
      list.length > 1 ? h("div", { class: "st-actions" }, h("button", { class: "btn", type: "button", onclick: (e) => change(e.currentTarget, () => ask(db.auth.signOut({ scope: "others" })), "Signed out your other devices") }, "Sign out all other devices")) : null,
    ];
  }, explain);
  draw();
  return box;
}

export function securitySection() {
  const pw = row("st-m-pw", "lock", "Change password", "Update your account password.", password);
  const mfa = row("st-m-2fa", "shield", "Two-factor authentication", "Add an extra layer of account protection.", twoFactor);
  const log = row("st-m-log", "device", "Login activity", "Review your recent login activity.", activity);
  factorOf().then((f) => mfa.say(twoFactorText(f)), () => {});
  sessions().then((l) => log.say(sessionText(l.length)), () => {});
  return h("section", { class: "st-group", "aria-labelledby": "st-h-sec" },
    h("h2", { id: "st-h-sec" }, "Account security"),
    h("p", { class: "small muted" }, "Protect your account and see where it is signed in."),
    h("div", null, pw.el, mfa.el, log.el));
}

export function privacyPrefs() {
  const kept = () => get().user.privacy;
  const boxes = PRIVACY.map(([key]) => h("input", { type: "checkbox", class: "switch", checked: true, id: `st-p-${key}` }));
  const fill = () => PRIVACY.forEach(([key], i) => { boxes[i].checked = kept()[key]; });
  const actions = formActions(() => PRIVACY.some(([key], i) => boxes[i].checked !== kept()[key]), () => { fill(); actions.sync(); });
  fill();
  actions.sync();
  return h("form", {
    class: "st-group", "aria-labelledby": "st-h-priv", onchange: () => actions.sync(),
    onsubmit: (e) => {
      e.preventDefault();
      busy(actions.save, async () => {
        await saveUser({ privacy: Object.fromEntries(PRIVACY.map(([key], i) => [key, boxes[i].checked])) });
        actions.sync();
        toast("Changes saved", "check");
      }, oops);
    },
  },
    h("h2", { id: "st-h-priv" }, "Privacy preferences"),
    h("p", { class: "small muted" }, "Your instructor always sees your name, photo, progress and the files you hand in."),
    h("div", null, PRIVACY.map(([, name, desc, ic], i) => h("label", { class: "st-row" }, icon(ic),
      h("span", { class: "st-row-text" }, h("span", { class: "st-row-title" }, name), h("span", { class: "small muted" }, desc)), boxes[i]))),
    h("div", { class: "st-actions" }, actions.cancel, actions.save));
}
