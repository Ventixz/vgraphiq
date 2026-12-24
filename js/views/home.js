import { h, icon, bar } from "../ui.js";
import { MODULES } from "../content/index.js";
import { moduleProgress, nextUp, get } from "../store.js";
import { wordmark } from "../logo.js";
import { liveMark } from "../live-mark.js";
import { moduleArt } from "../module-art.js";

const LAYERS = [
  ["Drill", "Play short stages in the browser until your hand and eye know the move."],
  ["Transfer", "Recreate the same shapes in Illustrator, Affinity, Inkscape or Photoshop."],
  ["Real project", "Submit a clean, editable file you made yourself."],
];

export default function home() {
  const next = nextUp(), started = Object.keys(get().done).length > 0;
  const art = liveMark();
  const el = h("div", { class: "home" },
    h("section", { class: "hero" },
      h("div", { class: "wrap" },
        h("div", { class: "hero-copy" },
          h("h1", null, wordmark()),
          h("p", null, "Build muscle memory first, then prove the skill in real design software."),
          h("div", { class: "row" },
            next ? h("a", { class: "btn dark lg", href: next.href }, started ? `Continue: ${next.lesson.short}` : "Get started", icon("right"))
              : h("a", { class: "btn dark lg", href: "#/dashboard" }, "See your progress", icon("right")))),
        art)),
    h("section", { class: "wrap fundamentals", "aria-labelledby": "four" },
      h("h2", { id: "four" }, "The four fundamentals"),
      h("ul", null, MODULES.map((m) => {
        const p = moduleProgress(m), open = m.lessons.length > 0;
        return h("li", null, h("a", { class: "sel fund", href: `#/m/${m.id}` }, moduleArt(m.id), h("span", { class: "fund-name" }, m.title),
          open ? h("span", { class: "fund-meta num" }, p === 1 ? "Complete" : `${Math.round(p * 100)}%`, bar(p, `${m.title} progress`)) : h("span", { class: "fund-meta" }, "In preparation")));
      }))),
    h("section", { class: "wrap layers", "aria-labelledby": "how" },
      h("h2", { id: "how" }, "Fun drills are only the first layer"),
      h("ol", null, LAYERS.map(([t, d]) => h("li", null, h("h3", null, t), h("p", null, d)))),
      h("p", { class: "muted" }, "Aligned with TESDA VGD NC III Competency Standards")));
  el.title = "Home";
  el.cleanup = art.cleanup;
  return el;
}
