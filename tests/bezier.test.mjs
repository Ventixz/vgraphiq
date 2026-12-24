import test from "node:test";
import assert from "node:assert/strict";
import { grade, constrain, pathD, countNodes } from "../js/games/bezier-core.js";
import { LEVELS } from "../js/games/levels.js";

const copy = (v) => structuredClone(v);

test("tracing the model passes every level with full marks", () => {
  LEVELS.forEach((l, i) => {
    const r = grade(copy(l.model), l);
    assert.ok(r.pass, `level ${i + 1}`);
    assert.equal(r.points, 100, `level ${i + 1}`);
    assert.ok(countNodes(l.model) <= l.budget);
  });
});
test("drawing the other way round also passes", () => {
  for (const l of LEVELS) {
    const back = l.model.map((p) => ({ closed: p.closed, nodes: [...p.nodes].reverse().map((n) => ({ x: n.x, y: n.y, ix: n.ox, iy: n.oy, ox: n.ix, oy: n.iy })) }));
    assert.ok(grade(back, l).pass);
  }
});
test("missing, stray and unclosed work is refused", () => {
  const sq = LEVELS[2];
  const open = copy(sq.model); open[0].closed = false;
  assert.equal(grade(open, sq).points, 0);
  const off = copy(sq.model); off[0].nodes[1].x += 40;
  assert.ok(!grade(off, sq).pass);
  assert.ok(!grade([], sq).pass);
  const carNoWheel = copy(LEVELS[7].model).slice(0, 2);
  assert.ok(!grade(carNoWheel, LEVELS[7]).pass);
  const stray = [...copy(sq.model), { closed: false, nodes: [{ x: 20, y: 20 }, { x: 200, y: 20 }] }];
  assert.ok(!grade(stray, sq).pass);
});
test("a circle drawn with corners fails, and extra nodes cost points", () => {
  const c = LEVELS[5], flat = copy(c.model);
  flat[0].nodes.forEach((n) => { n.ix = n.iy = n.ox = n.oy = null; });
  assert.ok(!grade(flat, c).pass);
  const sq = LEVELS[2], extra = copy(sq.model);
  extra[0].nodes.splice(1, 0, { x: 400, y: 100 });
  const r = grade(extra, sq);
  assert.ok(r.pass && r.points < 100 && r.points >= 70);
});
test("helpers", () => {
  const [x, y] = constrain(100, 8);
  assert.ok(Math.abs(y) < 1e-9 && x > 100);
  assert.equal(pathD([], true), "");
  assert.equal(pathD([{ x: 0, y: 0 }, { x: 10, y: 0 }], false), "M0 0L10 0");
});
