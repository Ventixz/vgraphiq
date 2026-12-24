// Turns the content schema's blocks (docs/ARCHITECTURE.md) into DOM nodes. Text goes in as text nodes, never as HTML.
import { h, rich } from "./ui.js";

const item = (text) => h("li", null, rich(text));

function table({ head = [], rows = [], wide = false }) {
  const scroll = wide
    ? { class: "table wide", tabindex: 0, role: "region", "aria-label": `Table: ${head.join(", ")}` }
    : { class: "table" };
  return h("div", scroll, h("table", null,
    head.length ? h("thead", null, h("tr", null, head.map((c) => h("th", { scope: "col" }, rich(String(c)))))) : null,
    h("tbody", null, rows.map((r) => h("tr", null, r.map((c) => h("td", null, rich(String(c)))))))));
}

function block(b) {
  if (typeof b === "string") return h("p", null, rich(b));
  if (b.list) return h("ul", { class: "lp-list" }, b.list.map(item));
  if (b.ol) return h("ol", { class: "lp-list" }, b.ol.map(item));
  if (b.table) return table(b.table);
  if (b.note) return h("dl", { class: "lp-note" }, h("dt", null, b.note[0]), h("dd", null, rich(b.note[1])));
  if (b.terms) return h("div", { class: "lp-terms" },
    h("p", { class: "lp-terms-label" }, "Key terms"),
    h("ul", { class: "lp-chips" }, b.terms.map((t) => h("li", { class: "tag" }, t))));
  return null;
}

/** Schema blocks -> array of nodes. Unknown block types are skipped. */
export function blocks(list = []) {
  return list.map(block).filter(Boolean);
}
