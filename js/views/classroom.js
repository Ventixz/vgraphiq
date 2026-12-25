// #/class: join a class, or teach one. #/class/:id is one class as its owner sees it.
// Owning a class is what makes someone its instructor; the role in their profile is only a label.
import { h, icon, toast, busy, load } from "../ui.js";
import { get, xp } from "../store.js";
import { db, ask, must, explain } from "../cloud.js";
import { refresh } from "../sync.js";
import { isGuest, download } from "../session.js";
import { lessonName } from "../notices.js";
import { avatar, avatarIndex, fieldBox, submitChecks } from "./auth.js";

const oops = (e) => toast(explain(e), "info");
const redraw = () => dispatchEvent(new Event("hashchange"));
const day = (d) => (d ? new Date(d).toLocaleDateString("en", { month: "short", day: "numeric" }) : "Never");

const ranks = (rows) => h("ol", { class: "db-rank", "aria-label": "Rankings" }, rows.map((r, i) => h("li", { class: "db-rank-row" + (r.me ? " is-you" : "") },
  h("span", { class: "db-rank-n num", "aria-hidden": "true" }, r.xp == null ? "" : String(i + 1)),
  avatar(r.name, r.avatar, "", r.photo),
  h("span", { class: "db-rank-name" }, r.name, r.me ? h("span", { class: "tag" }, "You") : null),
  h("span", { class: "num" }, r.xp == null ? h("span", { class: "muted small" }, "Hidden") : `${r.xp} XP`))));

/** The class ranking, or how to get one. Also used on the dashboard. */
export function classBoard() {
  const u = get().user, box = h("div", { class: "cl-board" });
  const me = { name: u?.name || "Learner", avatar: avatarIndex(), photo: u?.photo, xp: xp(), me: true };
  if (u?.inClass) load(box, () => ask(db.rpc("class_board")), ranks, explain);
  else box.append(ranks([me]), h("p", { class: "db-honest small" }, isGuest() ? "Create an account to join a class." : ["Join a class to see how you rank. ", h("a", { href: "#/class" }, "Join or teach a class")]));
  return u?.inClass ? h("div", null, box, h("p", { class: "db-honest small" }, h("a", { href: "#/class" }, "Class page"))) : box;
}

/** A button that asks once more before it does something hard to undo. */
export function sure(label, question, yes, work) {
  const box = h("span", { class: "row" });
  const ask1 = h("button", { class: "btn quiet sm", type: "button", onclick: () => { box.replaceChildren(h("span", { class: "small" }, question), no, go); no.focus(); } }, label);
  const no = h("button", { class: "btn quiet sm", type: "button", onclick: () => { box.replaceChildren(ask1); ask1.focus(); } }, "Cancel");
  const go = h("button", { class: "btn danger sm", type: "button", onclick: () => busy(go, work, oops) }, yes);
  box.append(ask1);
  return box;
}

function oneField(field, label, work) {
  const btn = h("button", { class: "btn primary", type: "submit" }, label);
  return h("form", {
    class: "cl-form", novalidate: true,
    onsubmit: (e) => {
      e.preventDefault();
      if (submitChecks([field])) busy(btn, () => work(field.input.value.trim()), (x) => { field.el.querySelector(".err").textContent = explain(x); });
    },
  }, field.el, btn);
}

export default function classroom({ id }) {
  const el = h("div", { class: "wrap cl" });
  el.title = "Class";
  if (isGuest()) el.append(h("h1", null, "Classes need an account"), h("p", { class: "muted" }, "Your instructor has to know whose work they are looking at."), h("div", null, h("a", { class: "btn primary", href: "#/register" }, "Create an account")));
  else if (id) detail(el, id);
  else el.append(h("header", null, h("h1", null, "Class"), h("p", { class: "muted" }, "Learn with a class, or teach one.")), h("div", { class: "cl-two" }, learning(), teaching()));
  return el;
}

function learning() {
  const u = get().user;
  const code = fieldBox("cl-code", "Class code", (v) => (v.replace(/[^a-z0-9]/gi, "").length === 8 ? "" : "A class code has 8 letters and numbers."), { autocomplete: "off" });
  return h("section", { class: "panel cl-sec", "aria-labelledby": "cl-h-learn" },
    h("h2", { id: "cl-h-learn" }, u.inClass ? u.className || "Your class" : "Join a class"),
    u.inClass
      ? [classBoard().firstChild, h("div", null, sure("Leave this class", "Your instructor will lose access to your files.", "Leave", async () => { await ask(db.rpc("leave_class")); await refresh(); toast("You left the class", "check"); redraw(); }))]
      : [h("p", null, "Your instructor can see your name, photo, progress and the files you hand in. They see your email and bio only if you allow it in Settings."),
        oneField(code, "Join class", async (v) => { const c = await ask(db.rpc("join_class", { p_code: v })); await refresh(); toast(`You joined ${c.name}`, "check"); redraw(); })]);
}

function teaching() {
  const list = h("div");
  const name = fieldBox("cl-name", "New class name", (v) => (!v.trim() ? "Give the class a name." : [...v.trim()].length > 60 ? "Keep it to 60 characters or fewer." : ""), { autocomplete: "off" });
  load(list, () => ask(db.from("classes").select("id,name,code").eq("owner_id", get().user.id).order("created_at")), (rows) => rows.length
    ? h("ul", { class: "cl-list" }, rows.map((c) => h("li", null, h("a", { href: `#/class/${c.id}` }, h("span", { class: "cl-name" }, c.name), h("span", { class: "muted small num" }, `Code ${c.code}`), icon("right")))))
    : h("p", { class: "muted" }, "You don't teach a class yet. Name one, then share its code."), explain);
  return h("section", { class: "panel cl-sec", "aria-labelledby": "cl-h-teach" },
    h("h2", { id: "cl-h-teach" }, "Teach a class"), list,
    oneField(name, "Create class", async (v) => { const c = await ask(db.from("classes").insert({ name: v }).select("id").single()); location.hash = `#/class/${c.id}`; }));
}

function detail(el, id) {
  const h1 = h("h1", null, "Class"), body = h("div", { class: "cl-detail" });
  el.append(h("a", { class: "cl-back", href: "#/class" }, icon("left"), "All classes"), h1, body);
  load(body, async () => {
    const [c] = await ask(db.from("classes").select("id,name,code").eq("id", id).eq("owner_id", get().user.id));
    if (!c) return null;
    const roster = await ask(db.rpc("class_roster", { p_class: id }));
    const files = roster.length ? await ask(db.from("submissions").select("*").in("user_id", roster.map((r) => r.id)).order("created_at", { ascending: false })) : [];
    return { c, roster, files };
  }, (d) => {
    if (!d) return h("p", { class: "muted" }, "This class isn't here, or you don't teach it.");
    const { c, roster, files } = d, who = Object.fromEntries(roster.map((r) => [r.id, r.name]));
    h1.textContent = el.title = c.name;
    return [
      h("section", { class: "cl-code" }, h("p", null, "Learners join with this code:"), h("p", { class: "st-code num" }, `${c.code.slice(0, 4)} ${c.code.slice(4)}`),
        h("button", { class: "btn sm", type: "button", onclick: () => navigator.clipboard.writeText(c.code).then(() => toast("Code copied", "check"), () => toast("Copying is blocked here. Select the code instead.", "info")) }, icon("copy"), "Copy code")),
      h("section", { class: "panel cl-sec", "aria-labelledby": "cl-h-files" }, h("h2", { id: "cl-h-files" }, "Handed in"),
        files.length ? h("ul", { class: "cl-files" }, files.map((f) => fileRow(f, who[f.user_id]))) : h("p", { class: "muted" }, "No files yet. They appear here when a learner finishes a transfer step.")),
      h("section", { class: "panel cl-sec", "aria-labelledby": "cl-h-people" }, h("h2", { id: "cl-h-people" }, roster.length === 1 ? "1 learner" : `${roster.length} learners`),
        roster.length ? h("div", { class: "table wide" }, h("table", null,
          h("thead", null, h("tr", null, ["Learner", "XP", "Steps", "Last practiced", "Contact"].map((t) => h("th", { scope: "col" }, t)), h("th", { scope: "col" }, h("span", { class: "sr" }, "Remove")))),
          h("tbody", null, roster.map((r) => h("tr", null,
            h("td", null, h("span", { class: "cl-who" }, avatar(r.name, r.avatar, "", r.photo), r.name)), h("td", { class: "num" }, String(r.xp)), h("td", { class: "num" }, String(r.steps)), h("td", null, day(r.last_day && r.last_day + "T00:00")),
            h("td", null, r.email || h("span", { class: "muted" }, "Not shared"), r.bio ? h("span", { class: "muted small cl-bio" }, r.bio) : null),
            h("td", null, sure("Remove", `Remove ${r.name}? The class code changes too.`, "Remove", async () => { await ask(db.rpc("remove_student", { p_student: r.id })); toast(`${r.name} was removed. The class has a new code.`, "check"); redraw(); }))))))) : h("p", { class: "muted" }, "Nobody has joined yet.")),
      h("div", null, sure("Delete this class", "Learners keep their work. You lose access to it.", "Delete class", async () => { await must(db.from("classes").delete().eq("id", id)); toast("Class deleted", "check"); location.hash = "#/class"; })),
    ];
  }, explain);
}

function fileRow(f, name) {
  const box = h("textarea", { class: "input", rows: 2, maxlength: 1000, id: `cl-f-${f.id}`, value: f.feedback || "" });
  const save = h("button", { class: "btn sm", type: "button", onclick: () => busy(save, async () => {
    const rows = await ask(db.from("submissions").update({ feedback: box.value }).eq("id", f.id).select("id"));
    toast(rows.length ? "Feedback sent" : "That file was replaced. Reload to see the new one.", rows.length ? "check" : "info");
  }, oops) }, "Send feedback");
  return h("li", null,
    h("div", { class: "cl-file" },
      h("div", null, h("p", { class: "cl-name" }, `${name}, ${lessonName(f.lesson)}`), h("p", { class: "muted small" }, `${f.filename}, ${day(f.created_at)}`)),
      h("button", { class: "btn sm", type: "button", onclick: (e) => busy(e.currentTarget, () => download(f.path, f.filename), oops) }, icon("download"), "Download", h("span", { class: "sr" }, ` ${f.filename}`))),
    h("label", { class: "field", for: box.id }, h("span", { class: "small" }, "Feedback")), box, h("div", null, save));
}
