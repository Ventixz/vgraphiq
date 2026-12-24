// Color diagrams. Each entry takes opts and returns <figure class="cd cd-NAME">.
// Nothing touches the DOM at load: node building happens inside these functions.
import { h, s, toast } from "../ui.js";

const INK = "#211a1f";
const WHITE = "#ffffff";
const GRAY = "#808080";
const BLACK = "#000000";

// Traditional RYB wheel, clockwise from the top. Index 0 sits at 12 o'clock.
const WHEEL = ["#fdf000", "#b5d800", "#2fae2f", "#1fa3a3", "#1f5fe0", "#4a2fc0", "#7a1fa8", "#b0125f", "#e4121f", "#ff4a12", "#ff8a00", "#ffc200"];
const WHEEL_NAMES = ["Yellow", "Yellow-green", "Green", "Blue-green", "Blue", "Blue-violet", "Violet", "Red-violet", "Red", "Red-orange", "Orange", "Yellow-orange"];
const GROUPS = { Primary: [0, 4, 8], Secondary: [2, 6, 10], Tertiary: [1, 3, 5, 7, 9, 11] };
const SCHEMES = {
  monochromatic: { name: "Monochromatic", offs: [0], note: "One hue, lightened, grayed and darkened." },
  analogous: { name: "Analogous", offs: [-1, 0, 1], note: "Neighbors on the wheel." },
  complementary: { name: "Complementary", offs: [0, 6], note: "Two hues directly opposite." },
  "split-complementary": { name: "Split-complementary", offs: [0, 5, 7], note: "The base plus the two hues either side of its opposite." },
  triadic: { name: "Triadic", offs: [0, 4, 8], note: "Three hues, evenly spaced." },
  tetradic: { name: "Tetradic", offs: [0, 2, 6, 8], note: "Two opposite pairs, forming a rectangle." },
};

const hex2 = (v) => Math.round(Math.min(255, Math.max(0, v))).toString(16).padStart(2, "0");
const toRgb = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
const toHex = (rgb) => "#" + rgb.map(hex2).join("");
const mix = (a, b, t) => {
  const A = toRgb(a), B = toRgb(b);
  return toHex(A.map((v, i) => v + (B[i] - v) * t));
};

/** HSB (HSV) to hex: hue 0-360, sat and bri 0-100 */
function hsbHex(hue, sat, bri) {
  const sa = sat / 100, v = bri / 100;
  const ch = (n) => {
    const k = (n + hue / 60) % 6;
    return (v - v * sa * Math.max(0, Math.min(k, 4 - k, 1))) * 255;
  };
  return toHex([ch(5), ch(3), ch(1)]);
}

const luminance = (hex) => {
  const c = toRgb(hex).map((v) => {
    const x = v / 255;
    return x <= 0.03928 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];
};
/** ink or white, whichever reads better on this color */
const textOn = (hex) => {
  const L = luminance(hex);
  return (L + 0.05) / (luminance(INK) + 0.05) >= 1.05 / (L + 0.05) ? INK : WHITE;
};

const HUE_TRACK = `linear-gradient(90deg, ${[0, 60, 120, 180, 240, 300, 360].map((x) => hsbHex(x, 100, 100)).join(", ")})`;
const WHEEL_TRACK = `linear-gradient(90deg, ${WHEEL.join(", ")})`;

const figure = (name, label, ...kids) => h("figure", { class: `cd cd-${name}` }, h("figcaption", { class: "sr" }, label), ...kids);
const caption = (text) => h("p", { class: "cd-cap" }, text);
const readout = () => h("output", { class: "cd-read num" });
const field = (label, input, read) =>
  h("div", { class: "cd-field" }, h("div", { class: "cd-field-head" }, h("span", null, label), read), input);

// Wheel geometry. Angle 0 is 12 o'clock, wedge i is centered on -90deg + i*30deg.
const ang = (i) => ((-90 + i * 30) * Math.PI) / 180;
const pt = (i, r, k) => [(r + k) * Math.cos(ang(i)), (r + k) * Math.sin(ang(i))];
function wedgeD(i) {
  const edge = (a) => `${(100 * Math.cos(a)).toFixed(2)} ${(100 * Math.sin(a)).toFixed(2)}`;
  return `M0 0L${edge(ang(i) - Math.PI / 12)}A100 100 0 0 1 ${edge(ang(i) + Math.PI / 12)}Z`;
}

/** builds the 12-wedge pie; with dots, also the joining polygon and a dot per wedge */
function makeWheel(label, { dots = false } = {}) {
  const wedges = Array.from({ length: 12 }, (_, i) => s("path", { d: wedgeD(i), fill: WHEEL[i], class: "cd-wedge" }));
  const link = dots ? s("polygon", { class: "cd-link", fill: "none" }) : null;
  const pins = dots ? Array.from({ length: 12 }, () => s("circle", { class: "cd-dot", r: 7 })) : [];
  const svg = s("svg", { class: "cd-wheel-svg", viewBox: "-112 -112 224 224", role: "img", "aria-label": label }, wedges, link, pins);
  return { svg, wedges, dots: pins, link };
}

/** lights the wedges in sel; pop pushes them out 8 units, fade drops the rest to 25% */
function placeWheel(p, sel, { pop = false, fade = false } = {}) {
  const k = (i) => (pop && sel.includes(i) ? 8 : 0);
  for (let i = 0; i < 12; i++) {
    const on = sel.includes(i), d = k(i);
    p.wedges[i].style.transform = `translate(${(d * Math.cos(ang(i))).toFixed(2)}px, ${(d * Math.sin(ang(i))).toFixed(2)}px)`;
    p.wedges[i].style.opacity = fade && !on ? 0.25 : 1;
    if (p.dots[i]) {
      const [x, y] = pt(i, 58, d);
      p.dots[i].setAttribute("cx", x.toFixed(2));
      p.dots[i].setAttribute("cy", y.toFixed(2));
      p.dots[i].style.opacity = on ? 1 : 0;
    }
  }
  if (p.link) {
    p.link.setAttribute("points", [...sel].sort((a, b) => a - b).map((i) => pt(i, 58, k(i)).map((v) => v.toFixed(2)).join(",")).join(" "));
    p.link.style.opacity = sel.length > 1 ? 1 : 0;
  }
}

const shades = (hex) => [
  { name: "Tint", hex: mix(hex, WHITE, 0.45) },
  { name: "Base", hex },
  { name: "Tone", hex: mix(hex, GRAY, 0.45) },
  { name: "Shade", hex: mix(hex, BLACK, 0.35) },
];

async function copyHex(hex) {
  try {
    await navigator.clipboard.writeText(hex);
    toast(`Copied ${hex}`, "check");
  } catch {
    toast("Clipboard unavailable. Select the code to copy it.", "info");
  }
}

export const COLOR = {
  hsb() {
    let H = 210, S = 70, B = 85;
    const swatch = h("div", { class: "cd-big" });
    const hex = h("output", { class: "cd-hex num", "aria-live": "polite" });
    const rH = readout(), rS = readout(), rB = readout();
    const hue = h("input", { class: "cd-range", type: "range", min: 0, max: 360, step: 1, value: H, "aria-label": "Hue, 0 to 360 degrees", oninput: (e) => { H = +e.target.value; paint(); } });
    const sat = h("input", { class: "cd-range", type: "range", min: 0, max: 100, step: 1, value: S, "aria-label": "Saturation, 0 to 100 percent", oninput: (e) => { S = +e.target.value; paint(); } });
    const bri = h("input", { class: "cd-range", type: "range", min: 0, max: 100, step: 1, value: B, "aria-label": "Brightness, 0 to 100 percent", oninput: (e) => { B = +e.target.value; paint(); } });
    hue.style.setProperty("--cd-track", HUE_TRACK);
    const paint = () => {
      const c = hsbHex(H, S, B);
      swatch.style.background = c;
      hex.textContent = c.toUpperCase();
      hue.setAttribute("aria-valuetext", `${H} degrees`);
      sat.style.setProperty("--cd-track", `linear-gradient(90deg, ${hsbHex(H, 0, B)}, ${hsbHex(H, 100, B)})`);
      bri.style.setProperty("--cd-track", `linear-gradient(90deg, ${BLACK}, ${hsbHex(H, S, 100)})`);
      rH.textContent = `${H}°`;
      rS.textContent = `${S}%`;
      rB.textContent = `${B}%`;
    };
    paint();
    return figure("hsb", "HSB color model with hue, saturation and brightness sliders and a live swatch",
      swatch, hex,
      field("Hue", hue, rH),
      field("Saturation", sat, rS),
      field("Brightness", bri, rB),
      caption("Move one slider at a time and watch what changes."));
  },

  "tints-tones-shades"() {
    let hue = 210;
    const rows = [["Tint", WHITE], ["Tone", GRAY], ["Shade", BLACK]].map(([name, target]) => {
      const cells = Array.from({ length: 7 }, () => h("span", { class: "cd-step", role: "img" }));
      return {
        name, target, cells,
        el: h("div", { class: "cd-step-row" },
          h("span", { class: "cd-step-label" }, name),
          h("div", { class: "cd-steps", role: "group", "aria-label": `${name} steps, base hue first` }, cells)),
      };
    });
    const read = readout();
    const hueIn = h("input", { class: "cd-range", type: "range", min: 0, max: 360, step: 1, value: hue, "aria-label": "Hue, 0 to 360 degrees", oninput: (e) => { hue = +e.target.value; paint(); } });
    hueIn.style.setProperty("--cd-track", HUE_TRACK);
    const paint = () => {
      const base = hsbHex(hue, 80, 85);
      read.textContent = `${hue}°`;
      rows.forEach((r) => r.cells.forEach((c, i) => {
        const col = mix(base, r.target, (0.85 * i) / 6).toUpperCase();
        c.style.background = col;
        c.title = col;
        c.setAttribute("aria-label", `${r.name} ${col}`);
      }));
    };
    paint();
    return figure("tints-tones-shades", "Tints, tones and shades of one hue in seven steps each",
      field("Hue", hueIn, read),
      ...rows.map((r) => r.el),
      caption("The first swatch in each row is the base hue. Tints move toward white, tones toward gray, shades toward black."));
  },

  temperature() {
    const warm = [["Red", "#e4121f"], ["Red-orange", "#ff4a12"], ["Orange", "#ff8a00"], ["Amber", "#ffc200"], ["Yellow", "#fdf000"], ["Light yellow", "#fff6a8"]];
    const cool = [["Blue", "#1f5fe0"], ["Blue-violet", "#4a2fc0"], ["Violet", "#7a1fa8"], ["Teal", "#1fa3a3"], ["Green", "#2fae2f"], ["Light green", "#b9e6a0"]];
    // names live in title and aria-label only: the swatches are too narrow to carry text
    const band = (list) => list.map(([n, c]) => h("span", { class: "cd-band-sw", style: { background: c }, title: `${n} ${c.toUpperCase()}`, role: "img", "aria-label": `${n} ${c.toUpperCase()}` }));
    const demo = (name, c) => h("span", { class: "cd-demo-sw", style: { background: c }, title: `${name} ${c.toUpperCase()}`, role: "img", "aria-label": `${name} ${c.toUpperCase()}` });
    return figure("temperature", "Warm and cool colors, with one blue-green square beside deep blue and beside orange",
      h("div", { class: "cd-band-block" }, h("span", { class: "cd-band-label" }, "Warm"), h("div", { class: "cd-bands" }, band(warm))),
      h("div", { class: "cd-band-block" }, h("span", { class: "cd-band-label" }, "Cool"), h("div", { class: "cd-bands" }, band(cool))),
      h("div", { class: "cd-demo" },
        h("div", { class: "cd-demo-pair" }, demo("Blue-green", "#1fa3a3"), demo("Deep blue", "#1d3a8a")),
        h("div", { class: "cd-demo-pair" }, demo("Orange", "#ff8a00"), demo("Blue-green", "#1fa3a3"))),
      caption("The same blue-green: warm beside deep blue, cool beside orange."));
  },

  wheel() {
    const parts = makeWheel("Traditional twelve-hue wheel, Yellow at the top, going clockwise");
    const picked = new Set();
    const names = h("p", { class: "cd-read cd-names", "aria-live": "polite" });
    const show = () => {
      const sel = Object.keys(GROUPS).filter((g) => picked.has(g)).flatMap((g) => GROUPS[g]);
      parts.wedges.forEach((w, i) => { w.style.opacity = !picked.size || sel.includes(i) ? 1 : 0.25; });
      names.textContent = picked.size
        ? `Highlighted: ${sel.sort((a, b) => a - b).map((i) => WHEEL_NAMES[i]).join(", ")}.`
        : "Pick a group to highlight its hues.";
    };
    const btns = Object.keys(GROUPS).map((g) => h("button", {
      class: "btn sm", type: "button", "aria-pressed": "false",
      onclick: (e) => {
        if (picked.has(g)) picked.delete(g); else picked.add(g);
        e.currentTarget.setAttribute("aria-pressed", String(picked.has(g)));
        show();
      },
    }, g));
    show();
    return figure("wheel", "Twelve-hue color wheel with Primary, Secondary and Tertiary groups to highlight",
      h("div", { class: "cd-wheel-wrap" }, parts.svg),
      h("div", { class: "cd-toggles", role: "group", "aria-label": "Highlight hue groups" }, btns),
      names);
  },

  "simultaneous-contrast"() {
    let v = 60;
    const bgL = s("rect", { class: "cd-panel", x: 0, y: 0, width: 200, height: 200, fill: GRAY });
    const bgR = s("rect", { class: "cd-panel", x: 200, y: 0, width: 200, height: 200, fill: GRAY });
    const bridge = s("rect", { class: "cd-bridge", x: 120, y: 80, width: 160, height: 40, fill: GRAY });
    const svg = s("svg", {
      class: "cd-sc", viewBox: "0 0 400 200", role: "img",
      "aria-label": "Two panels, each with the same gray square. The panels change from equal gray to dark on the left and light on the right.",
    }, bgL, bgR,
      s("rect", { x: 80, y: 80, width: 40, height: 40, fill: GRAY }),
      s("rect", { x: 280, y: 80, width: 40, height: 40, fill: GRAY }),
      bridge);
    const read = readout();
    const range = h("input", { class: "cd-range", type: "range", min: 0, max: 100, step: 1, value: v, "aria-label": "Panel contrast, 0 to 100", oninput: (e) => { v = +e.target.value; paint(); } });
    const join = h("button", {
      class: "btn sm", type: "button", "aria-pressed": "false",
      onclick: () => {
        const on = join.getAttribute("aria-pressed") !== "true";
        join.setAttribute("aria-pressed", String(on));
        svg.classList.toggle("is-joined", on);
      },
    }, "Join the squares");
    const paint = () => {
      const t = (v / 100) * 0.8;
      bgL.setAttribute("fill", mix(GRAY, BLACK, t));
      bgR.setAttribute("fill", mix(GRAY, WHITE, t));
      read.textContent = `${v}%`;
    };
    paint();
    return figure("simultaneous-contrast", "Two identical gray squares on panels whose gray changes with the slider",
      field("Panel contrast", range, read),
      svg,
      h("div", { class: "cd-toggles" }, join),
      caption("Both squares are the same gray. Move the slider, then join them to check."));
  },

  hierarchy() {
    const names = ["Saturation", "Brightness", "Temperature"];
    const LEVERS = { Saturation: hsbHex(212, 95, 85), Brightness: hsbHex(215, 30, 14), Temperature: hsbHex(22, 80, 92) };
    const MUTED = [hsbHex(210, 18, 62), hsbHex(205, 14, 72), hsbHex(215, 22, 55), hsbHex(200, 12, 80), hsbHex(210, 20, 66), hsbHex(212, 16, 50)];
    const FOCUS = 2;
    const blocks = MUTED.map((c) => h("span", { class: "cd-block", style: { background: c } }));
    let lever = null;
    const paint = () => {
      blocks.forEach((b, i) => { b.style.background = i === FOCUS && lever ? LEVERS[lever] : MUTED[i]; });
      btns.forEach((b, i) => b.setAttribute("aria-pressed", String(names[i] === lever)));
    };
    const btns = names.map((name) => h("button", {
      class: "btn sm", type: "button", "aria-pressed": "false",
      onclick: () => { lever = lever === name ? null : name; paint(); },
    }, name));
    paint();
    return figure("hierarchy", "Poster of six muted blocks; one chosen lever makes a single block the focal point",
      h("div", { class: "cd-poster", role: "img", "aria-label": "Poster layout of six muted blocks" }, blocks),
      h("div", { class: "cd-toggles", role: "group", "aria-label": "Lever to change one block" }, btns),
      caption("Pick one lever. Only one block changes, so it becomes the focal point."));
  },

  schemes() {
    return figure("schemes", "Six color schemes shown as shapes on the twelve-hue wheel",
      h("div", { class: "cd-scheme-grid" }, Object.values(SCHEMES).map((sc) => {
        const p = makeWheel(`${sc.name} scheme`);
        placeWheel(p, sc.offs.map((o) => (o + 12) % 12), { fade: true });
        return h("div", { class: "cd-mini" }, p.svg, h("span", { class: "cd-mini-name" }, sc.name));
      })),
      caption("Each scheme is one shape on the wheel. Turn the shape and the relation stays the same."));
  },

  "scheme-wheel"(opts = {}) {
    const key = SCHEMES[opts.scheme] ? opts.scheme : "triadic";
    const sc = SCHEMES[key];
    const parts = makeWheel(`${sc.name} scheme on the twelve-hue wheel`, { dots: true });
    let base = 0;
    const chips = h("div", { class: "cd-chips" });
    const read = readout();
    const range = h("input", { class: "cd-range", type: "range", min: 0, max: 11, step: 1, value: base, "aria-label": "Rotate the base hue, twelve steps", oninput: (e) => { base = +e.target.value; paint(); } });
    range.style.setProperty("--cd-track", WHEEL_TRACK);
    const paint = () => {
      const sel = sc.offs.map((o) => (base + o + 12) % 12);
      placeWheel(parts, sel, { pop: true });
      const items = key === "monochromatic"
        ? shades(WHEEL[base])
        : sel.map((i) => ({ name: WHEEL_NAMES[i], hex: WHEEL[i] }));
      chips.replaceChildren(...items.map(({ name, hex }) =>
        h("div", { class: "cd-chip", style: { background: hex, color: textOn(hex) } }, `${name} ${hex.toUpperCase()}`)));
      read.textContent = `Base: ${WHEEL_NAMES[base]}`;
      range.setAttribute("aria-valuetext", WHEEL_NAMES[base]);
    };
    paint();
    return figure("scheme-wheel", `${sc.name} color scheme on the twelve-hue wheel, with its swatches`,
      h("div", { class: "cd-sw-layout" },
        h("div", { class: "cd-wheel-wrap" }, parts.svg),
        chips),
      field("Rotate the base hue", range, read),
      caption(`${sc.name}: ${sc.note} The same shape works from any starting hue.`));
  },

  palette(opts = {}) {
    const colors = opts.colors || [];
    return figure("palette", `Palette: ${colors.map((c) => c.toUpperCase()).join(", ")}`,
      h("div", { class: "cd-strips" }, colors.map((c) => {
        const hex = c.toUpperCase();
        return h("button", { class: "cd-strip", type: "button", "aria-label": `Copy ${hex}`, onclick: () => copyHex(hex) },
          h("span", { class: "cd-strip-chip", style: { background: c } }),
          h("span", { class: "cd-hex num" }, hex));
      })),
      caption("Tap a color to copy its hex code."));
  },

  ratio() {
    const bands = [
      { hex: "#004d47", role: "Dominant: background, large areas", pct: 60, even: 45 },
      { hex: "#cfa900", role: "Secondary: supporting shapes, sections", pct: 30, even: 45 },
      { hex: "#ece4e4", role: "Accent: buttons, highlights, key words", pct: 10, even: 10 },
    ];
    let split = false;
    const shapes = bands.map((b) => h("span", { class: "cd-band", style: { background: b.hex } }));
    const pcts = bands.map(() => h("span", { class: "cd-pct num" }));
    const legend = bands.map((b, i) => h("li", null,
      h("span", { class: "cd-dot", style: { background: b.hex } }),
      h("div", { class: "cd-leg-text" }, pcts[i], h("span", { class: "cd-leg-role" }, b.role))));
    const toggle = h("button", {
      class: "btn sm", type: "button", "aria-pressed": "false",
      onclick: () => { split = !split; paint(); },
    }, "Try 50/50");
    const paint = () => {
      let y = 0;
      bands.forEach((b, i) => {
        const v = split ? b.even : b.pct;
        shapes[i].style.setProperty("--y", `${y}%`);
        shapes[i].style.setProperty("--f", String(v / 100));
        pcts[i].textContent = `${v}%`;
        y += v;
      });
      toggle.setAttribute("aria-pressed", String(split));
    };
    paint();
    return figure("ratio", "Color ratio: 60 percent deep green, 30 percent gold, 10 percent cream",
      h("div", { class: "cd-ratio-grid" },
        h("div", { class: "cd-ratio-box" }, shapes),
        h("ul", { class: "cd-legend" }, legend)),
      caption("The big color sets the mood and the small one gives the energy. Try 50/50 to see the two large colors compete."),
      h("div", { class: "cd-toggles" }, toggle));
  },

  swatches(opts = {}) {
    const colors = opts.colors || [];
    return figure("swatches", `Color swatches: ${colors.map((c) => c.toUpperCase()).join(", ")}`,
      h("ul", { class: "cd-tiles" }, colors.map((c) => h("li", { class: "cd-tile", style: { background: c, color: textOn(c) } }, c.toUpperCase()))));
  },

  tarpaulin() {
    const BLUE = "#1F4E79", LIGHT = "#C7D3DE", ORANGE = "#E8892B";
    // 2:1 banner. Title left, date box top right, ball in its own clear area on the right, light band along the foot.
    return figure("tarpaulin", "Tarpaulin mockup: Grade 10 Intramurals with an orange Opening day box, a ball and light blue bands",
      s("svg", { class: "cd-tarp-svg", viewBox: "0 0 600 300", role: "img", "aria-label": "Tarpaulin: Grade 10 Intramurals, Opening day box, a ball and light blue bands" },
        s("rect", { width: 600, height: 300, fill: BLUE }),
        s("rect", { y: 232, width: 600, height: 68, fill: LIGHT }),
        s("text", { x: 36, y: 122, fill: WHITE, "font-size": 58, "font-weight": 800 }, "Grade 10"),
        s("text", { x: 36, y: 184, fill: WHITE, "font-size": 58, "font-weight": 800 }, "Intramurals"),
        s("rect", { x: 420, y: 30, width: 150, height: 60, rx: 10, fill: ORANGE }),
        s("text", { x: 495, y: 67, "text-anchor": "middle", fill: INK, "font-size": 20, "font-weight": 800 }, "Opening day"),
        s("circle", { cx: 500, cy: 165, r: 40, fill: LIGHT }),
        s("path", { d: "M460 165H540M500 125C480 141 480 189 500 205M500 125C520 141 520 189 500 205", stroke: BLUE, "stroke-width": 3, fill: "none" })),
      h("ul", { class: "cd-key", "aria-label": "Color split" },
        h("li", null, h("span", { class: "cd-key-sw", style: { background: BLUE } }), "60% Deep blue"),
        h("li", null, h("span", { class: "cd-key-sw", style: { background: LIGHT } }), "30% Light blue tint"),
        h("li", null, h("span", { class: "cd-key-sw", style: { background: ORANGE } }), "10% Orange")));
  },
};
