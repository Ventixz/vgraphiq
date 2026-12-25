// #/m/:module: one fundamental's lessons, its progress and its docs.
import { h, s, icon, bar } from "../ui.js";
import { moduleArt } from "../module-art.js";
import { findModule } from "../content/index.js";
import { moduleProgress, lessonProgress, lessonState, isDone } from "../store.js";

const keyOf = (m, l, st) => `${m.id}/${l.id}/${st.id}`;
const stepHref = (m, l, st) => `#/m/${m.id}/${l.id}/${st.id}`;
/** First step not yet finished; the last step when all are done. */
const firstOpen = (m, l) => l.steps.find((st) => !isDone(keyOf(m, l, st))) ?? l.steps[0];

export default function moduleView(params) {
  const m = findModule(params.module);
  if (!m) return null;
  const lessons = m.lessons || [];
  const root = lessons.length ? lessonsPage(m, lessons) : prepPage(m);
  root.title = m.title;
  return root;
}

function lessonsPage(m, lessons) {
  const pct = Math.round(moduleProgress(m) * 100);
  return h("div", { class: "wrap md-page" },
    h("header", { class: "md-head" },
      h("div", { class: "md-tile", "aria-hidden": "true" }, moduleArt(m.id)),
      h("div", { class: "md-headtext" },
        h("h1", null, m.title),
        h("p", { class: "md-lede" }, m.blurb),
        h("div", { class: "md-overall" },
          bar(moduleProgress(m), `${m.title} overall progress`),
          h("p", { class: "num muted" }, `${pct}% complete`))),
      h("a", { class: "md-back", href: "#/modules" }, icon("left"), "All modules")),
    h("ol", { class: "md-lessons" }, lessons.map((l, i) => lessonItem(m, l, i))),
    m.docs?.length ? docsSection(m) : null);
}

/** A module with no lessons yet: one tile, one sentence (its blurb), one way back. */
function prepPage(m) {
  return h("div", { class: "wrap md-page md-prep-page" },
    h("div", { class: "md-prep" },
      h("div", { class: "md-tile", "aria-hidden": "true" }, moduleArt(m.id)),
      h("div", { class: "md-prep-copy" },
        h("h1", null, m.title),
        h("p", { class: "md-lede" }, m.blurb),
        h("a", { class: "btn primary", href: "#/modules" }, icon("left"), "Back to modules"))),
    m.docs?.length ? docsSection(m) : null);
}

function lessonItem(m, l, i) {
  const state = lessonState(m, l);
  const num = i + 1;
  const strip = h("span", { class: "md-strip", "aria-hidden": "true" });

  if (state === "locked") {
    return h("li", null, h("div", { class: "md-lesson is-locked", "aria-disabled": "true" },
      strip,
      h("h2", { class: "md-lnum" }, `Lesson ${num}`),
      lockArt(),
      h("div", { class: "md-lfoot" }, h("p", { class: "md-status" }, `Finish lesson ${num - 1} to unlock`))));
  }
  if (state === "soon") {
    return h("li", null, h("div", { class: "md-lesson is-soon" },
      strip,
      h("h2", { class: "md-lnum" }, `Lesson ${num}`),
      h("div", { class: "md-lfoot" }, h("span", { class: "tag" }, "In preparation"))));
  }

  const done = l.steps.filter((st) => isDone(keyOf(m, l, st))).length;
  return h("li", null, h("a", { class: "sel md-lesson", href: stepHref(m, l, firstOpen(m, l)) },
    strip,
    h("h2", { class: "md-lnum" }, `Lesson ${num}`),
    h("p", { class: "md-ltitle" }, l.title),
    lessonArt(m, l),
    h("div", { class: "md-lfoot" },
      h("div", { class: "md-prog" },
        h("p", { class: "num small" }, `${done} of ${l.steps.length} steps`),
        bar(lessonProgress(m, l), `${l.title} progress`)),
      h("ol", { class: "md-path", "aria-label": "Steps" }, l.steps.map((st) => {
        const d = isDone(keyOf(m, l, st));
        return h("li", { class: d ? "is-done" : null },
          h("span", { class: "md-node", "aria-hidden": "true" }),
          h("span", { class: "md-step" }, st.title, d ? h("span", { class: "sr" }, " (done)") : null));
      })),
      state === "done" ? h("p", null, h("span", { class: "tag good" }, icon("check"), "Done")) : null)));
}

function docsSection(m) {
  return h("section", { class: "md-about", "aria-labelledby": "md-about" },
    h("h2", { id: "md-about" }, "About this module"),
    h("ul", { class: "md-doclist" }, m.docs.map((d) => {
      const read = isDone(`${m.id}/about/${d.id}`);
      return h("li", null,
        h("a", { href: `#/m/${m.id}/about/${d.id}` }, d.title),
        read ? h("span", { class: "tag good" }, icon("check"), "Read") : null);
    })));
}

/** Line art per lesson, drawn with the pen tool's own motif: anchors as squares, handles as circles. */
function lessonArt(m, l) {
  const key = `${m.id}/${l.id}`;
  if (key === "color/l1") return wheel(12);
  if (key === "color/l2") return wheelTriangle();
  if (key === "pen/l2") return curveArt();
  if (key === "pen/l3") return letterArt();
  return polylineArt();
}

const ART = { class: "md-art", viewBox: "0 0 160 110", "aria-hidden": "true" };
const anchor = (x, y) => s("rect", { class: "md-anchor", x: x - 4, y: y - 4, width: 8, height: 8 });
const handle = (x, y) => s("circle", { class: "md-handle", cx: x, cy: y, r: 3.5 });

function polylineArt() {
  return s("svg", ART,
    s("path", { class: "md-ink", d: "M18 84 L58 40 L100 72 L142 26" }),
    [[18, 84], [58, 40], [100, 72], [142, 26]].map(([x, y]) => anchor(x, y)));
}

function curveArt() {
  return s("svg", ART,
    s("path", { class: "md-ink", d: "M18 84 C 58 20, 100 100, 142 30" }),
    s("path", { class: "md-guide", d: "M18 84 L44 48 M142 30 L118 88" }),
    handle(44, 48), handle(118, 88),
    anchor(18, 84), anchor(142, 30));
}

function letterArt() {
  const pts = [[28, 94], [66, 20], [92, 20], [130, 94], [113, 94], [102, 72], [56, 72], [45, 94]];
  return s("svg", ART,
    s("path", { class: "md-ink", d: "M28 94 L66 20 L92 20 L130 94 L113 94 L102 72 L56 72 L45 94 Z" }),
    s("path", { class: "md-ink", d: "M71 52 L87 52 L79 34 Z" }),
    pts.map(([x, y]) => anchor(x, y)));
}

const CX = 80, CY = 55, R = 40;
const at = (deg, r = R) => {
  const a = ((deg - 90) * Math.PI) / 180;
  return [(CX + r * Math.cos(a)).toFixed(1), (CY + r * Math.sin(a)).toFixed(1)];
};

function wheel(n) {
  const step = 360 / n;
  const wedges = Array.from({ length: n }, (_, i) => {
    const [x1, y1] = at(i * step), [x2, y2] = at((i + 1) * step);
    return s("path", { class: "md-ink", d: `M${CX} ${CY} L${x1} ${y1} A${R} ${R} 0 0 1 ${x2} ${y2} Z` });
  });
  return s("svg", ART,
    wedges,
    s("circle", { class: "md-ink", cx: CX, cy: CY, r: R * 0.45 }),
    s("circle", { class: "md-anchor", cx: CX, cy: CY, r: 3 }));
}

function wheelTriangle() {
  const pts = [0, 120, 240].map((d) => at(d));
  return s("svg", ART,
    s("circle", { class: "md-ink", cx: CX, cy: CY, r: R }),
    s("path", { class: "md-guide", d: `M${pts.map((p) => p.join(" ")).join(" L")} Z` }),
    pts.map(([x, y]) => handle(x, y)),
    s("circle", { class: "md-anchor", cx: CX, cy: CY, r: 3 }));
}

function lockArt() {
  return s("svg", { class: "md-art md-lock", viewBox: "0 0 160 110", "aria-hidden": "true" },
    s("path", { class: "md-ink", d: "M66 50 V40 a14 14 0 0 1 28 0 V50" }),
    s("rect", { class: "md-ink", x: 58, y: 50, width: 44, height: 36, rx: 6 }));
}
