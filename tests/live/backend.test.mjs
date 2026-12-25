// What the database lets people do, and mostly what it refuses. Runs against a local Supabase stack.
import test from "node:test";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { admin, anon, person, signIn, totp } from "./kit.mjs";

const TABLES = ["profiles", "classes", "steps", "scores", "quiz_results", "notes", "practice_days", "submissions"];
const ok = ({ data, error }) => { assert.equal(error, null, error?.message); return data; };
const refused = ({ data, error }, why) => assert.ok(error || !data || data.length === 0, `${why} was allowed: ${JSON.stringify(data)}`);
const failsWith = ({ error }, text) => assert.match(error?.message || "no error", text);
const slot = (c, lesson = "pen/l1", n = 0) => `${c.me}/${lesson.replace("/", "-")}-${n}`;
const swap = (c, lesson, path, name = "Work.svg", size = 6) => c.rpc("hand_in", { p_lesson: lesson, p_path: path, p_filename: name, p_size: size });
const upload = (c, path, body = "<svg/>") => c.storage.from("submissions").upload(path, new Blob([body]), { contentType: "application/octet-stream" });
async function handIn(c, lesson = "pen/l1") {
  const path = slot(c, lesson);
  ok(await upload(c, path));
  ok(await swap(c, lesson, path));
  return path;
}

test("signed out visitors get nothing", async () => {
  const c = anon();
  for (const t of TABLES) refused(await c.from(t).select("*"), `anon read of ${t}`);
  for (const fn of ["sync_progress", "class_board", "my_sessions", "delete_account", "leave_class"]) assert.ok((await c.rpc(fn)).error, fn);
  refused(await c.storage.from("submissions").list(), "anon file list");
  assert.ok((await c.schema("private").from("x").select()).error);
});

test("a learner cannot read or change another learner", async () => {
  const [a, b] = await Promise.all([person("Ana"), person("Ben")]);
  ok(await a.rpc("sync_progress", { p: { done: { "pen/l1/read": Date.now() }, best: { "bezier/1": 90 }, notes: { "pen/l3": "private thoughts" }, days: ["2026-12-25"] } }));
  const path = await handIn(a);
  for (const t of TABLES.filter((x) => x !== "classes" && x !== "profiles")) refused(await b.from(t).select("*"), `reading ${t}`);
  assert.deepEqual(ok(await b.from("profiles").select("id")).map((p) => p.id), [b.me]);
  refused(await b.from("profiles").update({ name: "Hacked" }).eq("id", a.me).select(), "renaming someone");
  for (const t of ["steps", "scores", "notes"]) assert.ok((await b.from(t).insert({ user_id: b.me })).error, `direct write to ${t}`);
  refused(await b.from("submissions").delete().eq("user_id", a.me).select(), "deleting someone's hand-in");
  assert.ok((await b.storage.from("submissions").download(path)).error, "downloading someone's file");
  await b.storage.from("submissions").remove([path]);
  ok(await a.storage.from("submissions").download(path));
  assert.ok((await upload(b, slot(a, "pen/l2"))).error, "uploading into someone's folder");
});

test("choosing Instructor grants nothing, and protected columns stay protected", async () => {
  const [a, b] = await Promise.all([person("Ana"), person("Fake")]);
  await handIn(a);
  ok(await b.from("profiles").update({ role: "Instructor" }).eq("id", b.me));
  refused(await b.from("submissions").select("*"), "self-made instructor reading files");
  const { data: cls } = await a.from("classes").insert({ name: "Real class" }).select().single();
  for (const patch of [{ class_id: cls.id }, { id: a.me }, { created_at: "2020-01-01" }]) assert.ok((await b.from("profiles").update(patch).eq("id", b.me)).error, JSON.stringify(patch));
  assert.ok((await b.from("classes").insert({ name: "x", owner_id: a.me })).error);
  assert.ok((await b.from("classes").insert({ name: "x", code: "AAAAAAAA" })).error);
  for (const bad of [{ role: "admin" }, { name: " " }, { photo: "https://example.com/a.jpg" }, { photo: "data:image/svg+xml;base64,AAAA" }, { bio: "x".repeat(161) }]) assert.ok((await b.from("profiles").update(bad).eq("id", b.me)).error, JSON.stringify(bad));
});

test("a class owner sees only their own class, and only while a learner is in it", async () => {
  const [teacher, other, s1, s2] = await Promise.all([person("Teacher"), person("Other"), person("Sam"), person("Tess")]);
  const cls = ok(await teacher.from("classes").insert({ name: "VGD 1" }).select().single());
  assert.match(cls.code, /^[A-Z2-9]{8}$/);
  ok(await other.from("classes").insert({ name: "VGD 2" }));
  refused(await s1.from("classes").select("*"), "seeing a class before joining");
  failsWith(await s1.rpc("join_class", { p_code: "ZZZZZZZZ" }), /class_not_found/);
  failsWith(await teacher.rpc("join_class", { p_code: cls.code }), /own_class/);
  assert.equal(ok(await s1.rpc("join_class", { p_code: ` ${cls.code.toLowerCase().slice(0, 4)}-${cls.code.slice(4)} ` })).name, "VGD 1");
  ok(await s2.rpc("join_class", { p_code: cls.code }));
  ok(await s1.rpc("sync_progress", { p: { done: { "pen/l1/read": Date.now(), "pen/l1/drill": Date.now(), "pen/about/tesda": Date.now() }, best: { "bezier/1": 94, "bezier/2": 91 } } }));
  const path = await handIn(s1);

  const roster = ok(await teacher.rpc("class_roster", { p_class: cls.id }));
  assert.deepEqual(roster.map((r) => [r.name, r.xp, r.steps, r.email]), [["Sam", 129, 2, null], ["Tess", 0, 0, null]]);
  ok(await s1.from("profiles").update({ show_personal: true }).eq("id", s1.me));
  assert.equal(ok(await teacher.rpc("class_roster", { p_class: cls.id }))[0].email, s1.email);
  failsWith(await other.rpc("class_roster", { p_class: cls.id }), /not_your_class/);
  failsWith(await s2.rpc("class_roster", { p_class: cls.id }), /not_your_class/);

  assert.equal(ok(await teacher.from("submissions").select("*")).length, 1);
  assert.equal(await ok(await teacher.storage.from("submissions").download(path)).text(), "<svg/>");
  for (const c of [teacher, s1]) {
    assert.ok((await c.storage.from("submissions").createSignedUrl(path, 1e8)).error, "a link that outlives access");
    const many = await c.storage.from("submissions").createSignedUrls([path], 1e8);
    assert.ok(many.error || many.data.every((d) => !d.signedUrl), "links that outlive access");
  }
  for (const c of [other, s2]) { refused(await c.from("submissions").select("*"), "file list"); assert.ok((await c.storage.from("submissions").download(path)).error); }

  ok(await teacher.from("submissions").update({ feedback: " Clean nodes. " }).eq("path", path));
  assert.ok((await teacher.from("submissions").update({ filename: "x" }).eq("path", path)).error, "teacher editing the hand-in");
  refused(await s1.from("submissions").update({ feedback: "A+" }).eq("path", path).select(), "learner writing feedback");
  const seen = ok(await s1.from("submissions").select("feedback,reviewed_at").single());
  assert.equal(seen.feedback, "Clean nodes."); assert.ok(seen.reviewed_at);

  failsWith(await other.rpc("remove_student", { p_student: s1.me }), /not_your_student/);
  ok(await teacher.rpc("remove_student", { p_student: s2.me }));
  failsWith(await s2.rpc("join_class", { p_code: cls.code }), /class_not_found/);
  ok(await s1.rpc("leave_class"));
  refused(await teacher.from("submissions").select("*"), "reading files after the learner left");
  assert.ok((await teacher.storage.from("submissions").download(path)).error);
});

test("the board respects the privacy switches", async () => {
  const [teacher, a, b] = await Promise.all([person("Teacher"), person("Ana"), person("Ben")]);
  const cls = ok(await teacher.from("classes").insert({ name: "Board" }).select().single());
  for (const c of [a, b]) ok(await c.rpc("join_class", { p_code: cls.code }));
  ok(await a.rpc("sync_progress", { p: { done: { "pen/l1/read": Date.now() } } }));
  let row = ok(await b.rpc("class_board")).find((r) => !r.me);
  assert.deepEqual([row.name, row.xp], ["Ana", 40]);
  ok(await a.from("profiles").update({ show_profile: false, show_activity: false }).eq("id", a.me));
  row = ok(await b.rpc("class_board")).find((r) => !r.me);
  assert.deepEqual([row.name, row.xp, row.photo], ["Hidden learner", null, null]);
  assert.equal(JSON.stringify(ok(await b.rpc("class_board"))).includes(a.me), false);
  assert.equal(ok(await a.rpc("class_board")).find((r) => r.me).name, "Ana");
});

test("a hand-in cannot point at another person's file", async () => {
  const [victim, thief, friend] = await Promise.all([person("Victim"), person("Thief"), person("Friend")]);
  const path = await handIn(victim);
  const cls = ok(await thief.from("classes").insert({ name: "Trap" }).select().single());
  ok(await friend.rpc("join_class", { p_code: cls.code }));
  assert.ok((await friend.from("submissions").insert({ lesson: "pen/l1", path, filename: "x.svg", size: 1 })).error);
  for (const p of [path, `${friend.me}/../${path}`, slot(friend)]) assert.ok((await swap(friend, "pen/l1", p)).error, p);
  assert.ok((await thief.storage.from("submissions").download(path)).error);
  for (const bad of ["evil.html", "pen-l1-2", "pen-l9-0", "a/pen-l1-0", "pen-l1-0.exe"]) assert.ok((await upload(friend, `${friend.me}/${bad}`)).error, bad);
  ok(await upload(friend, slot(friend)));
  for (const name of ["Final.exe", "Final.svg.exe", "a/b.svg", "gnp\u202e.svg", "tab\t.svg", ".."]) assert.ok((await swap(friend, "pen/l1", slot(friend), name)).error, JSON.stringify(name));
  assert.ok((await swap(friend, "pen/l2", slot(friend))).error, "a file from another lesson");
  ok(await swap(friend, "pen/l1", slot(friend), "Ñandú final (2).SVG"));
});

test("merging keeps the better value and skips nonsense", async () => {
  const a = await person("Merge"), t = Date.UTC(2026, 11, 1);
  ok(await a.rpc("sync_progress", { p: { done: { "pen/l1/read": t }, best: { harmony: 500 }, quiz: { "pen/l1": { right: 3, total: 3 } }, days: ["2026-12-01"] } }));
  const all = ok(await a.rpc("sync_progress", { p: { done: { "pen/l1/read": Date.now(), "x/y/z": 1, "pen/l1/drill": "soon" }, best: { harmony: 200, "color-match": 5000, "bezier/99": 5 }, quiz: { "pen/l1": { right: 1, total: 3 }, "pen/l2": 7 }, notes: { "pen/l3": 5 }, days: ["2026-12-02", "junk", "1999-01-01", null] } }));
  assert.equal(all.done["pen/l1/read"], t);
  assert.deepEqual([Object.keys(all.done).sort(), all.best, all.quiz, all.notes, all.days], [["pen/l1/drill", "pen/l1/read"], { harmony: 500 }, { "pen/l1": { right: 3, total: 3 } }, {}, ["2026-12-01", "2026-12-02"]]);
  const b = await person("Tab");
  failsWith(await b.rpc("sync_progress", { p: { user: a.me, best: { harmony: 700 } } }), /other_account/);
  for (const odd of [null, [], "x", { done: [], best: 3, days: {} }]) ok(await a.rpc("sync_progress", { p: odd }));
  assert.ok((await a.rpc("sync_progress", { p: { notes: { "pen/l3": "x".repeat(300000) } } })).error);
  ok(await a.rpc("erase_progress"));
  assert.deepEqual(ok(await a.rpc("sync_progress")), { done: {}, best: {}, quiz: {}, notes: {}, days: [] });
});

test("with two-factor on, a password alone opens nothing", async () => {
  const a = await person("Mfa");
  await handIn(a);
  const f = ok(await a.auth.mfa.enroll({ factorType: "totp" }));
  assert.match(f.totp.qr_code, /^data:image\/svg\+xml/);
  ok(await a.auth.mfa.challengeAndVerify({ factorId: f.id, code: totp(f.totp.secret) }));
  assert.equal(ok(await a.from("profiles").select("id")).length, 1);

  const half = await signIn(a.email, a.password); // password only
  for (const t of TABLES) refused(await half.from(t).select("*"), `${t} without the code`);
  for (const [fn, args] of [["sync_progress"], ["class_board"], ["my_sessions"], ["delete_account"], ["erase_progress"], ["join_class", { p_code: "x" }]]) failsWith(await half.rpc(fn, args), /mfa_required/);
  refused(await half.storage.from("submissions").list(half.me), "files without the code");
  assert.ok((await upload(half, slot(half, "pen/l2"))).error);
  assert.ok((await half.auth.mfa.unenroll({ factorId: f.id })).error, "turning two-factor off without the code");
  assert.ok((await half.auth.updateUser({ password: randomUUID(), current_password: a.password })).error, "changing the password without the code");
  const next = totp(f.totp.secret, Date.now() + 30000);
  ok(await half.auth.mfa.challengeAndVerify({ factorId: f.id, code: next }));
  assert.equal(ok(await half.from("profiles").select("id")).length, 1);
});

test("signing out a device cuts it off at once", async () => {
  const a = await person("Devices"), b = await signIn(a.email, a.password), stranger = await person("Stranger");
  const list = ok(await a.rpc("my_sessions"));
  assert.equal(list.length, 2); assert.equal(list.filter((s) => s.current).length, 1);
  const other = list.find((s) => !s.current).id;
  ok(await stranger.rpc("end_session", { p_id: other }));
  assert.equal(ok(await b.from("profiles").select("id")).length, 1, "a stranger ended someone's session");
  ok(await a.rpc("end_session", { p_id: other }));
  failsWith(await b.rpc("sync_progress"), /session_ended/);
  refused(await b.from("profiles").select("id"), "a signed out device");
  assert.ok((await b.auth.refreshSession()).error);
});

test("changing a password needs the current one", async () => {
  const a = await person("Pass"), next = randomUUID();
  assert.equal((await a.auth.updateUser({ password: next })).error?.code, "current_password_required");
  assert.equal((await a.auth.updateUser({ password: next, current_password: "wrong-password" })).error?.code, "current_password_invalid");
  assert.ok((await a.auth.updateUser({ password: "short", current_password: a.password })).error);
  ok(await a.auth.updateUser({ password: next, current_password: a.password }));
  await assert.rejects(signIn(a.email, a.password));
  await signIn(a.email, next);
});

test("deleting an account removes everything, after the files", async () => {
  const [a, b] = await Promise.all([person("Gone"), person("Stays")]);
  const cls = ok(await a.from("classes").insert({ name: "Mine" }).select().single());
  ok(await b.rpc("join_class", { p_code: cls.code }));
  ok(await a.rpc("sync_progress", { p: { done: { "pen/l1/read": Date.now() } } }));
  const path = await handIn(a);
  failsWith(await a.rpc("delete_account"), /files_remain/);
  ok(await a.storage.from("submissions").remove([path]));
  ok(await a.rpc("delete_account"));
  await assert.rejects(signIn(a.email, a.password));
  assert.ok((await admin.auth.admin.getUserById(a.me)).error);
  assert.equal(ok(await b.from("profiles").select("class_id").single()).class_id, null);
});

test("replacing a file swaps it in one step", async () => {
  const a = await person("Swap"), first = await handIn(a), second = slot(a, "pen/l1", 1);
  assert.ok((await swap(a, "pen/l1", second)).error, "a file that was never uploaded");
  assert.equal(ok(await a.from("submissions").select("path").single()).path, first, "the old one is still there after a failed swap");
  ok(await upload(a, second, "<svg>2</svg>"));
  assert.equal(ok(await swap(a, "pen/l1", second)), first);
  assert.equal(ok(await a.from("submissions").select("path").single()).path, second);
});

test("limits hold against bulk requests and minted tokens", async () => {
  const a = await person("Many"), rows = (n) => Array.from({ length: n }, (_, i) => ({ name: `C${i}` }));
  failsWith(await a.from("classes").insert(rows(21)), /too_many_classes/);
  ok(await a.from("classes").insert(rows(19)));
  await Promise.all(rows(6).map((r) => a.from("classes").insert(r)));
  assert.equal(ok(await a.from("classes").select("id")).length, 20);
  assert.ok((await a.storage.from("submissions").createSignedUploadUrl(slot(a))).error, "an upload token that outlives the session");
  ok(await upload(a, slot(a)));
  assert.ok((await a.storage.from("submissions").upload(slot(a), new Blob(["x"]), { upsert: true })).error, "overwriting in place");
  assert.ok((await upload(a, slot(a, "pen/l2"), "x".repeat(10485761))).error, "a file over 10 MB");
});
