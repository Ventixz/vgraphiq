// Settings: one view, five panels. Switching tabs swaps the panel and moves one indicator; the route never remounts.
import { h, icon, toast } from "../ui.js";
import { get, set, wipe } from "../store.js";
import { avatar, avatarIndex, avatarStyle, AVATAR_NAMES, nameError, emailError, fieldBox, submitChecks } from "./auth.js";

const ROLES = ["Student", "Instructor", "Public"];
const TABS = [
  ["account", "Account", "user", "Manage your basic account information."],
  ["profile", "Profile", "id", "Choose how your profile looks on this device."],
  ["notifications", "Notifications", "bell", "Manage your learning and account updates."],
  ["privacy", "Privacy & security", "shield", "See what is stored, and where."],
  ["help", "Help & support", "help", "Answers, shortcuts, and what VGRAPHIQ is."],
];
const NOTIFY = [
  ["Learning updates", "Stay informed about your learning program and new content.", [
    ["modules", "Module updates", "Get notified when new modules, lessons, or activities are available.", "modules"],
    ["quiz", "Quiz results", "Receive notifications about your quiz scores and feedback.", "clipboard"],
    ["rewards", "XP and badge rewards", "Get notified when you earn XP or unlock badges.", "star"]]],
  ["Gamification", "Keep track of your progress and stay motivated.", [
    ["reminders", "Learning reminders", "Get reminders for upcoming modules, deadlines, and learning goals.", "calendar"]]],
  ["Account and security", "Protect your account and keep your information safe.", [
    ["security", "Security alerts", "Get notified about unusual login attempts or account activity.", "shield"]]],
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
  ["How do I reset my progress?", "Go to Privacy & security and choose Erase all progress. This removes your progress and profile from this browser and cannot be undone. Use Download my data first if you want a copy."],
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

/** Save and Cancel for a small form. `dirty` compares against the store, so a saved value becomes the new baseline. */
function formActions(dirty, onCancel) {
  const save = h("button", { class: "btn primary", type: "submit", "aria-disabled": "true" }, "Save changes");
  const cancel = h("button", { class: "btn quiet", type: "button", onclick: onCancel }, "Cancel");
  return { save, cancel, sync: () => save.setAttribute("aria-disabled", dirty() ? "false" : "true") };
}

function accountPanel() {
  const u = get().user;
  const name = fieldBox("st-name", "Full name", nameError, { autocomplete: "name", value: u.name });
  const email = fieldBox("st-email", "Email address", emailError, { type: "email", autocomplete: "email", value: u.email || "" });
  const role = h("select", { id: "st-role", class: "input" }, ROLES.map((r) => h("option", { value: r }, r)));
  role.value = ROLES.includes(u.role) ? u.role : "Student";
  const fields = [name, email];

  const dirty = () => {
    const cur = get().user;
    return name.input.value.trim() !== cur.name || email.input.value.trim() !== (cur.email || "") || role.value !== (ROLES.includes(cur.role) ? cur.role : "Student");
  };
  const actions = formActions(dirty, () => {
    const cur = get().user;
    name.input.value = cur.name;
    email.input.value = cur.email || "";
    role.value = ROLES.includes(cur.role) ? cur.role : "Student";
    fields.forEach((f) => f.clear());
    actions.sync();
  });
  const form = h("form", {
    class: "st-form", novalidate: true,
    onsubmit: (e) => {
      e.preventDefault();
      if (!dirty() || !submitChecks(fields)) return;
      const nameValue = name.input.value.trim(), emailValue = email.input.value.trim(), roleValue = role.value;
      set((st) => { st.user = { ...st.user, name: nameValue, email: emailValue, role: roleValue }; });
      actions.sync();
      toast("Changes saved", "check");
    },
    oninput: () => actions.sync(),
    onchange: () => actions.sync(),
  }, name.el, email.el,
    h("label", { class: "field", for: "st-role" }, h("span", null, "Account role"), role),
    h("div", { class: "st-actions" }, actions.cancel, actions.save));
  actions.sync();
  return h("div", { class: "st-pane" }, form);
}

function profilePanel() {
  const u = get().user;
  const chosen = avatarIndex();
  let pick = chosen;
  const holder = h("div", { class: "st-avatar" }, avatar(u.name, pick, "au-av-xl"));
  const swatches = AVATAR_NAMES.map((n, i) => h("button", {
    type: "button", class: "st-swatch au-av", style: avatarStyle(i), "aria-label": `${n} color`, "aria-pressed": String(i === pick),
    onclick: () => {
      pick = i;
      swatches.forEach((b, j) => b.setAttribute("aria-pressed", String(j === pick)));
      holder.replaceChildren(avatar(get().user.name, pick, "au-av-xl"));
      actions.sync();
    },
  }, icon("check")));

  const bio = h("textarea", { id: "st-bio", class: "input", rows: 4, maxlength: 160, "aria-describedby": "st-bio-count", value: u.bio || "" });
  const count = h("p", { id: "st-bio-count", class: "small muted st-count" }, `${bio.value.length} of 160`);
  bio.addEventListener("input", () => { count.textContent = `${bio.value.length} of 160`; actions.sync(); });

  const dirty = () => bio.value.trim() !== (get().user.bio || "") || pick !== avatarIndex();
  const actions = formActions(dirty, () => {
    bio.value = get().user.bio || "";
    count.textContent = `${bio.value.length} of 160`;
    pick = avatarIndex();
    swatches.forEach((b, j) => b.setAttribute("aria-pressed", String(j === pick)));
    holder.replaceChildren(avatar(get().user.name, pick, "au-av-xl"));
    actions.sync();
  });
  const form = h("form", {
    class: "st-form", novalidate: true,
    onsubmit: (e) => {
      e.preventDefault();
      if (!dirty()) return;
      const text = bio.value.trim(), idx = pick;
      set((st) => { st.user = { ...st.user, bio: text }; st.prefs.avatar = idx; });
      actions.sync();
      toast("Changes saved", "check");
    },
  },
    h("div", { class: "st-avatar-row" }, holder, h("div", { class: "st-swatches", role: "group", "aria-label": "Avatar color" }, swatches)),
    h("div", { class: "au-field" }, h("label", { class: "field", for: "st-bio" }, h("span", null, "About you"), bio), count),
    h("div", { class: "st-actions" }, actions.cancel, actions.save));
  actions.sync();
  return h("div", { class: "st-pane" }, form);
}

function notifyPanel() {
  const prefs = get().prefs.notify || {};
  return h("div", { class: "st-pane" },
    h("p", { class: "st-note" }, "These choices are saved for when VGRAPHIQ can send notifications. Nothing is sent yet."),
    NOTIFY.map(([title, lede, rows], g) => h("section", { class: "st-group", "aria-labelledby": `st-g${g}` },
      h("h2", { id: `st-g${g}` }, title),
      h("p", { class: "small muted" }, lede),
      rows.map(([key, name, desc, ic]) => h("label", { class: "st-row" },
        icon(ic),
        h("span", { class: "st-row-text" }, h("span", { class: "st-row-title" }, name), h("span", { class: "small muted" }, desc)),
        h("input", {
          type: "checkbox", class: "switch", checked: prefs[key] !== false,
          onchange: (e) => {
            const on = e.target.checked;
            set((st) => { st.prefs.notify = { ...(st.prefs.notify || {}), [key]: on }; });
            toast("Preference saved", "check");
          },
        }))))));
}

function privacyPanel() {
  const erase = h("button", { class: "btn st-erase", type: "button" }, icon("trash"), "Erase all progress");
  const keep = h("button", { class: "btn quiet", type: "button", onclick: () => { confirm.hidden = true; erase.hidden = false; erase.focus(); } }, "Keep my progress");
  const confirm = h("div", { class: "st-confirm", hidden: true, role: "group", "aria-label": "Confirm erase" },
    h("p", { class: "st-warn" }, "Erase everything? This can't be undone."),
    h("div", { class: "row" },
      h("button", { class: "btn danger", type: "button", onclick: () => { wipe(); sessionStorage.removeItem("vgraphiq:next"); location.hash = "#/login"; } }, "Erase"),
      keep));
  erase.addEventListener("click", () => { erase.hidden = true; confirm.hidden = false; keep.focus(); });

  const download = h("button", {
    class: "btn", type: "button",
    onclick: () => {
      const blob = new Blob([JSON.stringify({ exported: new Date().toISOString(), data: get() }, null, 2)], { type: "application/json" });
      const url = URL.createObjectURL(blob);
      const a = h("a", { href: url, download: "vgraphiq-progress.json", hidden: true });
      document.body.append(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
      toast("Your data is downloading", "download");
    },
  }, icon("download"), "Download my data");

  const logout = h("button", {
    class: "btn", type: "button",
    onclick: () => {
      // A guest is never parked as the device profile, so logging out as a guest keeps the real one.
      set((st) => { if (st.user && !st.user.guest) st.prefs.lastUser = st.user; st.user = null; });
      location.hash = "#/login";
    },
  }, icon("logout"), "Log out");

  return h("div", { class: "st-pane" },
    h("section", { class: "st-group", "aria-labelledby": "st-h-store" },
      h("h2", { id: "st-h-store" }, "What is stored, and where"),
      h("ul", { class: "st-list" },
        h("li", null, "Your name, email, role, bio and avatar color, in this browser's local storage."),
        h("li", null, "Lesson steps, quiz answers, game scores, reflections, and the names and sizes of transfer files you record. The files themselves are not kept."),
        h("li", null, "There is no server, so nothing leaves this device."))),
    h("section", { class: "st-group", "aria-labelledby": "st-h-data" },
      h("h2", { id: "st-h-data" }, "Your data"),
      h("div", { class: "st-line" }, h("p", { class: "muted" }, "A JSON file with everything listed above."), download),
      h("div", { class: "st-line" }, h("p", { class: "muted" }, "Keeps your progress on this device. Log in again to continue."), logout),
      h("div", { class: "st-line" }, h("p", { class: "muted" }, "Removes everything listed above from this browser."), erase),
      confirm),
    h("section", { class: "st-group st-soon", "aria-labelledby": "st-h-accounts" },
      h("h2", { id: "st-h-accounts" }, "Needs accounts ", h("span", { class: "tag" }, "Not connected yet")),
      h("ul", { class: "st-list" },
        h("li", null, "Change password. Update your account password."),
        h("li", null, "Two-factor authentication. Add an extra layer of account protection."),
        h("li", null, "Login activity. Review your recent login activity."))));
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
