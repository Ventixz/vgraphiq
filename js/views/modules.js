// #/modules: the four fundamentals as cards. The card under the pointer or focus takes more of the row.
import { h, bar } from "../ui.js";
import { moduleArt } from "../module-art.js";
import { MODULES } from "../content/index.js";
import { moduleProgress, lessonState, nextUp } from "../store.js";

export default function modules() {
  const rest = nextUp()?.module.id ?? MODULES[0].id;
  const cards = new Map();

  const grid = h("ul", {
    class: "md-grid",
    onpointerleave: () => pick(rest),
    onfocusout: (e) => { if (!grid.contains(e.relatedTarget)) pick(rest); },
  }, MODULES.map((m) => {
    const el = card(m, pick);
    cards.set(m.id, el);
    return h("li", null, el);
  }));

  function pick(id) {
    grid.style.gridTemplateColumns = MODULES.map((m) => (m.id === id ? "1.7fr" : "1fr")).join(" ");
    for (const [mid, el] of cards) el.classList.toggle("is-sel", mid === id);
  }
  pick(rest);

  const root = h("div", { class: "wrap md-page" },
    h("header", { class: "page-head" }, h("div", null,
      h("h1", null, "Modules"),
      h("p", null, "Four fundamentals. Pick one to see its lessons."))),
    grid);
  root.title = "Modules";
  return root;
}

function card(m, pick) {
  const open = m.lessons.length > 0;
  const done = m.lessons.filter((l) => lessonState(m, l) === "done").length;
  return h("a", {
    class: "sel md-card",
    href: `#/m/${m.id}`,
    onpointerenter: () => pick(m.id),
    onfocus: () => pick(m.id),
  },
    h("span", { class: "md-badge" }, moduleArt(m.id)),
    h("div", { class: "md-body" },
      h("h2", { class: "md-title" }, m.title),
      h("p", { class: "md-blurb" }, m.blurb),
      h("div", { class: "md-cfoot" },
        h("p", { class: "md-count num" }, open ? `${done} of ${m.lessons.length} lessons` : "In preparation"),
        open ? bar(moduleProgress(m), `${m.title} progress`) : null)));
}
