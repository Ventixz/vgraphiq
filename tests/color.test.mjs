import { test } from "node:test";
import assert from "node:assert/strict";
import {
  hsbToRgb, rgbToHex, hsbToHex, hexToRgb, hueDelta, oklab, oklabDistance, matchScore,
  contrast, readableOn, SCHEMES, degrees, isScheme, isBalanced, makeRound, gaps,
} from "../js/games/color-core.js";

// Small seeded generator so makeRound is repeatable.
const seeded = (seed) => () => ((seed = (seed * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff);

test("hsbToRgb converts the primaries and greys", () => {
  assert.deepEqual(hsbToRgb(0, 100, 100), [255, 0, 0]);
  assert.deepEqual(hsbToRgb(120, 100, 100), [0, 255, 0]);
  assert.deepEqual(hsbToRgb(240, 100, 100), [0, 0, 255]);
  assert.deepEqual(hsbToRgb(200, 0, 50), [128, 128, 128]);
  assert.deepEqual(hsbToRgb(200, 100, 0), [0, 0, 0]);
});

test("hue 0 and hue 360 are the same color", () => {
  assert.equal(hsbToHex(0, 80, 70), hsbToHex(360, 80, 70));
  assert.equal(hsbToHex(-120, 80, 70), hsbToHex(240, 80, 70));
});

test("rgbToHex pads and uppercases; hexToRgb round-trips", () => {
  assert.equal(rgbToHex([0, 15, 255]), "#000FFF");
  assert.deepEqual(hexToRgb("#1F4E79"), [31, 78, 121]);
  assert.equal(rgbToHex(hexToRgb("#E86F51")), "#E86F51");
});

test("hueDelta takes the shortest way round", () => {
  assert.equal(hueDelta(350, 10), -20);
  assert.equal(hueDelta(10, 350), 20);
  assert.equal(hueDelta(0, 360), 0);
  assert.equal(hueDelta(180, 0), -180);
});

test("oklab: white is L 1 and black is L 0", () => {
  const [lw] = oklab([255, 255, 255]);
  const [lb] = oklab([0, 0, 0]);
  assert.ok(Math.abs(lw - 1) < 1e-6);
  assert.ok(Math.abs(lb) < 1e-6);
});

test("oklabDistance is zero for identical colors and symmetric", () => {
  assert.equal(oklabDistance("#4F6D61", "#4F6D61"), 0);
  assert.ok(Math.abs(oklabDistance("#E86F51", "#1F4E79") - oklabDistance("#1F4E79", "#E86F51")) < 1e-12);
});

test("matchScore: perfect match is 200", () => {
  assert.equal(matchScore("#E86F51", "#E86F51"), 200);
  assert.equal(matchScore(hsbToHex(0, 80, 70), hsbToHex(360, 80, 70)), 200);
});

test("matchScore: close match scores high, far match scores near 0, and it falls as distance grows", () => {
  const near = matchScore(hsbToHex(200, 60, 80), hsbToHex(204, 60, 80));
  const mid = matchScore(hsbToHex(200, 60, 80), hsbToHex(230, 60, 80));
  const far = matchScore(hsbToHex(200, 60, 80), hsbToHex(20, 60, 80));
  assert.ok(near >= 150, `near was ${near}`);
  assert.ok(near > mid && mid > far, `${near} > ${mid} > ${far}`);
  assert.ok(far <= 2, `far was ${far}`);
  assert.ok(matchScore("#000000", "#FFFFFF") === 0);
});

test("contrast: black on white is 21, order does not matter", () => {
  assert.ok(Math.abs(contrast("#000000", "#FFFFFF") - 21) < 1e-9);
  assert.equal(contrast("#1F4E79", "#FFFFFF"), contrast("#FFFFFF", "#1F4E79"));
});

test("readableOn picks white on deep colors and black on pale ones", () => {
  assert.equal(readableOn("#1F4E79"), "#FFFFFF");
  assert.equal(readableOn("#EFE8DF"), "#000000");
});

test("degrees lists the true angles for each scheme", () => {
  assert.deepEqual(degrees("triadic"), [120, 240]);
  assert.deepEqual(degrees("square"), [90, 180, 270]);
  assert.deepEqual(degrees("split-complementary"), [150, 210]);
});

test("isScheme accepts the right set from any base, in any order", () => {
  assert.equal(isScheme([0, 4, 8], 0, "triadic"), true);
  assert.equal(isScheme([8, 0, 4], 0, "triadic"), true);
  assert.equal(isScheme([3, 7, 11], 3, "triadic"), true, "triadic from base 3 wraps");
  assert.equal(isScheme([9, 3, 6, 0], 0, "square"), true);
  assert.equal(isScheme([5, 7, 0], 0, "split-complementary"), true);
});

test("isScheme rejects wrong placements, duplicates, extras and a missing base", () => {
  assert.equal(isScheme([0, 4, 7], 0, "triadic"), false, "one wedge off");
  assert.equal(isScheme([0, 4, 4], 0, "triadic"), false, "duplicate wedge");
  assert.equal(isScheme([0, 4, 8, 9], 0, "triadic"), false, "extra wedge");
  assert.equal(isScheme([4, 8, 1], 0, "triadic"), false, "base missing");
  assert.equal(isScheme([0, 6], 0, "triadic"), false, "too few wedges");
  assert.equal(isScheme([0, 3, 6, 9], 0, "triadic"), false, "square is not triadic");
  assert.equal(isScheme([0, 4, 8], 0, "nonsense"), false);
});

test("SCHEMES offsets start at the base and stay inside one turn", () => {
  for (const [key, sch] of Object.entries(SCHEMES)) {
    assert.equal(sch.offsets[0], 0, key);
    assert.ok(sch.offsets.every((o) => o >= 0 && o < 12), key);
  }
});

test("isBalanced needs 60, 30, 10 in canonical swatch order", () => {
  assert.equal(isBalanced([60, 30, 10]), true);
  assert.equal(isBalanced([30, 60, 10]), false, "swapped dominant and secondary");
  assert.equal(isBalanced([60, 10, 30]), false);
  assert.equal(isBalanced([60, 30]), false, "too short");
});

test("makeRound: first round changes only the hue", () => {
  const rng = seeded(7);
  for (let i = 0; i < 50; i++) {
    const { target, start } = makeRound(true, rng);
    assert.equal(start.s, target.s);
    assert.equal(start.b, target.b);
    const gap = Math.abs(hueDelta(start.h, target.h));
    assert.ok(gap >= 40 && gap <= 90, `hue gap ${gap} should be 40 to 90`);
  }
});

test("makeRound: targets stay in the stated ranges and starts never land on the target", () => {
  const rng = seeded(42);
  for (let i = 0; i < 200; i++) {
    const { target, start } = makeRound(false, rng);
    assert.ok(target.h >= 0 && target.h <= 359);
    assert.ok(target.s >= 35 && target.s <= 95);
    assert.ok(target.b >= 45 && target.b <= 95);
    const score = matchScore(hsbToHex(start.h, start.s, start.b), hsbToHex(target.h, target.s, target.b));
    assert.ok(score <= 120, `start scored ${score}`);
  }
});

test("gaps reports target minus mine with hue on the short turn", () => {
  assert.deepEqual(gaps({ h: 12, s: 60, b: 80 }, { h: 350, s: 70, b: 68 }), { h: 22, s: -10, b: 12 });
});
