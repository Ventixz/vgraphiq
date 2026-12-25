import test from "node:test";
import assert from "node:assert/strict";
import { diff, merge, isEmpty, empty } from "../js/sync-core.js";

const A = { done: { "pen/l1/read": 100 }, best: { harmony: 500 }, quiz: { "pen/l1": { right: 2, total: 3 } }, notes: { "pen/l3": "one" }, days: ["2026-12-01"] };
const B = { done: { "pen/l1/read": 50, "pen/l1/drill": 70 }, best: { harmony: 300, "bezier/1": 90 }, quiz: { "pen/l1": { right: 3, total: 3 } }, notes: { "pen/l3": "two" }, days: ["2026-12-01", "2026-12-03"] };

test("only better or newer entries are sent", () => {
  assert.deepEqual(diff(B, A), { done: { "pen/l1/read": 50, "pen/l1/drill": 70 }, best: { "bezier/1": 90 }, quiz: { "pen/l1": { right: 3, total: 3 } }, notes: { "pen/l3": "two" }, days: ["2026-12-03"] });
  assert.ok(isEmpty(diff(A, A))); assert.ok(isEmpty(diff(empty(), A)), "a fresh device sends nothing, so it erases nothing");
});
test("two devices end with the best of both, in either order", () => {
  const want = { done: { "pen/l1/read": 50, "pen/l1/drill": 70 }, best: { harmony: 500, "bezier/1": 90 }, quiz: { "pen/l1": { right: 3, total: 3 } }, days: ["2026-12-01", "2026-12-03"] };
  const { notes, ...ab } = merge(A, B), { notes: older, ...ba } = merge(B, A);
  assert.deepEqual(ab, want); assert.deepEqual(ba, want);
  assert.equal(notes["pen/l3"], "two"); assert.equal(older["pen/l3"], "one");
  assert.deepEqual(merge(A, empty()), A);
});
