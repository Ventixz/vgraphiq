import test from "node:test";
import assert from "node:assert/strict";
import { clean, complete, score, get, lessonState, moduleProgress, xp, nextUp, badges, streak, wipe, set, logOut } from "../js/store.js";
import { findModule } from "../js/content/index.js";

test("damaged records are dropped entry by entry", () => {
  const c = clean({ user: { name: "A" }, best: { "bezier/1": "abc", "bezier/2": 90 }, quiz: { "pen/l1": null, "pen/l2": { right: 2, total: 3 } }, notes: { "pen/l3": 5 }, done: { "pen/l1/read": true }, files: { x: {} }, days: ["2026-12-25", "junk", 4] });
  assert.deepEqual([c.best, c.quiz, c.notes, c.done, c.files, c.days], [{ "bezier/2": 90 }, { "pen/l2": { right: 2, total: 3 } }, {}, {}, {}, ["2026-12-25"]]);
  for (const bad of [null, 3, "x", [], { days: {} }]) assert.equal(clean(bad).user, null);
});
test("a bad photo or demo record is dropped, the profile stays", () => {
  const photo = "data:image/jpeg;base64,AAAA";
  assert.equal(clean({ user: { name: "A", photo } }).user.photo, photo);
  for (const bad of ["https://x.test/a.jpg", "data:image/svg+xml;base64,AAAA", 5]) {
    const u = clean({ user: { name: "A", photo: bad, demo: { out: 3, twoFactorAt: "x" } }, prefs: { lastUser: { name: "B", photo: bad } } });
    assert.deepEqual([u.user.name, u.user.photo, u.user.demo.out, u.user.demo.twoFactorAt, u.prefs.lastUser], ["A", undefined, [], null, { name: "B" }]);
  }
});
test("a lesson unlocks only when the one before is finished", () => {
  wipe();
  const pen = findModule("pen"), [l1, l2] = pen.lessons;
  assert.equal(lessonState(pen, l2), "locked");
  for (const s of l1.steps) complete(`pen/l1/${s.id}`);
  assert.equal(lessonState(pen, l1), "done");
  assert.equal(lessonState(pen, l2), "open");
  assert.equal(nextUp().href, "#/m/pen/l2/read");
  assert.ok(moduleProgress(pen) > 0.3 && moduleProgress(pen) < 0.34);
  const before = xp();
  complete("pen/l1/read");
  assert.equal(xp(), before, "repeating a step earns nothing");
  assert.equal(streak().run, 1);
});
test("best scores never go down, and empty modules stay in preparation", () => {
  score("harmony", 500); score("harmony", 200);
  assert.equal(get().best.harmony, 500);
  const color = findModule("color");
  assert.equal(lessonState(color, color.lessons[2]), "soon");
  assert.equal(badges().length, 8);
});
test("logging out keeps the profile and progress, and a guest never replaces it", () => {
  set((st) => { st.user = { name: "Ana", email: "", bio: "", role: "Student" }; });
  complete("pen/about/glance"); logOut();
  assert.equal(get().user, null); assert.equal(get().prefs.lastUser.name, "Ana"); assert.ok(get().done["pen/about/glance"]);
  set((st) => { st.user = { name: "Guest", email: "", bio: "", role: "Student", guest: true }; }); logOut();
  assert.equal(get().prefs.lastUser.name, "Ana");
});
