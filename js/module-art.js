// The four module emblems, drawn as vectors: pen nib, color wheel, letter A, text frame.
// Each one can also act out its module. pose(svg, p) sets any moment of that act: 0 is folded up, 1 is the finished emblem.
import { s, clamp } from "./ui.js";

const polar = (a, r) => [50 + r * Math.sin(a), 50 - r * Math.cos(a)].map((v) => v.toFixed(2)).join(" ");
const wedge = (i, r0, r1) => {
  const a = ((i - 0.5) * Math.PI) / 6, b = ((i + 0.5) * Math.PI) / 6;
  return `M${polar(a, r0)}L${polar(a, r1)}A${r1} ${r1} 0 0 1 ${polar(b, r1)}L${polar(b, r0)}A${r0} ${r0} 0 0 0 ${polar(a, r0)}Z`;
};
const node = (x, y, stroke, fill = "#fff") => s("rect", { x: x - 4, y: y - 4, width: 8, height: 8, fill, stroke, "stroke-width": 2.6 });
const place = (el, x, y, k = 1) => el.setAttribute("transform", `translate(${x.toFixed(2)} ${y.toFixed(2)}) scale(${Math.max(k, 0.001).toFixed(3)})`);

/** The part of the act between a and b, as 0..1. */
const part = (p, a, b) => clamp((p - a) / (b - a), 0, 1);
const out = (t) => 1 - (1 - t) ** 4;
/** Overshoots by about a tenth, then settles. */
const pop = (t) => 1 + 2.7 * (t - 1) ** 3 + 1.7 * (t - 1) ** 2;
const mix = (a, b, t) => a + (b - a) * t;
const dash = (el, t) => { el.setAttribute("pathLength", 1); el.setAttribute("stroke-dasharray", "1 1"); el.setAttribute("stroke-dashoffset", (1 - t).toFixed(3)); el.setAttribute("visibility", t > 0.01 ? "visible" : "hidden"); };

/** The nib clicks the top anchor, two handles pull out of it, and the curve follows. */
function pen() {
  const line = { fill: "none", stroke: "#ee7d8c", "stroke-width": 3.2 };
  const arcs = [s("path", { ...line, d: "M50 10C38 10 20 18 14 42" }), s("path", { ...line, d: "M50 10C62 10 80 18 86 42" })];
  const bars = [s("path", { ...line, d: "M50 10H20" }), s("path", { ...line, d: "M50 10H80" })];
  const knobs = [0, 1].map(() => s("circle", { r: 3.6, fill: "#ee7d8c" })), ends = [0, 1].map(() => node(0, 0, "#ee7d8c")), top = node(0, 0, "#ee7d8c");
  const nib = s("g", null, s("path", { d: "M50 20 34 52l8 22h16l8-22z", fill: "#f58a97", stroke: "#fff", "stroke-width": 3, "stroke-linejoin": "round", "paint-order": "stroke" }),
    s("path", { d: "M50 22v26", stroke: "#fff", "stroke-width": 3 }), s("circle", { cx: 50, cy: 52, r: 5, fill: "#fff" }),
    s("rect", { x: 39, y: 78, width: 22, height: 13, rx: 2.5, fill: "#ee7d8c" }));
  const on = (t) => { const u = 1 - t; return [u ** 3 * 50 + 3 * u * u * t * 38 + 3 * u * t * t * 20 + t ** 3 * 14, u ** 3 * 10 + 3 * u * u * t * 10 + 3 * u * t * t * 18 + t ** 3 * 42]; };
  return [[arcs, bars, nib, knobs, ends, top], (p) => {
    const press = part(p, 0, 0.16), lift = out(part(p, 0.16, 0.5)); // up to the anchor, then back to rest
    nib.setAttribute("transform", `translate(0 ${mix(mix(14, -7, press * press), 0, p > 0.16 ? lift : 0).toFixed(2)})`);
    place(top, 50, 10, p < 0.14 ? 0 : pop(part(p, 0.14, 0.34)));
    const pull = pop(part(p, 0.2, 0.62)), curve = out(part(p, 0.32, 0.92)), seen = part(p, 0.2, 0.3);
    const [x, y] = on(curve);
    [-1, 1].forEach((side, i) => {
      bars[i].setAttribute("d", `M50 10H${(50 + side * 30 * pull).toFixed(2)}`);
      place(knobs[i], 50 + side * 30 * pull, 10, seen);
      dash(arcs[i], curve);
      place(ends[i], i ? 100 - x : x, y, p < 0.32 ? 0 : pop(part(p, 0.32, 0.6)));
    });
  }];
}

/** The wheel starts as a closed bud and fans open one hue at a time, turning into place. */
function color() {
  const slices = Array.from({ length: 12 }, (_, i) => s("g", null, [[14, 25, 78], [25, 36, 62], [36, 47, 50]].map(([a, b, l]) => s("path", { d: wedge(i, a, b), fill: `hsl(${i * 30} 82% ${l}%)`, stroke: "#fff", "stroke-width": 0.8 }))));
  return [slices, (p) => slices.forEach((g, i) => {
    const t = part(p, i * 0.045, i * 0.045 + 0.5), k = Math.max(mix(0.3, 1, pop(t)), 0.05), turn = -i * 30 * (1 - out(t)) - 60 * (1 - out(part(p, 0, 0.95)));
    g.setAttribute("transform", p >= 1 ? "" : `rotate(${turn.toFixed(2)} 50 50) translate(${(50 - 50 * k).toFixed(2)} ${(50 - 50 * k).toFixed(2)}) scale(${k.toFixed(3)})`);
  })];
}

/** A plain block is pulled into an A by its corners: shoulders in, legs apart, then the counter opens. */
function letter() {
  const body = s("path", { fill: "#9a5fa8", "fill-rule": "evenodd", stroke: "#fff", "stroke-width": 3, "stroke-linejoin": "round", "paint-order": "stroke" });
  const nodes = [0, 1, 2, 3].map(() => node(0, 0, "#6b2f66"));
  return [[body, nodes], (p) => {
    const slope = pop(part(p, 0.12, 0.55)), legs = pop(part(p, 0.4, 0.78)), hole = pop(part(p, 0.55, 1)), seen = pop(part(p, 0, 0.2));
    const l = mix(16, 42, slope), r = 100 - l, crotch = mix(88, 70, legs), inner = mix(4, 0, legs);
    const mid = [50, 50.500], tri = [[50, 32], [41.500, 57], [58.500, 57]].map(([x, y]) => [mix(mid[0], x, hole), mix(mid[1], y, hole)]);
    const f = (pts) => "M" + pts.map((q) => q.map((v) => v.toFixed(2)).join(" ")).join("L") + "Z";
    body.setAttribute("d", f([[l, 12], [r, 12], [86, 88], [69, 88], [63 + inner, crotch], [37 - inner, crotch], [31, 88], [14, 88]]) + (hole > 0.02 ? f(tri) : ""));
    [[l, 12], [r, 12], [14, 88], [86, 88]].forEach(([x, y], i) => place(nodes[i], x, y, p >= 1 ? 1 : Math.max(seen, 0)));
  }];
}

/** A text frame is dragged out from its first corner, then the T is typed into it. */
function type() {
  const frame = s("rect", { x: 14, y: 14, fill: "none", stroke: "#e0742e", "stroke-width": 3 }), nodes = [0, 1, 2, 3].map(() => node(0, 0, "#e0742e"));
  const glyph = s("path", { d: "M28 28h44v15h-6l-2-7h-9v29l6 2v6H39v-6l6-2V36h-9l-2 7h-6z", fill: "#ee8a45" }), caret = s("rect", { width: 3, height: 45, y: 28, fill: "#e0742e" });
  return [[frame, glyph, caret, nodes], (p) => {
    const drag = pop(part(p, 0, 0.46)), side = 72 * Math.max(drag, 0.08), typed = part(p, 0.6, 0.62), land = pop(part(p, 0.6, 0.86));
    frame.setAttribute("width", side.toFixed(2)); frame.setAttribute("height", side.toFixed(2));
    [[0, 0], [1, 0], [0, 1], [1, 1]].forEach(([x, y], i) => place(nodes[i], 14 + x * side, 14 + y * side));
    glyph.setAttribute("transform", `translate(0 ${mix(9, 0, land).toFixed(2)})`); glyph.setAttribute("opacity", typed.toFixed(2));
    caret.setAttribute("x", p < 0.6 ? 28 : 74); caret.setAttribute("opacity", p > 0.4 && p < 0.84 ? 1 : 0);
  }];
}

const ART = { pen, color, letter, type }, POSE = new WeakMap();
export function moduleArt(id) {
  const [parts, act] = ART[id]();
  const svg = s("svg", { class: "m-art", viewBox: "0 0 100 100", "aria-hidden": "true" }, parts);
  POSE.set(svg, act);
  act(1);
  return svg;
}
export const pose = (svg, p) => POSE.get(svg)(p);
