// Lesson diagrams for the pen module. Each is a small live path the learner can pull apart, then put back.
import { h, s, icon, spring, clamp } from "../ui.js";
import { pathD } from "../games/bezier-core.js";

const W = 420, H = 290;
const n = (x, y, ox, oy, ix, iy, link = true) => ({ x, y, ox: ox ?? null, oy: oy ?? null, ix: ix ?? null, iy: iy ?? null, link });
const circle = (cx, cy, r, k = r * 0.5523) => [n(cx, cy - r, cx + k, cy - r, cx - k, cy - r), n(cx + r, cy, cx + r, cy + k, cx + r, cy - k), n(cx, cy + r, cx - k, cy + r, cx + k, cy + r), n(cx - r, cy, cx - r, cy - k, cx - r, cy + k)];
let uid = 0;

/**
 * opts: paths [{nodes, closed}], label, hint, focus (index of the node to halo), fill, glow, extra(api) -> controls, readout(paths) -> string
 */
function live({ still }, opts) {
  const home = opts.paths, id = "pd" + ++uid;
  let paths = structuredClone(home), drag = null, dirty = false;
  const fillP = s("path", { class: "pd-fill", d: "" }), glow = s("path", { class: "pd-glow" }), line = s("path", { class: "pd-line" }), halo = s("circle", { class: "pd-halo", r: 22 }), under = s("g"), over = s("g", { class: "pd-points" });
  const svg = s("svg", { viewBox: `0 0 ${W} ${H}`, class: "pd-svg", role: still ? "img" : "group", "aria-label": opts.label },
    s("defs", null, s("pattern", { id, width: 30, height: 30, patternUnits: "userSpaceOnUse" }, s("path", { class: "pd-grid", d: "M30 0H0V30" }))),
    s("rect", { x: -W, y: -H, width: 3 * W, height: 3 * H, fill: `url(#${id})` }), fillP, glow, halo, line, under, over);
  const out = opts.readout && !still ? h("p", { class: "pd-readout num", "aria-live": "off" }) : null;

  // one element per point, reused so focus and capture survive redraws
  const points = [];
  paths.forEach((p, pi) => p.nodes.forEach((q, ni) => {
    for (const k of ["i", "o"]) if (q[k + "x"] != null) {
      const arm = s("line", { class: "pd-arm" }), dot = s("circle", { class: "pd-handle", r: 6 });
      under.append(arm); over.append(dot); points.push({ pi, ni, k, dot, arm });
    }
    const dot = s("rect", { class: "pd-node", width: 12, height: 12 });
    over.append(dot); points.push({ pi, ni, k: null, dot });
  }));

  function draw() {
    const d = paths.map((p) => pathD(p.nodes, p.closed)).join("");
    line.setAttribute("d", d);
    fillP.setAttribute("d", paths.filter((p) => p.closed && opts.fill).map((p) => pathD(p.nodes, true)).join(""));
    glow.setAttribute("d", opts.glow ? d : "");
    if (opts.focus != null) { const f = paths[0].nodes[opts.focus]; halo.setAttribute("cx", f.x); halo.setAttribute("cy", f.y); } else halo.setAttribute("hidden", "");
    for (const { pi, ni, k, dot, arm } of points) {
      const q = paths[pi].nodes[ni];
      const gone = k && q[k + "x"] == null;
      dot.toggleAttribute("hidden", gone); arm?.toggleAttribute("hidden", gone);
      if (gone) continue;
      if (k) { dot.setAttribute("cx", q[k + "x"]); dot.setAttribute("cy", q[k + "y"]); for (const [a, v] of [["x1", q.x], ["y1", q.y], ["x2", q[k + "x"]], ["y2", q[k + "y"]]]) arm.setAttribute(a, v); }
      else { dot.setAttribute("x", q.x - 6); dot.setAttribute("y", q.y - 6); }
    }
    if (out) out.textContent = opts.readout(paths);
    reset.disabled = !dirty;
  }

  function movePoint({ pi, ni, k }, x, y, alt) {
    x = clamp(x, 8, W - 8); y = clamp(y, 8, H - 8);
    const q = paths[pi].nodes[ni];
    if (!k) {
      const dx = x - q.x, dy = y - q.y;
      for (const a of ["i", "o"]) if (q[a + "x"] != null) { q[a + "x"] += dx; q[a + "y"] += dy; }
      q.x = x; q.y = y;
    } else {
      q[k + "x"] = x; q[k + "y"] = y;
      const o = k === "o" ? "i" : "o";
      if (q.link && !alt && q[o + "x"] != null) { // the seesaw: other handle keeps its length and swings opposite
        const len = Math.hypot(q[o + "x"] - q.x, q[o + "y"] - q.y), a = Math.atan2(y - q.y, x - q.x);
        q[o + "x"] = q.x - Math.cos(a) * len; q[o + "y"] = q.y - Math.sin(a) * len;
      }
    }
    dirty = true; draw();
  }
  const at = (e) => { const p = new DOMPoint(e.clientX, e.clientY).matrixTransform(svg.getScreenCTM().inverse()); return [p.x, p.y]; };

  if (!still) {
    // a crowded diagram would mean dozens of tab stops, so only every fourth anchor takes focus there
    const crowded = points.length > 12, stops = crowded ? points.filter((pt) => !pt.k && pt.ni % 4 === 0) : points;
    stops.forEach((pt) => {
      pt.dot.setAttribute("tabindex", 0);
      pt.dot.setAttribute("role", "button");
      pt.dot.setAttribute("aria-label", pt.k ? `Direction handle of point ${pt.ni + 1}. Arrow keys move it.` : `Anchor point ${pt.ni + 1}. Arrow keys move it.`);
      pt.dot.addEventListener("keydown", (e) => {
        const d = { ArrowLeft: [-6, 0], ArrowRight: [6, 0], ArrowUp: [0, -6], ArrowDown: [0, 6] }[e.key];
        if (!d) return;
        e.preventDefault(); e.stopPropagation(); ride.stop();
        const q = paths[pt.pi].nodes[pt.ni];
        movePoint(pt, (pt.k ? q[pt.k + "x"] : q.x) + d[0], (pt.k ? q[pt.k + "y"] : q.y) + d[1], e.altKey);
      });
    });
    svg.addEventListener("pointerdown", (e) => {
      if (drag) return;
      const [x, y] = at(e), r = (e.pointerType === "touch" ? 26 : 15) / svg.getScreenCTM().a;
      let best = null, bd = r;
      for (const pt of points) {
        const q = paths[pt.pi].nodes[pt.ni], px = pt.k ? q[pt.k + "x"] : q.x, py = pt.k ? q[pt.k + "y"] : q.y;
        if (px == null) continue;
        const d = Math.hypot(px - x, py - y);
        if (d < bd) { bd = d; best = { pt, dx: px - x, dy: py - y }; }
      }
      if (!best) return;
      e.preventDefault(); ride.stop();
      drag = { ...best, id: e.pointerId }; svg.setPointerCapture(e.pointerId); svg.classList.add("grab");
      best.pt.dot.focus?.({ preventScroll: true, focusVisible: false });
    });
    svg.addEventListener("pointermove", (e) => { if (e.pointerId !== drag?.id) return; const [x, y] = at(e); movePoint(drag.pt, x + drag.dx, y + drag.dy, e.altKey); });
    const drop = (e) => { if (e.pointerId !== drag?.id) return; drag = null; svg.classList.remove("grab"); };
    svg.addEventListener("pointerup", drop); svg.addEventListener("pointercancel", drop);
  }

  // reset glides every coordinate home from wherever it is
  let start = null, goal = home;
  const mix = (a, b, t) => (a == null || b == null ? b : a + (b - a) * t);
  const ride = spring(100, (pct) => { // percent of the way home
    if (!start) return;
    const t = pct / 100;
    paths.forEach((p, pi) => p.nodes.forEach((q, ni) => { for (const k of ["x", "y", "ix", "iy", "ox", "oy"]) q[k] = mix(start[pi].nodes[ni][k], goal[pi].nodes[ni][k], t); }));
    draw();
  }, { response: 0.4 });
  const glide = (to) => { start = structuredClone(paths); goal = to; to.forEach((p, i) => { paths[i].closed = p.closed; }); ride.set(0); ride.to(100); };
  const reset = h("button", { class: "btn sm quiet", type: "button", onclick: () => { api.onReset?.(); dirty = false; glide(home); } }, icon("reset"), "Reset");
  const api = { glide, draw, get paths() { return paths; }, home };

  draw();
  const fig = h("figure", { class: "pd" + (still ? " still" : "") }, svg,
    !still && h("figcaption", null, h("div", null, h("p", { class: "small" }, opts.hint), out), h("div", { class: "row" }, opts.extra?.(api), reset)));
  fig.cleanup = () => ride.stop();
  return fig;
}

const toggle = (label, onLabel, change) => (api) => {
  const b = h("button", { class: "btn sm", type: "button", "aria-pressed": "false" }, label);
  const put = (on) => { b.setAttribute("aria-pressed", on); b.textContent = on && onLabel ? onLabel : label; };
  b.addEventListener("click", () => { const on = b.getAttribute("aria-pressed") !== "true"; put(on); change(api, on); });
  api.onReset = () => { put(false); change(api, false, true); };
  return b;
};
const edited = (paths, f) => { const c = structuredClone(paths); f(c); return c; };

const wobble = (() => { // the same circle, badly: sixteen uneven corner points
  const j = [5, -6, 3, -4, 6, -5, 2, -6, 5, -3, 6, -5, 3, -6, 4, -2];
  return j.map((d, i) => { const a = (i / 16) * 2 * Math.PI; return n(112 + Math.cos(a) * (72 + d), 130 + Math.sin(a) * (72 + d)); });
})();
const arch = [n(90, 215, 90, 130), n(210, 90, 285, 90, 135, 90), n(330, 215, null, null, 330, 130)];

export const PEN = {
  "anchor-point": (o) => live(o, { label: "A curve with three anchor points. The middle one is highlighted.", hint: "Pull the highlighted anchor. The path follows it.", focus: 1,
    paths: [{ nodes: [n(50, 210, 100, 210), n(215, 130, 270, 105, 160, 155), n(370, 95, null, null, 320, 75)] }] }),
  "direction-handle": (o) => live(o, { label: "An anchor point with two direction handles shaping a curve.", hint: "Turn a round handle to change direction. Stretch it to pull the curve harder.", focus: 1,
    paths: [{ nodes: [n(50, 200, 105, 220), n(210, 135, 290, 95, 130, 175), n(370, 175, null, null, 330, 215)] }] }),
  "path-segment": (o) => live(o, { label: "Two anchor points joined by one highlighted segment.", hint: "The segment is everything between two anchors.", glow: true,
    paths: [{ nodes: [n(75, 170), n(345, 120)] }],
    extra: toggle("Curve it", "Straighten it", (api, on) => { api.glide(edited(api.home, (p) => { const [a, b] = p[0].nodes; if (on) { a.ox = 150; a.oy = 40; b.ix = 270; b.iy = 250; } })); }) }),
  "corner-point": (o) => live(o, { label: "Two straight segments meeting at a sharp corner point.", hint: "Drag the corner. It stays sharp at any angle.", focus: 1,
    paths: [{ nodes: [n(75, 225), n(215, 75), n(330, 215)] }] }),
  "open-path": (o) => live(o, { label: "An open path. Its two ends are not connected.", hint: "The two ends never meet, so there is nothing to fill.",
    paths: [{ nodes: [n(330, 70, 230, 60), n(150, 145, 150, 195, 150, 95), n(300, 230, null, null, 200, 240)] }] }),
  "closed-path": (o) => live(o, { label: "A closed path holding a fill.", hint: "The last anchor joins the first, so the shape can hold a fill.", fill: true,
    paths: [{ closed: true, nodes: [n(210, 50, 250, 75, 170, 75), n(320, 85, 325, 170, 285, 85), n(210, 250, 155, 220, 265, 220), n(100, 85, 135, 85, 95, 170)].map((q) => ({ ...q, link: false })) }],
    extra: toggle("Open the path", "Close the path", (api, on) => { api.paths[0].closed = !on; api.draw(); }) }),
  "node-economy": (o) => {
    const f = live(o, { label: "Two circles. The left uses sixteen uneven points and looks bumpy. The right uses four and is smooth.", hint: "Move one point on each. Which circle is easier to fix?",
      paths: [{ closed: true, nodes: wobble }, { closed: true, nodes: circle(308, 130, 72) }] });
    f.querySelector("svg").append(
      s("text", { class: "pd-text bad", x: 112, y: 250 }, "16 points: bumpy"), s("text", { class: "pd-text good", x: 308, y: 250 }, "4 points: smooth"));
    return f;
  },
  "smooth-point": (o) => live(o, { label: "A smooth point at the top of an arch with two linked handles.", hint: "Move one handle. The other swings like a seesaw.", focus: 1, paths: [{ nodes: arch }] }),
  "curved-corner": (o) => live(o, { label: "A corner point with two handles aimed in different directions.", hint: "Each handle moves on its own, so the angle stays sharp.", focus: 1,
    paths: [{ nodes: [n(65, 95, 90, 210), n(210, 215, 235, 105, 175, 130, false), n(355, 95, null, null, 340, 215)] }] }),
  "combination-point": (o) => live(o, { label: "A straight segment meeting a curved one. The middle point has one handle.", hint: "One side is straight, so only the curved side has a handle.", focus: 1,
    paths: [{ nodes: [n(55, 115), n(210, 115, 295, 115), n(320, 235, null, null, 320, 165)] }] }),
  "bezier-curve": (o) => {
    const f = live(o, { label: "A Bézier curve between two anchor points, each with a handle.", hint: "Zoom in as far as you like. Math has no pixels.",
      paths: [{ nodes: [n(70, 195, 130, 50), n(350, 110, null, null, 285, 265)] }],
      extra: () => {
        const b = h("button", { class: "btn sm", type: "button", "aria-pressed": "false" }, "Zoom in 6x");
        const z = spring(100, (pct) => { const k = pct / 100, w = W / k, t = H / k; f.querySelector("svg").setAttribute("viewBox", `${210 - w / 2} ${152 - t / 2 - 7 / k} ${w} ${t}`); f.style.setProperty("--zoom", 1 / k); }, { response: 0.6 });
        b.addEventListener("click", () => { const on = b.getAttribute("aria-pressed") !== "true"; b.setAttribute("aria-pressed", on); b.textContent = on ? "Zoom out" : "Zoom in 6x"; z.to(on ? 600 : 100); });
        return b;
      } });
    return f;
  },
  "handle-length": (o) => live(o, { label: "A curve whose handle length can be changed.", hint: "Stretch and shrink the left handle.",
    readout: ([p]) => { const [a, b] = p.nodes, len = Math.hypot(b.x - a.x, b.y - a.y); return len ? `Left handle: ${Math.round((Math.hypot(a.ox - a.x, a.oy - a.y) / len) * 100)}% of the segment. About 33% is a good start.` : "The two anchors sit on top of each other."; },
    paths: [{ nodes: [n(75, 190, 115, 105), n(345, 190, null, null, 305, 105)] }] }),
  "extreme-point": (o) => {
    const a = circle(210, 145, 95), q = 0.7071, k = 95 * 0.5523;
    const off = [[1, -1], [1, 1], [-1, 1], [-1, -1]].map(([x, y]) => { const px = 210 + 95 * q * x, py = 145 + 95 * q * y, tx = -y * q * k, ty = x * q * k; return n(px, py, px + tx, py + ty, px - tx, py - ty); });
    return live(o, { label: "A circle with anchor points at its top, right, bottom and left extremes.", hint: "Handles at the extremes sit flat or upright, so they're easy to keep true.", paths: [{ closed: true, nodes: a }],
      extra: toggle("Turn points 45°", "Back to extremes", (api, on, fromReset) => { if (!fromReset) api.glide([{ closed: true, nodes: on ? off : a }]); }) });
  },
  "unlink-handles": (o) => live(o, { label: "The top point of an arch. Its handles can be linked or unlinked.", hint: "Unlink, or hold Alt (Option on Mac), then drag one handle.", focus: 1,
    paths: [{ nodes: o.still ? [arch[0], n(210, 90, 262, 150, 135, 90, false), arch[2]] : arch }],
    extra: toggle("Unlink handles", "Link handles", (api, on) => { api.paths[0].nodes[1].link = !on; }) }),
};
