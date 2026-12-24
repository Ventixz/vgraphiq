// The four module emblems, drawn as vectors: pen nib, color wheel, letter A, text frame.
import { s } from "./ui.js";

const polar = (a, r) => [50 + r * Math.sin(a), 50 - r * Math.cos(a)].map((v) => v.toFixed(2)).join(" ");
const wedge = (i, r0, r1) => {
  const a = ((i - 0.5) * Math.PI) / 6, b = ((i + 0.5) * Math.PI) / 6;
  return `M${polar(a, r0)}L${polar(a, r1)}A${r1} ${r1} 0 0 1 ${polar(b, r1)}L${polar(b, r0)}A${r0} ${r0} 0 0 0 ${polar(a, r0)}Z`;
};
const node = (x, y, stroke, fill = "#fff") => s("rect", { x: x - 4, y: y - 4, width: 8, height: 8, fill, stroke, "stroke-width": 2.6 });

const ART = {
  pen: () => [
    s("path", { d: "M14 42C20 18 38 10 50 10s30 8 36 32M20 10h60", fill: "none", stroke: "#ee7d8c", "stroke-width": 3.2 }),
    s("path", { d: "M50 20 34 52l8 22h16l8-22z", fill: "#f58a97", stroke: "#fff", "stroke-width": 3, "stroke-linejoin": "round", "paint-order": "stroke" }),
    s("path", { d: "M50 22v26", stroke: "#fff", "stroke-width": 3 }), s("circle", { cx: 50, cy: 52, r: 5, fill: "#fff" }),
    s("rect", { x: 39, y: 78, width: 22, height: 13, rx: 2.5, fill: "#ee7d8c" }),
    node(50, 10, "#ee7d8c"), node(14, 42, "#ee7d8c"), node(86, 42, "#ee7d8c"), s("circle", { cx: 20, cy: 10, r: 3.6, fill: "#ee7d8c" }), s("circle", { cx: 80, cy: 10, r: 3.6, fill: "#ee7d8c" })],
  color: () => Array.from({ length: 12 }, (_, i) => [[14, 25, 78], [25, 36, 62], [36, 47, 50]].map(([a, b, l]) => s("path", { d: wedge(i, a, b), fill: `hsl(${i * 30} 82% ${l}%)`, stroke: "#fff", "stroke-width": 0.8 }))),
  letter: () => [
    s("path", { d: "M42 12h16l28 76H69l-6-18H37l-6 18H14zM50 32 41.500 57h17z", fill: "#9a5fa8", "fill-rule": "evenodd", stroke: "#fff", "stroke-width": 3, "stroke-linejoin": "round", "paint-order": "stroke" }),
    node(42, 12, "#6b2f66"), node(58, 12, "#6b2f66"), node(14, 88, "#6b2f66"), node(86, 88, "#6b2f66")],
  type: () => [
    s("rect", { x: 14, y: 14, width: 72, height: 72, fill: "none", stroke: "#e0742e", "stroke-width": 3 }),
    s("path", { d: "M28 28h44v15h-6l-2-7h-9v29l6 2v6H39v-6l6-2V36h-9l-2 7h-6z", fill: "#ee8a45" }),
    node(14, 14, "#e0742e"), node(86, 14, "#e0742e"), node(14, 86, "#e0742e"), node(86, 86, "#e0742e")],
};
export const moduleArt = (id) => s("svg", { class: "m-art", viewBox: "0 0 100 100", "aria-hidden": "true" }, ART[id]?.());
