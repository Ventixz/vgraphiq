// Settings: one view, five panels. Switching tabs swaps the panel and moves one indicator; the route never remounts.
import { h, icon, toast, busy, load } from "../ui.js";
import { get } from "../store.js";
import { db, ask, explain, HOME } from "../cloud.js";
import { saveUser } from "../sync.js";
import { isGuest, logOut, eraseProgress, deleteAccount } from "../session.js";
import { notices } from "../notices.js";
import { avatar, avatarIndex, avatarStyle, AVATAR_NAMES, nameError, emailError, fieldBox, submitChecks, formActions } from "./auth.js";
import { securitySection, privacyPrefs } from "./security.js";

const oops = (e) => toast(explain(e), "info");
const ROLES = ["Student", "Instructor", "Public"];
const TABS = [
  ["account", "Account", "user", "Manage your basic account information."],
  ["profile", "Profile", "id", "Choose how your profile looks to your class."],
  ["notifications", "Notifications", "bell", "Choose what VGRAPHIQ tells you about."],
  ["privacy", "Privacy & security", "shield", "Manage your account privacy and security preferences."],
  ["help", "Help & support", "help", "Answers, shortcuts, and what VGRAPHIQ is."],
];
const NOTIFY = [
  ["Learning updates", "Stay informed about your work and what you earn.", [
    ["feedback", "Instructor feedback", "Know when your instructor comments on a file you handed in.", "clipboard"],
    ["rewards", "XP and badge rewards", "See a message when you unlock a badge.", "star"]]],
  ["Gamification", "Keep track of your progress and stay motivated.", [
    ["reminders", "Learning reminders", "Get a reminder when a practice run is about to end.", "calendar"]]],
  ["Account and security", "Protect your account and keep your information safe.", [
    ["security", "Security alerts", "Know when your account signs in on another device.", "shield"]]],
];
const KEYS = [
  ["Undo", "Ctrl+Z or Command+Z"],
  ["Redo", "Ctrl+Y or Shift+Command+Z"],
  ["Constrain a drag to 45 degrees", "Hold Shift"],
  ["Unlink handles so each one moves alone", "Hold Alt or Option"],
  ["Move the pen without a mouse", "Arrow keys, add Shift for fine steps"],
  ["Place a point, or close the path on the first one", "Enter"],
  ["Pull the last point's handles with the arrow keys", "H to start and stop"],
];
const FAQ = [
  ["How do I open a module?", "Go to Modules and choose a fundamental. Pen tool and Color harmony have lessons. Letter shaping and Typography are in preparation. Lessons open one at a time. Most run through four steps: learn, drill, transfer and self check."],
  ["How do I earn XP and badges?", "XP comes from finishing steps: Learn 40, Drill 60, Transfer 50, Self check 40 and Reflection 20. Each About document adds 10, and every 10 Bézier points adds 1 XP. Color Match and Harmony earn the Drill XP when you finish them, and their scores count toward badges. The Dashboard lists all eight badges and how to earn each."],
  ["How do I reset my progress?", "Go to Privacy & security and choose Erase all progress. This removes your progress and the files you handed in, on every device, and cannot be undone. Use Download my data first if you want a copy."],
  ["How do I join a class?", "Get the class code from your instructor, open the Dashboard and choose Join or teach a class. You can be in one class at a time. Your instructor sees your progress and the files you hand in."],
  ["What if I lose my phone and two-factor is on?", "Add the key you wrote down during setup to a new authenticator app. It gives the same codes. Without the key, ask your administrator to reset it."],
  ["Why is a lesson locked?", "Lessons in a module open in order. Finish every step of the lesson before to unlock the next one. Modules themselves are never locked."],
];

const normalize = (t) => (TABS.some((x) => x[0] === t) ? t : "account");

export default function settings(params) {
  const cache = {};
  let current = null;
  const ind = h("span", { class: "st-ind", "aria-hidden": "true" });
  const links = TABS.map(([key, label, ic]) => h("a", { class: "st-link", href: `#/settings/${key}` }, icon(ic), h("span", null, label)));
  const nav = h("nav", { class: "st-nav", "aria-label": "Settings sections" }, links, ind);
  const h1 = h("h1", null);
  const sub = h("p", { class: "muted" });
  const panelBox = h("div", { class: "st-panel" });
  const el = h("div", { class: "st wrap" }, nav, h("div", { class: "st-main" }, h("header", { class: "st-head" }, h1, sub), panelBox));

  /** Indicator sits behind the active link. Width and height are set directly; only transform animates. */
  const place = (instant) => {
    const a = links[TABS.findIndex((t) => t[0] === current)];
    if (!a) return;
    if (instant) ind.style.transition = "none";
    ind.style.width = `${a.offsetWidth}px`;
    ind.style.height = `${a.offsetHeight}px`;
    ind.style.transform = `translate(${a.offsetLeft}px, ${a.offsetTop}px)`;
    ind.style.opacity = "1";
    if (nav.scrollWidth > nav.clientWidth) nav.scrollTo({ left: a.offsetLeft - (nav.clientWidth - a.offsetWidth) / 2, behavior: instant ? "instant" : "smooth" });
    if (instant) { void ind.offsetWidth; ind.style.transition = ""; }
  };

  const show = (key) => {
    current = key;
    const [, label, , subtext] = TABS.find((t) => t[0] === key);
    // Account keeps unsaved edits across tab switches; the other panels read the store fresh each time.
    const panel = key === "account" ? (cache.account ||= accountPanel()) : PANELS[key]();
    h1.textContent = label;
    sub.textContent = subtext;
    el.title = `${label} settings`;
    links.forEach((a, i) => (TABS[i][0] === key ? a.setAttribute("aria-current", "page") : a.removeAttribute("aria-current")));
    panelBox.replaceChildren(panel);
    place(false);
  };

  // Sizes are known only once attached, so the first placement is instant and later ones glide.
  const ro = new ResizeObserver(() => place(true));
  ro.observe(nav);
  el.cleanup = () => ro.disconnect();
  el.update = (p) => {
    const key = normalize(p.tab);
    if (key !== current) show(key);
    return true;
  };
  show(normalize(params.tab));
  return el;
}

const PANELS = { profile: profilePanel, notifications: notifyPanel, privacy: privacyPanel, help: helpPanel };

function accountPanel() {
  const u = get().user;
  const roleOf = () => (ROLES.includes(get().user.role) ? get().user.role : "Student");
  const name = fieldBox("st-name", "Full name", nameError, { autocomplete: "name", value: u.name });
  const email = u.guest ? null : fieldBox("st-email", "Email address", emailError, { type: "email", autocomplete: "email", value: u.email });
  const role = h("select", { id: "st-role", class: "input", "aria-describedby": "st-role-hint" }, ROLES.map((r) => h("option", { value: r }, r)));
  role.value = roleOf();
  const fields = [name, email].filter(Boolean);
  const waiting = h("p", { class: "st-note", hidden: !u.newEmail }, u.newEmail ? emailWait(u.newEmail) : "");

  const newEmail = () => email && email.input.value.trim().toLowerCase() !== get().user.email;
  const dirty = () => name.input.value.trim() !== get().user.name || newEmail() || role.value !== roleOf();
  const actions = formActions(dirty, () => {
    name.input.value = get().user.name;
    if (email) email.input.value = get().user.email;
    role.value = roleOf();
    fields.forEach((f) => f.clear());
    actions.sync();
  });
  const form = h("form", {
    class: "st-form", novalidate: true,
    onsubmit: (e) => {
      e.preventDefault();
      if (!dirty() || !submitChecks(fields)) return;
      busy(actions.save, async () => {
        await saveUser({ name: name.input.value.trim(), role: role.value });
        if (newEmail()) {
          const to = email.input.value.trim();
          await ask(db.auth.updateUser({ email: to }, { emailRedirectTo: HOME }));
          waiting.textContent = emailWait(to);
          waiting.hidden = false;
          email.input.value = get().user.email;
        }
        actions.sync();
        toast("Changes saved", "check");
      }, oops);
    },
    oninput: () => actions.sync(),
    onchange: () => actions.sync(),
  }, name.el, email?.el, waiting,
    h("div", { class: "au-field" }, h("label", { class: "field", for: "st-role" }, h("span", null, "Account role"), role),
      h("p", { id: "st-role-hint", class: "small muted au-hint" }, "A label on your profile. To teach, create a class from the Dashboard.")),
    h("div", { class: "st-actions" }, actions.cancel, actions.save));
  actions.sync();
  return h("div", { class: "st-pane" }, form);
}
const emailWait = (to) => `We sent links to your current address and to ${to}. Open both to finish the change.`;

/** Center crop to 256 px on white, as a JPEG small enough for local storage (about 20 KB). */
async function squarePhoto(file) {
  const url = URL.createObjectURL(file);
  try {
    const img = new Image();
    img.src = url;
    await img.decode();
    const { naturalWidth: w, naturalHeight: ht } = img, side = Math.min(w, ht), size = 256;
    if (!side) throw new Error("no size");
    const canvas = h("canvas", { width: size, height: size }), g = canvas.getContext("2d");
    g.fillStyle = "#fff";
    g.fillRect(0, 0, size, size);
    g.imageSmoothingQuality = "high";
    g.drawImage(img, (w - side) / 2, (ht - side) / 2, side, side, 0, 0, size, size);
    return canvas.toDataURL("image/jpeg", 0.85);
  } finally { URL.revokeObjectURL(url); }
}

function profilePanel() {
  const u = get().user;
  const chosen = avatarIndex();
  let pick = chosen;
  let photo = u.photo;
  const holder = h("div", { class: "st-avatar" });
  const paint = () => {
    holder.replaceChildren(avatar(get().user.name, pick, "au-av-xl", photo || null));
    upload.lastChild.data = photo ? "Change photo" : "Upload photo";
    remove.hidden = !photo;
    colors.hidden = !!photo;
  };
  const err = h("p", { class: "err", role: "alert" });
  const file = h("input", {
    type: "file", accept: "image/png,image/jpeg,image/webp", hidden: true, "aria-label": "Profile photo",
    onchange: async () => {
      const f = file.files[0];
      file.value = "";
      if (!f) return;
      err.textContent = "";
      try { photo = await squarePhoto(f); } catch { err.textContent = "That file couldn't be opened as a picture. Try a JPG, PNG or WebP."; return; }
      paint();
      actions.sync();
    },
  });
  const upload = h("button", { class: "btn sm", type: "button", onclick: () => file.click() }, icon("image"), "Upload photo");
  const remove = h("button", { class: "btn quiet sm", type: "button", onclick: () => { photo = undefined; err.textContent = ""; paint(); actions.sync(); upload.focus(); } }, icon("trash"), "Remove photo");
  const swatches = AVATAR_NAMES.map((n, i) => h("button", {
    type: "button", class: "st-swatch au-av", style: avatarStyle(i), "aria-label": `${n} color`, "aria-pressed": String(i === pick),
    onclick: () => {
      pick = i;
      swatches.forEach((b, j) => b.setAttribute("aria-pressed", String(j === pick)));
      paint();
      actions.sync();
    },
  }, icon("check")));
  const colors = h("div", { class: "st-swatches", role: "group", "aria-label": "Avatar color" }, swatches);

  const bio = h("textarea", { id: "st-bio", class: "input", rows: 4, maxlength: 160, "aria-describedby": "st-bio-count", value: u.bio || "" });
  const count = h("p", { id: "st-bio-count", class: "small muted st-count" }, `${bio.value.length} of 160`);
  bio.addEventListener("input", () => { count.textContent = `${bio.value.length} of 160`; actions.sync(); });

  const dirty = () => bio.value.trim() !== (get().user.bio || "") || pick !== avatarIndex() || photo !== get().user.photo;
  const actions = formActions(dirty, () => {
    bio.value = get().user.bio || "";
    count.textContent = `${bio.value.length} of 160`;
    pick = avatarIndex();
    swatches.forEach((b, j) => b.setAttribute("aria-pressed", String(j === pick)));
    photo = get().user.photo;
    err.textContent = "";
    paint();
    actions.sync();
  });
  const form = h("form", {
    class: "st-form", novalidate: true,
    onsubmit: (e) => {
      e.preventDefault();
      if (!dirty()) return;
      busy(actions.save, async () => {
        await saveUser({ bio: bio.value.trim(), photo, avatar: pick });
        actions.sync();
        toast("Changes saved", "check");
      }, oops);
    },
  },
    h("div", { class: "st-avatar-row" }, holder, h("div", { class: "st-photo" }, h("div", { class: "row" }, upload, remove, file), colors, err)),
    h("div", { class: "au-field" }, h("label", { class: "field", for: "st-bio" }, h("span", null, "About you"), bio), count),
    h("div", { class: "st-actions" }, actions.cancel, actions.save));
  paint();
  actions.sync();
  return h("div", { class: "st-pane" }, form);
}

function notifyPanel() {
  const recent = h("div");
  const list = () => load(recent, notices, (all) => all.length
    ? h("ul", { class: "st-news" }, all.slice(0, 8).map((n) => h("li", null, h("a", { href: n.href }, icon(n.icon), h("span", { class: "st-row-text" }, h("span", { class: "st-row-title" }, n.text), h("span", { class: "small muted" }, new Date(n.at).toLocaleDateString("en", { month: "long", day: "numeric" })))))))
    : h("p", { class: "muted" }, "Nothing new right now."), explain);
  list();
  return h("div", { class: "st-pane" },
    h("section", { class: "st-group", "aria-labelledby": "st-h-news" }, h("h2", { id: "st-h-news" }, "Recent"), recent),
    NOTIFY.map(([title, lede, rows], g) => h("section", { class: "st-group", "aria-labelledby": `st-g${g}` },
      h("h2", { id: `st-g${g}` }, title),
      h("p", { class: "small muted" }, lede),
      rows.map(([key, name, desc, ic]) => h("label", { class: "st-row" },
        icon(ic),
        h("span", { class: "st-row-text" }, h("span", { class: "st-row-title" }, name), h("span", { class: "small muted" }, desc)),
        h("input", {
          type: "checkbox", class: "switch", checked: get().user.notify?.[key] !== false,
          onchange: async ({ target }) => {
            const on = target.checked;
            try { await saveUser({ notify: { ...get().user.notify, [key]: on } }); toast("Preference saved", "check"); list(); }
            catch (e) { target.checked = !on; oops(e); }
          },
        }))))),
    h("p", { class: "small muted" }, "Messages show while VGRAPHIQ is open. It doesn't send emails about these."));
}

/** One line, one button, and a second step before anything is removed. */
function danger(text, label, question, yes, work, gate) {
  const open = h("button", { class: "btn st-erase", type: "button", onclick: () => { line.replaceWith(step); (gate?.input || no).focus(); } }, icon("trash"), label);
  const no = h("button", { class: "btn quiet", type: "button", onclick: () => { step.replaceWith(line); open.focus(); } }, "Cancel");
  const go = h("button", { class: "btn danger", type: "button", onclick: () => { if (!gate || submitChecks([gate])) busy(go, work, oops); } }, yes);
  const line = h("div", { class: "st-line" }, h("p", { class: "muted" }, text), open);
  const step = h("div", { class: "st-confirm", role: "group", "aria-label": label }, h("p", { class: "st-warn" }, question), gate?.el, h("div", { class: "row" }, go, no));
  return line;
}

function privacyPanel() {
  const guest = isGuest(), email = get().user.email;
  const download = h("button", {
    class: "btn", type: "button",
    onclick: () => {
      const { user: { id, seenAt, inClass, hasPassword, ...user }, base, ...data } = get();
      const blob = new Blob([JSON.stringify({ exported: new Date().toISOString(), user, ...data }, null, 2)], { type: "application/json" });
      const url = URL.createObjectURL(blob);
      const a = h("a", { href: url, download: "vgraphiq-progress.json", hidden: true });
      document.body.append(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
      toast("Your data is downloading", "download");
    },
  }, icon("download"), "Download my data");

  const leave = h("div", { class: "row" });
  const logout = h("button", {
    class: "btn", type: "button",
    onclick: () => busy(logout, async () => {
      if (await logOut()) location.hash = "#/login";
      else leave.replaceChildren(h("span", { class: "small" }, "Some work hasn't been saved to your account and would be lost."), h("button", { class: "btn danger sm", type: "button", onclick: async () => { await logOut(true); location.hash = "#/login"; } }, "Log out anyway"), h("button", { class: "btn quiet sm", type: "button", onclick: () => leave.replaceChildren(logout) }, "Stay"));
    }, oops),
  }, icon("logout"), "Log out");
  leave.append(logout);

  return h("div", { class: "st-pane" },
    guest ? h("p", { class: "st-note" }, "You're using VGRAPHIQ as a guest. ", h("a", { href: "#/register" }, "Create an account"), " to keep your progress, hand in files and join a class.") : [securitySection(), privacyPrefs()],
    h("section", { class: "st-group", "aria-labelledby": "st-h-store" },
      h("h2", { id: "st-h-store" }, "What is stored, and where"),
      guest ? h("p", null, "Your steps, scores, answers and notes, in this browser only.") : h("ul", { class: "st-list" },
        h("li", null, "Your name, email, role, bio, photo and settings."),
        h("li", null, "Lesson steps, self-check results, game scores, practice days and reflections."),
        h("li", null, "The files you hand in, which only you and your class instructor can open."),
        h("li", null, "The devices you are signed in on, with their browser and network address."),
        h("li", null, "All of it is in VGRAPHIQ's database. A copy stays in this browser while you are logged in, and is removed when you log out."))),
    h("section", { class: "st-group", "aria-labelledby": "st-h-data" },
      h("h2", { id: "st-h-data" }, "Your data"),
      h("div", { class: "st-line" }, h("p", { class: "muted" }, "A JSON file with your profile, progress, notes and a list of your files."), download),
      h("div", { class: "st-line" }, h("p", { class: "muted" }, guest ? "Your guest progress stays in this browser." : "Your progress is safe in your account."), leave),
      danger(guest ? "Removes your progress from this browser." : "Removes your progress and handed-in files from your account.", "Erase all progress", "Erase everything? This can't be undone.", "Erase",
        async () => { await eraseProgress(); toast("Progress erased", "check"); location.hash = "#/dashboard"; }),
      guest ? null : danger("Removes your account, your files, and any class you teach.", "Delete account", "This deletes everything for good. Type your email to confirm.", "Delete my account",
        async () => { await deleteAccount(); location.hash = "#/login"; },
        fieldBox("st-del", "Your email", (v) => (v.trim().toLowerCase() === email?.toLowerCase() ? "" : "That isn't the email on this account."), { type: "email", autocomplete: "off" }))));
}

function helpPanel() {
  return h("div", { class: "st-pane" },
    h("section", { class: "st-group", "aria-labelledby": "st-h-faq" },
      h("h2", { id: "st-h-faq" }, "Frequently asked questions"),
      FAQ.map(([q, a]) => h("details", { class: "st-faq" },
        h("summary", null, h("span", null, q), icon("down")),
        h("p", null, a)))),
    h("section", { class: "st-group", "aria-labelledby": "st-h-keys" },
      h("h2", { id: "st-h-keys" }, "Pen tool shortcuts"),
      h("div", { class: "table st-keys" },
        h("table", null,
          h("thead", null, h("tr", null, h("th", { scope: "col" }, "Action"), h("th", { scope: "col" }, "Keys"))),
          h("tbody", null, KEYS.map(([a, k]) => h("tr", null, h("td", null, a), h("td", null, k))))))),
    h("section", { class: "st-group st-about", "aria-labelledby": "st-h-about" },
      h("h2", { id: "st-h-about" }, "About VGRAPHIQ"),
      h("p", null, "VGRAPHIQ trains four visual design fundamentals for the TESDA Visual Graphic Design NC III course: pen tool tracing, color harmony, letter shaping and typography. Practice in the browser, then prove each skill in real design software, because the drill is only the first layer.")));
}
