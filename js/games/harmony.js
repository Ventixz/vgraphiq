// Harmony Schemes: identify a scheme on the wheel, place its angles, then balance 60-30-10.
import { h, s, icon, toast } from "../ui.js";
import { get, score, complete } from "../store.js";
import { SCHEMES, isScheme, isBalanced, readableOn, degrees } from "./color-core.js";
import { shell, gate } from "./color-match.js";

const LEAVE = "#/m/color/l2/drill";
const MAX = 800;
const HUES = ["#e0323c", "#f0642e", "#f59f1e", "#e8cf1f", "#a3dc35", "#2fbf5b", "#17b8a6", "#10a9c9", "#3b82f0", "#5b5fe8", "#9a55f0", "#d9429e"];
const NAMES = ["red", "red-orange", "orange", "yellow", "lime green", "green", "teal", "cyan", "blue", "indigo", "violet", "pink"];
const mod12 = (n) => ((n % 12) + 12) % 12;
const pick = (a) => a[Math.floor(Math.random() * a.length)];
const shuffle = (a) => {
  const b = [...a];
  for (let i = b.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [b[i], b[j]] = [b[j], b[i]]; }
  return b;
};

const STAGES = [
  { title: "Identify the scheme", tip: "Spot the gaps between highlighted wedges: 180° is complementary, 120° is triadic, 30° neighbors are analogous." },
  { title: "Place the angles", tip: "Each wedge is 30°. Count wedges from the base color." },
  { title: "60-30-10 proportion", tip: "Give the largest area to the color that can sit quietly behind everything." },
];
const ID_ROUNDS = [
  { scheme: "complementary", lit: [0, 6], options: ["complementary", "triadic", "analogous", "square"], prompt: "Identify the harmony scheme shown on the wheel:" },
  { scheme: "triadic", lit: [0, 4], options: ["split-complementary", "triadic", "analogous", "complementary"], prompt: "An incomplete wheel is shown. Which full scheme is it?" },
  { scheme: "split-complementary", lit: [0, 5, 7], options: ["square", "analogous", "split-complementary", "monochromatic"], prompt: "Identify the harmony scheme shown on the wheel:" },
];
const PLACE_ROUNDS = ["triadic", "square", "split-complementary"];
const BUILD_HINT = {
  triadic: "Choose two wedges so the three colors are evenly spaced around the wheel.",
  square: "Choose three wedges so the four colors are evenly spaced around the wheel.",
  "split-complementary": "Find the opposite of the base, then choose the two wedges either side of it.",
};
const BALANCE_ROUNDS = [
  {
    swatches: [
      { name: "Warm sand", hex: "#EFE8DF", want: 60 },
      { name: "Deep sage", hex: "#4F6D61", want: 30 },
      { name: "Sunset coral", hex: "#E86F51", want: 10 },
    ],
    mock: { kind: "app", title: "Find your calm", body: "Daily breathwork and restorative sessions.", cta: "Book a session" },
    explain: "Warm sand covers most of the layout and keeps it airy. Deep sage builds the card. Sunset coral is kept small, so the eye lands on the button.",
  },
  {
    swatches: [
      { name: "Deep blue", hex: "#1F4E79", want: 60 },
      { name: "Light blue tint", hex: "#C7D3DE", want: 30 },
      { name: "Orange", hex: "#E8892B", want: 10 },
    ],
    mock: { kind: "banner", title: "Grade 10 Intramurals", cta: "Register" },
    explain: "Deep blue fills the banner so it reads from a distance. The light tint frames the message, and orange is the small accent that draws the eye.",
  },
];

// Wheel geometry: 12 wedges of 30 degrees, 0 at the top, clockwise. Centred on 0,0 so scale originates there.
const R_OUT = 98, R_IN = 50, R_MID = 74, R_LABEL = 122, GAP = 1.4;
const xy = (deg, r) => { const t = (deg * Math.PI) / 180; return [r * Math.sin(t), -r * Math.cos(t)]; };
const at = (deg, r) => xy(deg, r).map((v) => v.toFixed(2)).join(" ");
function wedgeD(i) {
  const a = i * 30 - 15 + GAP, b = i * 30 + 15 - GAP;
  return `M${at(a, R_OUT)} A${R_OUT} ${R_OUT} 0 0 1 ${at(b, R_OUT)} L${at(b, R_IN)} A${R_IN} ${R_IN} 0 0 0 ${at(a, R_IN)} Z`;
}

/** The color wheel. Paint order: neutral wedges, highlighted wedges on top, then a transparent hit layer. */
function wheel({ label, interactive = false, onPick = () => {} }) {
  const hits = [], litG = [], neutral = [], spokes = [];
  const hull = s("polygon", { class: "cg-hull" });
  const focusAt = (n) => { hits.forEach((w, j) => { w.tabIndex = j === n ? 0 : -1; }); hits[n].focus({ preventScroll: true }); };
  const onKey = (e, i) => {
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    const step = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[e.key];
    if (step) { e.preventDefault(); e.stopPropagation(); focusAt(mod12(i + step)); }
    else if (e.key === "Enter" || e.key === " ") { e.preventDefault(); e.stopPropagation(); onPick(i); }
  };
  for (let i = 0; i < 12; i++) {
    const [mx, my] = xy(i * 30, R_MID);
    const d = wedgeD(i);
    neutral.push(s("path", { class: "cg-neutral", d }));
    litG.push(s("g", { class: "cg-lit" },
      s("path", { class: "cg-lit-shape", d, style: { fill: HUES[i] } }),
      s("path", { class: "cg-focus-ring", d }),
      s("circle", { class: "cg-mark", cx: mx.toFixed(2), cy: my.toFixed(2), r: 5 })));
    hits.push(s("g", {
      class: "cg-wedge",
      role: interactive ? "button" : null,
      tabindex: interactive ? (i === 0 ? 0 : -1) : null,
      "aria-pressed": interactive ? "false" : null,
      "aria-label": interactive ? `Wedge at ${i * 30} degrees, ${NAMES[i]}` : null,
      onclick: interactive ? () => onPick(i) : null,
      onkeydown: interactive ? (e) => onKey(e, i) : null,
      onfocus: () => litG[i].classList.add("is-focus"),
      onblur: () => litG[i].classList.remove("is-focus"),
    }, s("path", { class: "cg-hit", d })));
    const [sx, sy] = xy(i * 30, R_MID);
    spokes.push(s("line", { class: "cg-spoke", x1: 0, y1: 0, x2: sx.toFixed(2), y2: sy.toFixed(2) }));
  }
  const ticks = Array.from({ length: 12 }, (_, i) => {
    const [x1, y1] = xy(i * 30, 102), [x2, y2] = xy(i * 30, 111);
    return s("line", { class: "cg-tick", x1: x1.toFixed(2), y1: y1.toFixed(2), x2: x2.toFixed(2), y2: y2.toFixed(2) });
  });
  const labels = Array.from({ length: 12 }, (_, i) => {
    const [x, y] = xy(i * 30, R_LABEL);
    return s("text", { class: "cg-angle", x: x.toFixed(2), y: y.toFixed(2), "text-anchor": "middle", "dominant-baseline": "middle" }, `${i * 30}°`);
  });
  const el = s("svg", { class: "cg-wheel", viewBox: "-134 -134 268 268", role: interactive ? "group" : "img", "aria-label": label, focusable: "false" },
    ticks, labels, neutral, litG, hull, spokes, hits, s("circle", { class: "cg-core", cx: 0, cy: 0, r: 3 }));
  return {
    el,
    set({ lit = [], base = -1 }) {
      const on = new Set(lit.map(mod12));
      litG.forEach((g, i) => { g.classList.toggle("is-lit", on.has(i)); g.classList.toggle("is-base", i === base); });
      if (interactive) hits.forEach((node, i) => {
        node.setAttribute("aria-pressed", String(on.has(i)));
        node.setAttribute("aria-disabled", String(i === base));
      });
      spokes.forEach((line, i) => line.classList.toggle("is-on", on.has(i)));
      hull.setAttribute("points", [...on].sort((a, b) => a - b).map((i) => at(i * 30, R_MID).replace(" ", ",")).join(" "));
      hull.classList.toggle("is-on", on.size > 2);
    },
  };
}

export default function harmony() {
  const sh = shell({ title: "Harmony Schemes", leave: LEAVE, stats: ["Stage", "Round"] });
  const taps = gate();
  const game = h("div", { class: "cg-play cg-split" });
  const feedback = h("p", { class: "cg-feedback", role: "status" });
  const nextBtn = h("button", { class: "btn primary", type: "button", hidden: true, onclick: advance }, "Next round");
  let idx = 0, total = 0, cur = null, plan = makePlan();

  function makePlan() {
    const base = () => Math.floor(Math.random() * 12);
    return [
      ...ID_ROUNDS.map((r, n) => ({ stage: 0, n, of: 3, base: base(), ...r })),
      ...PLACE_ROUNDS.map((scheme, n) => ({ stage: 1, n, of: 3, base: base(), scheme })),
      ...BALANCE_ROUNDS.map((data, n) => ({ stage: 2, n, of: 2, data })),
    ];
  }

  function say(text, cls = "") { feedback.textContent = text; feedback.className = `cg-feedback ${cls}`.trim(); }
  function award(pts) { total += pts; sh.points(total, MAX); }
  function resolve(pts, text, ok) {
    taps.mark();
    award(pts);
    say(text, ok ? "is-good" : "is-bad");
    nextBtn.hidden = false;
    nextBtn.focus({ preventScroll: true });
  }
  function advance() {
    if (nextBtn.hidden || !taps.open()) return;
    if (idx + 1 < plan.length) { idx++; build(true); } else finish();
  }

  function identify(r) {
    const full = SCHEMES[r.scheme].offsets.map((o) => mod12(r.base + o));
    const litNow = r.lit.map((o) => mod12(r.base + o));
    const w = wheel({ label: `Color wheel with highlighted wedges at ${litNow.map((i) => i * 30).join(", ")} degrees` });
    w.set({ lit: litNow, base: r.base });
    const order = shuffle(r.options);
    let locked = false;
    const buttons = order.map((key, n) => h("button", { class: "cg-answer", type: "button", onclick: () => answer(n) },
      h("span", { class: "cg-key num", "aria-hidden": "true" }, String(n + 1)),
      h("span", null, SCHEMES[key].name)));
    function answer(n) {
      if (locked || !order[n] || !taps.open()) return;
      locked = true;
      const key = order[n], right = key === r.scheme;
      buttons.forEach((b, i) => {
        b.setAttribute("aria-disabled", "true");
        if (order[i] === r.scheme) { b.classList.add("is-right"); b.append(icon("check")); }
        else if (i === n) { b.classList.add("is-wrong"); b.append(icon("x")); }
      });
      w.set({ lit: full, base: r.base });
      const note = SCHEMES[r.scheme].note;
      resolve(right ? 100 : 0, right ? `Correct. ${note}` : `Not ${SCHEMES[key].name}. It is ${SCHEMES[r.scheme].name}. ${note}`, right);
    }
    return {
      content: [h("p", { class: "cg-prompt-line" }, r.prompt),
        h("div", { class: "cg-id-row" }, h("div", { class: "cg-wheel-wrap" }, w.el), h("div", { class: "cg-answers" }, buttons))],
      digit: (n) => answer(n - 1),
    };
  }

  function place(r) {
    const need = SCHEMES[r.scheme].offsets.length - 1;
    const want = SCHEMES[r.scheme].offsets.map((o) => o * 30);
    let chosen = [], fixed = false, wrongs = 0;
    const count = h("span", { class: "cg-count num", "aria-live": "polite" });
    const draw = () => { w.set({ lit: [r.base, ...chosen], base: r.base }); count.textContent = `Placed ${chosen.length} of ${need}`; };
    function evaluate() {
      if (isScheme([r.base, ...chosen], r.base, r.scheme)) {
        fixed = true;
        w.el.setAttribute("aria-disabled", "true");
        resolve(Math.max(0, 100 - 30 * wrongs), `Correct. The angles are ${degrees(r.scheme).map((d) => `+${d}`).join(", ")} degrees.`, true);
        return;
      }
      wrongs++;
      const off = chosen.map((i) => mod12(i - r.base) * 30).find((d) => !want.includes(d));
      say(`The wedge at +${off} degrees is off. Remove it and place another.`, "is-bad");
    }
    function pickWedge(i) {
      if (fixed || !taps.open()) return;
      if (i === r.base) return say("That is the base color. Choose the wedges around it.");
      if (chosen.includes(i)) chosen = chosen.filter((x) => x !== i);
      else if (chosen.length >= need) return say("Remove a wedge first, or press R to reset.");
      else chosen.push(i);
      draw();
      if (chosen.length === need) evaluate();
      else if (!fixed) say("");
    }
    const reset = () => { if (fixed) return; chosen = []; draw(); say(""); };
    const w = wheel({ label: "Color wheel. Choose wedges to build the scheme", interactive: true, onPick: pickWedge });
    draw();
    return {
      content: [
        h("p", { class: "cg-prompt-line" }, `Base is ${NAMES[r.base]} at ${r.base * 30}°. ${BUILD_HINT[r.scheme]}`),
        h("div", { class: "cg-id-row" }, h("div", { class: "cg-wheel-wrap" }, w.el),
          h("div", { class: "cg-side" }, h("span", { class: "tag" }, `Build: ${SCHEMES[r.scheme].name}`), count,
            h("button", { class: "btn sm", type: "button", onclick: reset }, "Reset (R)"))),
      ],
      reset,
    };
  }

  function balance(r) {
    const data = r.data;
    const order = shuffle(data.swatches.map((_, i) => i));
    const assign = data.swatches.map(() => null);
    let locked = false, wrongs = 0;
    const mockCard = h("div", { class: "cg-mock-card" },
      h("p", { class: "cg-mock-title" }, data.mock.title),
      data.mock.body ? h("p", { class: "cg-mock-body" }, data.mock.body) : null,
      h("span", { class: "cg-mock-cta" }, data.mock.cta));
    const mock = h("div", { class: `cg-mock is-${data.mock.kind}`, role: "img", "aria-label": "Live preview of the color split" }, mockCard);
    const check = h("button", { class: "btn primary", type: "button", "aria-disabled": "true", onclick: checkBalance }, "Check balance");
    const shareOf = (v) => { const i = assign.indexOf(v); return i < 0 ? null : data.swatches[i].hex; };
    function paint() {
      const bg = shareOf(60) || "#FFFFFF", card = shareOf(30) || "#EEEBE8", cta = shareOf(10) || "#D9D2CC";
      mock.style.background = bg;
      mockCard.style.background = card;
      mockCard.style.color = readableOn(card);
      const ctaEl = mockCard.querySelector(".cg-mock-cta");
      ctaEl.style.background = cta;
      ctaEl.style.color = readableOn(cta);
    }
    function update() {
      paint();
      const filled = assign.every((v) => v != null);
      const distinct = new Set(assign).size === 3;
      check.setAttribute("aria-disabled", String(!(filled && distinct)));
      if (!locked) { if (filled && !distinct) say("Use each share once: one 60%, one 30% and one 10%.", "is-bad"); else say(""); }
    }
    function checkBalance() {
      if (locked || check.getAttribute("aria-disabled") === "true") return;
      if (isBalanced(assign)) {
        locked = true;
        check.setAttribute("aria-disabled", "true");
        game.querySelectorAll("input[type=radio]").forEach((x) => { x.disabled = true; });
        resolve(Math.max(0, 100 - 35 * wrongs), `Balanced. ${data.explain}`, true);
        return;
      }
      wrongs++;
      check.setAttribute("aria-disabled", "true"); // until a share changes, so one mistake costs once
      const i = assign.findIndex((v, k) => v !== data.swatches[k].want);
      const sw = data.swatches[i];
      say(`Not yet. ${sw.name} should take ${sw.want}%, not ${assign[i]}%. ${data.explain}`, "is-bad");
    }
    const rows = order.map((i) => {
      const sw = data.swatches[i];
      const group = `balance-${idx}-${i}`;
      return h("li", { class: "cg-row" },
        h("span", { class: "cg-chip", style: { background: sw.hex }, "aria-hidden": "true" }),
        h("div", { class: "cg-row-meta" }, h("p", { class: "cg-row-name" }, sw.name), h("p", { class: "cg-row-hex num" }, sw.hex)),
        h("div", { class: "cg-shares", role: "radiogroup", "aria-label": `${sw.name} share` }, [60, 30, 10].map((v) => h("label", { class: "cg-share" },
          h("input", { type: "radio", name: group, value: String(v), onchange: () => { assign[i] = v; update(); } }), `${v}%`))));
    });
    update();
    return {
      content: [
        h("p", { class: "cg-prompt-line" }, "Assign 60% (dominant), 30% (secondary) and 10% (accent) to preview the layout."),
        h("div", { class: "cg-balance" },
          h("ul", { class: "cg-rows" }, rows),
          h("div", { class: "cg-mock-wrap" }, mock)),
        h("div", { class: "row" }, check),
      ],
    };
  }

  function build(focus = false) {
    const r = plan[idx];
    sh.set("Stage", `${r.stage + 1} of 3`);
    sh.set("Round", `${r.n + 1} of ${r.of}`);
    sh.points(total, MAX);
    say("");
    nextBtn.hidden = true;
    nextBtn.textContent = idx + 1 < plan.length ? "Next round" : "See results";
    const parts = r.stage === 0 ? identify(r) : r.stage === 1 ? place(r) : balance(r);
    cur = { digit: parts.digit, reset: parts.reset };
    game.classList.remove("is-in");
    void game.offsetWidth;
    game.classList.add("is-in");
    game.replaceChildren(
      h("aside", { class: "cg-tip" }, icon("bulb"), h("p", null, STAGES[r.stage].tip)),
      h("section", { class: "cg-stage" },
        h("h2", { class: "cg-stage-title" }, STAGES[r.stage].title),
        parts.content,
        feedback,
        h("div", { class: "row cg-next" }, nextBtn),
        h("p", { class: "cg-keys muted" }, h("kbd", null, "1-4"), " choose  ", h("kbd", null, "R"), " reset  ", h("kbd", null, "Enter"), " next round")));
    if (focus) taps.mark();
    if (focus) game.querySelector(".cg-answer, .cg-wedge[tabindex='0'], input[type=radio]")?.focus({ preventScroll: true });
  }

  function finish() {
    cur = null;
    const improved = score("harmony", total);
    const newStep = complete("color/l2/drill");
    const end = h("section", { class: "cg-end" },
      h("h2", { tabindex: -1 }, "Harmony complete"),
      h("p", { class: "cg-end-total num" }, `${total}`, h("span", null, ` of ${MAX} points`)),
      h("p", { class: "muted" }, improved ? "New best score." : `Best so far: ${get().best.harmony || total} points.`),
      h("div", { class: "row cg-end-actions" },
        h("button", { class: "btn primary", type: "button", onclick: restart }, "Play again"),
        h("a", { class: "btn", href: LEAVE }, icon("left"), "Back to lesson")));
    sh.body.replaceChildren(end);
    sh.set("Round", "Finished");
    sh.points(total, MAX);
    end.querySelector("h2").focus();
    if (newStep) toast("Drill saved to your lesson", "check");
  }

  function restart() {
    plan = makePlan(); idx = 0; total = 0;
    sh.body.replaceChildren(game);
    build(true);
  }

  const onKey = (e) => {
    if (e.defaultPrevented || e.repeat || e.ctrlKey || e.metaKey || e.altKey || !game.isConnected) return;
    if (/^[1-4]$/.test(e.key)) { cur?.digit?.(Number(e.key)); return; }
    if (e.key === "r" || e.key === "R") { cur?.reset?.(); return; }
    if (e.key === "Enter" && !nextBtn.hidden && !e.target.closest?.("button, a, [role=button], input")) { e.preventDefault(); advance(); }
  };
  addEventListener("keydown", onKey);

  sh.body.replaceChildren(game);
  build();
  sh.el.title = "Harmony Schemes";
  sh.el.cleanup = () => removeEventListener("keydown", onKey);
  return sh.el;
}
