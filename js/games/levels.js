// Ten stages from the prototype, on an 800 x 520 artboard. Node budgets for 2 to 5 are the prototype's own (7, 9, 10, 17).
const n = (x, y, ox, oy, ix, iy) => ({ x, y, ix, iy, ox, oy });          // out handle, then in handle
const ring = (cx, cy, r, k = r * 0.5523) => [
  n(cx, cy - r, cx + k, cy - r, cx - k, cy - r), n(cx + r, cy, cx + r, cy + k, cx + r, cy - k),
  n(cx, cy + r, cx - k, cy + r, cx + k, cy + r), n(cx - r, cy, cx - r, cy - k, cx - r, cy + k)];
const polar = (count, cx, cy, radius) => Array.from({ length: count }, (_, i) => {
  const a = (i / count) * 2 * Math.PI - Math.PI / 2, r = radius(i);
  return n(Math.round(cx + Math.cos(a) * r), Math.round(cy + Math.sin(a) * r));
});
const closed = (nodes) => ({ nodes, closed: true });

const car = [[510, 489, 545, 399], [693, 381, null, null, 599, 381], [740, 310, 768, 269], [893, 252, 981, 252, 805, 252], [1045, 310, null, null, 1018, 269], [1092, 381], [1163, 404], [1180, 489], [1180, 537],
  [1124, 537, 1124, 429], [961, 537, null, null, 961, 429], [728, 537, 728, 429], [566, 537, null, null, 566, 429], [510, 537]]
  .map((p) => n(...p.map((v, i) => (v == null ? undefined : Math.round(i % 2 ? (v - 420) * 0.93 + 275 : (v - 845) * 0.93 + 400)))));

export const LEVELS = [
  { name: "Corner", lesson: "l1", budget: 5, tip: "Click to place an anchor point. Three clicks finish this one.", model: [{ closed: false, nodes: [n(240, 90), n(560, 90), n(560, 430)] }] },
  { name: "Triangle", lesson: "l1", budget: 7, tip: "Click the first point again to close the path.", model: [closed([n(400, 70), n(610, 430), n(190, 430)])] },
  { name: "Square", lesson: "l1", budget: 9, tip: "Hold Shift, or turn on Constrain, to keep a line horizontal, vertical or at 45 degrees.", model: [closed([n(240, 100), n(560, 100), n(560, 420), n(240, 420)])] },
  { name: "Pentagon", lesson: "l1", budget: 10, tip: "Five corners, five points. Spare nodes earn more.", model: [closed(polar(5, 400, 275, () => 200))] },
  { name: "Star", lesson: "l1", budget: 17, tip: "Sixteen corners and only one node to spare. Undo gives a node back.", model: [closed(polar(16, 400, 260, (i) => (i % 2 ? 142 : 205)))] },
  { name: "Circle", lesson: "l2", budget: 6, tip: "Press and drag to pull handles. Put points at the extremes: top, right, bottom, left.", model: [closed(ring(400, 260, 175))] },
  { name: "Heart", lesson: "l2", budget: 6, tip: "The top and bottom are cusps. Hold Alt (or Unlink) and drag one handle on its own.", model: [closed([n(400, 160, 440, 90, 360, 90), n(570, 220, 570, 310, 570, 110), n(400, 440, 350, 390, 450, 390), n(230, 220, 230, 110, 230, 310)])] },
  { name: "Car", lesson: "l2", budget: 26, tip: "Body first, then each wheel. Click the point you just placed to drop its front handle before a straight line.", model: [closed(car), closed(ring(216, 384, 54)), closed(ring(583, 384, 54))] },
  { name: "Letter A", lesson: "l3", budget: 13, tip: "Trace the outside, close it, then the counter inside.", model: [closed([n(355, 60), n(445, 60), n(590, 460), n(505, 460), n(480, 385), n(320, 385), n(295, 460), n(210, 460)]), closed([n(400, 160), n(455, 312), n(345, 312)])] },
  { name: "Apple", lesson: "l3", budget: 8, tip: "Four points for the apple, two for the leaf. Unlink the handles at the dip.", model: [closed([n(400, 173, 498, 135, 302, 135), n(570, 262, 570, 373, 570, 152), n(400, 422, 322, 452, 478, 452), n(230, 262, 230, 152, 230, 373)]), closed([n(398, 139, 381, 99, 432, 139), n(479, 69, 476, 112, 436, 65)])] },
];
