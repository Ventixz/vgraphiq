import { PEN } from "./pen.js";
import { COLOR } from "./color.js";
import { h } from "../ui.js";

/** visual: { d: name, ...options } -> figure */
export function diagram(visual) {
  const make = PEN[visual.d] || COLOR[visual.d];
  if (make) return make(visual);
  console.warn("Unknown diagram", visual.d);
  return h("figure");
}
