// Color Match: tune hue, saturation and brightness until your swatch matches the target.
// Also exports the game shell that harmony.js uses, so both games share one top bar and footer.
import { h, icon, bar, toast } from "../ui.js";
import { get, score, complete } from "../store.js";
import { hsbToHex, matchScore, makeRound, gaps } from "./color-core.js";

const LEAVE = "#/m/color/l1/drill";
const ROUNDS = 5, MAX = ROUNDS * 200;
const CHANNELS = [
  { key: "h", label: "Hue", min: 0, max: 359, near: 8 },
  { key: "s", label: "Saturation", min: 0, max: 100, near: 4 },
  { key: "b", label: "Brightness", min: 0, max: 100, near: 4 },
];
const WORDS = {
  h: (d) => (d > 0 ? "higher in hue" : "lower in hue"),
  s: (d) => (d > 0 ? "more saturated" : "less saturated"),
  b: (d) => (d > 0 ? "brighter" : "darker"),
};

/** Shared game shell: top bar (leave link, title, stats), a body slot, and a points footer. */
export function shell({ title, leave, stats = [] }) {
  const dd = {};
  const points = h("p", { class: "cg-points num", "aria-live": "polite" }, "0 points");
  const meter = bar(0, "Points", "points");
  const body = h("div", { class: "cg-body" });
  const el = h("div", { class: "cg-game" },
    h("header", { class: "cg-top" },
      h("a", { class: "btn quiet sm cg-leave", href: leave }, icon("left"), "Leave"),
      h("h1", { class: "cg-title" }, title),
      h("dl", { class: "cg-stats" }, stats.map((label) => h("div", null,
        h("dt", null, label),
        (dd[label] = h("dd", { class: "num" })))))),
    body,
    h("footer", { class: "cg-foot" }, points, meter));
  el.bare = true;
  return {
    el, body,
    set: (label, value) => { dd[label].textContent = value; },
    points: (value, max) => { points.textContent = `${value} of ${max} points`; meter.set(value / max); },
  };
}

/** True at most once per 350 ms, so a double click or double Enter cannot act on a screen the learner has not seen. */
export function gate() {
  let last = -Infinity;
  return { mark: () => { last = performance.now(); }, open: () => performance.now() - last > 350 };
}

/** One plain sentence about the gap, in the spec's voice ("Your hue was close. Target is 12 brighter."). */
export function hint(target, mine) {
  const d = gaps(target, mine);
  const near = CHANNELS.filter((c) => Math.abs(d[c.key]) <= c.near).map((c) => c.label.toLowerCase());
  const off = CHANNELS.filter((c) => Math.abs(d[c.key]) > c.near)
    .sort((x, y) => Math.abs(d[y.key]) / y.near - Math.abs(d[x.key]) / x.near)[0];
  if (!off) return "All three values were close.";
  const lead = near.length ? `Your ${near.join(" and ")} ${near.length > 1 ? "were" : "was"} close. ` : "";
  const n = Math.round(Math.abs(d[off.key]));
  return `${lead}Target is ${n}${off.key === "h" ? "°" : ""} ${WORDS[off.key](d[off.key])}.`;
}

/** Gradient tracks for the three sliders, drawn from the current color. */
const tracks = (m) => ({
  h: `linear-gradient(90deg, ${[0, 60, 120, 180, 240, 300, 360].map((x) => hsbToHex(x, m.s, m.b)).join(", ")})`,
  s: `linear-gradient(90deg, ${hsbToHex(m.h, 0, m.b)}, ${hsbToHex(m.h, 100, m.b)})`,
  b: `linear-gradient(90deg, ${hsbToHex(m.h, m.s, 0)}, ${hsbToHex(m.h, m.s, 100)})`,
});

export default function colorMatch() {
  const sh = shell({ title: "Color Match", leave: LEAVE, stats: ["Round", "Score", "Best"] });
  const best = () => Math.max(get().best["color-match"] || 0, total);
  const taps = gate();
  const sliders = {}, readouts = {};
  let round = 0, total = 0, target, mine, checked = false;

  const tHex = () => hsbToHex(target.h, target.s, target.b);
  const mHex = () => hsbToHex(mine.h, mine.s, mine.b);
  const readout = (c) => `H ${Math.round(c.h)}° · S ${Math.round(c.s)} · B ${Math.round(c.b)}`;

  const rangeRow = (ch) => {
    const id = `cg-${ch.key}`;
    const out = h("output", { class: "cg-value num", for: id });
    const input = h("input", { id, type: "range", class: "cg-range", min: ch.min, max: ch.max, step: 1, value: 0, "aria-label": ch.label,
      oninput: () => { mine[ch.key] = Number(input.value); paint(); } });
    const mark = h("span", { class: "cg-target-mark", title: "Target", "aria-hidden": "true" });
    sliders[ch.key] = { input, out, mark, ch };
    return h("div", { class: "cg-slide" },
      h("div", { class: "cg-slide-head" }, h("label", { class: "cg-label", for: id }, ch.label), out),
      h("div", { class: "cg-track" }, input, mark));
  };

  const halfT = h("div", { class: "cg-half cg-target", role: "img", "aria-label": "Target color" });
  const halfM = h("div", { class: "cg-half cg-mine", role: "img", "aria-label": "Your color" });
  const readT = h("p", { class: "cg-read num" }), readM = h("p", { class: "cg-read num" });
  const result = h("p", { class: "cg-result", "aria-live": "polite" });
  const action = h("button", { class: "btn primary", type: "button", onclick: () => { if (!taps.open()) return; taps.mark(); checked ? next() : check(); } }, "Check match");
  const game = h("div", { class: "cg-play" },
    h("h2", { class: "cg-prompt" }, "Adjust the color until it matches the target"),
    h("div", { class: "cg-caps" }, h("p", { class: "cg-cap" }, "Target color"), h("p", { class: "cg-cap" }, "Your color")),
    h("div", { class: "cg-pair" }, halfT, halfM),
    h("div", { class: "cg-reads" }, readT, readM),
    h("div", { class: "cg-controls", role: "group", "aria-label": "Adjust the color" }, CHANNELS.map(rangeRow)),
    h("div", { class: "cg-actions" }, action, result));

  function paint() {
    const tr = tracks(mine);
    for (const ch of CHANNELS) {
      sliders[ch.key].input.style.setProperty("--track", tr[ch.key]);
      const text = String(Math.round(mine[ch.key])) + (ch.key === "h" ? "°" : "");
      sliders[ch.key].out.textContent = text;
      sliders[ch.key].input.setAttribute("aria-valuetext", text);
      sliders[ch.key].input.value = mine[ch.key];
    }
    halfM.style.setProperty("--c", mHex());
    halfT.style.setProperty("--c", tHex());
  }

  function startRound() {
    ({ target, start: mine } = makeRound(round === 0));
    checked = false;
    for (const ch of CHANNELS) { sliders[ch.key].input.disabled = false; sliders[ch.key].mark.classList.remove("is-shown"); }
    result.textContent = "";
    result.classList.remove("is-in");
    readT.textContent = readM.textContent = "";
    readT.classList.remove("is-in"); readM.classList.remove("is-in");
    action.textContent = "Check match";
    sh.set("Round", `${round + 1} of ${ROUNDS}`);
    sh.set("Score", String(total));
    sh.set("Best", String(best()));
    sh.points(total, MAX);
    paint();
    halfT.style.setProperty("--c", tHex());
  }

  function check() {
    if (checked) return;
    checked = true;
    const pts = matchScore(mHex(), tHex());
    total += pts;
    for (const ch of CHANNELS) {
      const { input, mark, ch: def } = sliders[ch.key];
      input.disabled = true;
      mark.style.setProperty("--f", (target[ch.key] - def.min) / (def.max - def.min));
      mark.classList.add("is-shown");
    }
    readT.textContent = readout(target);
    readM.textContent = readout(mine);
    readT.classList.add("is-in"); readM.classList.add("is-in");
    result.textContent = `${pts} of 200 this round. ${hint(target, mine)}`;
    result.classList.add("is-in");
    action.textContent = round + 1 < ROUNDS ? "Next round" : "See results";
    sh.set("Score", String(total));
    sh.set("Best", String(best()));
    sh.points(total, MAX);
    action.focus();
  }

  function next() {
    if (!checked) return;
    if (round + 1 < ROUNDS) { round++; startRound(); focusFirst(); return; }
    finish();
  }

  function finish() {
    const improved = score("color-match", total);
    const newStep = complete("color/l1/drill");
    const end = h("section", { class: "cg-end" },
      h("h2", { tabindex: -1 }, "Round complete"),
      h("p", { class: "cg-end-total num" }, `${total}`, h("span", null, ` of ${MAX} points`)),
      h("p", { class: "muted" }, improved ? "New best score." : `Best so far: ${best()} points.`),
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
    round = 0; total = 0;
    sh.body.replaceChildren(game);
    startRound();
    focusFirst();
  }

  const focusFirst = () => sliders.h.input.focus({ preventScroll: true });

  const onKey = (e) => {
    if (e.defaultPrevented || e.repeat || e.ctrlKey || e.metaKey || e.altKey || e.key !== "Enter") return;
    if (e.target.closest?.("button, a, [role=button], input")) return;
    if (!game.isConnected) return;
    e.preventDefault();
    checked ? next() : check();
  };
  addEventListener("keydown", onKey);

  sh.body.replaceChildren(game);
  startRound();
  sh.el.title = "Color Match";
  sh.el.cleanup = () => removeEventListener("keydown", onKey);
  return sh.el;
}
