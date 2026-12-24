// The VQ monogram as a real editable path: it draws itself once, then its anchors can be pulled and spring home.
import { h, s, spring, calm } from "./ui.js";
import { monoGradient, TAIL } from "./logo.js";
import { pathD } from "./games/bezier-core.js";

const C = [513, 398], R = 137.5, K = 0.5523 * R;
const REST = [
  { x: 163, y: 257 },
  { x: 300, y: 543 },
  { x: 386.9, y: 343.2, ox: 408, oy: 294.6 },
  { x: C[0], y: C[1] - R, ix: C[0] - 53, iy: C[1] - R, ox: C[0] + K, oy: C[1] - R },
  { x: C[0] + R, y: C[1], ix: C[0] + R, iy: C[1] - K, ox: C[0] + R, oy: C[1] + K },
  { x: C[0], y: C[1] + R, ix: C[0] + K, iy: C[1] + R, ox: C[0] - 60, oy: C[1] + R },
  { x: 380.2, y: 433.6, ix: 395, iy: 489 },
];
const HANDLES = [0, 1, 3, 4, 5];

export function liveMark() {
  const off = REST.map(() => ({ x: 0, y: 0 }));
  const path = s("path", { class: "lm-path", pathLength: 1, stroke: "url(#lm-g)", "stroke-width": 72, "stroke-linecap": "round" });
  const spine = s("path", { class: "lm-spine" });
  const arms = s("path", { class: "lm-arms" });
  const dots = HANDLES.map((i) => s("rect", { class: "lm-dot", width: 17, height: 17, rx: 2, "data-i": i }));
  const live = () => REST.map((n, i) => {
    const { x, y } = off[i];
    return { x: n.x + x, y: n.y + y, ix: n.ix == null ? null : n.ix + x, iy: n.iy == null ? null : n.iy + y, ox: n.ox == null ? null : n.ox + x, oy: n.oy == null ? null : n.oy + y };
  });
  const draw = () => {
    const nodes = live(), d = pathD(nodes, false);
    path.setAttribute("d", d); spine.setAttribute("d", d);
    arms.setAttribute("d", [3, 4, 5].map((i) => `M${nodes[i].ix} ${nodes[i].iy}L${nodes[i].ox} ${nodes[i].oy}`).join(""));
    HANDLES.forEach((i, k) => { dots[k].setAttribute("x", nodes[i].x - 8.5); dots[k].setAttribute("y", nodes[i].y - 8.5); });
  };
  const svg = s("svg", { viewBox: "90 190 650 420", class: "live-mark" + (calm() ? "" : " drawing"), role: "img", "aria-label": "VQ monogram drawn as a pen path. Drag an anchor to bend it.", fill: "none", "stroke-linejoin": "round" },
    s("defs", null, monoGradient("lm-g"),
      s("mask", { id: "lm-m", maskUnits: "userSpaceOnUse", x: -300, y: -200, width: 1500, height: 1200 },
        s("rect", { x: -300, y: -200, width: 1500, height: 1200, fill: "#fff" }), s("path", { d: TAIL, stroke: "#000", "stroke-width": 96, "stroke-linecap": "round" }))),
    s("g", { mask: "url(#lm-m)" }, path),
    s("path", { class: "lm-tail", pathLength: 1, d: TAIL, stroke: "url(#lm-g)", "stroke-width": 66, "stroke-linecap": "round" }),
    s("g", { class: "lm-ui" }, spine, arms, dots));

  const springs = REST.map((_, i) => ["x", "y"].map((a) => spring(0, (v) => { off[i][a] = v; draw(); }, { damping: 0.45, response: 0.5 })));
  let grab = null;
  const at = (e) => { const p = new DOMPoint(e.clientX, e.clientY).matrixTransform(svg.getScreenCTM().inverse()); return [p.x, p.y]; };
  svg.addEventListener("pointerdown", (e) => {
    if (grab) return;
    const [x, y] = at(e);
    const near = HANDLES.map((i) => [i, Math.hypot(REST[i].x + off[i].x - x, REST[i].y + off[i].y - y)]).sort((a, b) => a[1] - b[1])[0];
    if (near[1] > 48) return;
    const i = near[0];
    springs[i].forEach((sp) => sp.stop());
    svg.setPointerCapture(e.pointerId);
    grab = { id: e.pointerId, i, dx: off[i].x - x, dy: off[i].y - y, vx: 0, vy: 0, px: x, py: y, t: e.timeStamp };
    svg.classList.add("grabbing");
  });
  svg.addEventListener("pointermove", (e) => {
    if (e.pointerId !== grab?.id) return;
    const [x, y] = at(e), dt = Math.max(1, e.timeStamp - grab.t) / 1000;
    grab.vx = (x - grab.px) / dt; grab.vy = (y - grab.py) / dt;
    Object.assign(grab, { px: x, py: y, t: e.timeStamp });
    springs[grab.i][0].set(x + grab.dx); springs[grab.i][1].set(y + grab.dy);
  });
  const drop = (e) => {
    if (e.pointerId !== grab?.id) return;
    springs[grab.i][0].to(0, grab.vx); springs[grab.i][1].to(0, grab.vy);
    grab = null; svg.classList.remove("grabbing");
  };
  svg.addEventListener("pointerup", drop); svg.addEventListener("pointercancel", drop);
  draw();
  const fig = h("figure", { class: "live" }, svg, h("figcaption", { class: "small" }, "It's a real path. Pull an anchor."));
  fig.cleanup = () => springs.flat().forEach((sp) => sp.stop());
  return fig;
}
