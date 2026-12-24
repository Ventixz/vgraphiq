// Pure color maths for Color Match and Harmony Schemes. No DOM, so node --test can cover it.
// Hex strings are "#RRGGBB" in uppercase; hue 0..360, saturation and brightness 0..100 (HSB).

export const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
const mod12 = (n) => ((n % 12) + 12) % 12;

/** HSB to [r, g, b] in 0..255. Hue wraps, so 0 and 360 are the same color. */
export function hsbToRgb(h, s, b) {
  const hue = ((h % 360) + 360) % 360, sat = clamp(s, 0, 100) / 100, val = clamp(b, 0, 100) / 100;
  const c = val * sat, x = c * (1 - Math.abs(((hue / 60) % 2) - 1)), m = val - c;
  const [r, g, bl] = hue < 60 ? [c, x, 0] : hue < 120 ? [x, c, 0] : hue < 180 ? [0, c, x]
    : hue < 240 ? [0, x, c] : hue < 300 ? [x, 0, c] : [c, 0, x];
  return [Math.round((r + m) * 255), Math.round((g + m) * 255), Math.round((bl + m) * 255)];
}

export const rgbToHex = ([r, g, b]) => "#" + [r, g, b].map((v) => v.toString(16).padStart(2, "0")).join("").toUpperCase();
export const hexToRgb = (hex) => { const n = parseInt(hex.slice(1), 16); return [(n >> 16) & 255, (n >> 8) & 255, n & 255]; };
export const hsbToHex = (h, s, b) => rgbToHex(hsbToRgb(h, s, b));

/** Signed shortest turn from b to a, in -180..180. 350 to 10 is +20. */
export const hueDelta = (a, b) => ((((a - b) % 360) + 540) % 360) - 180;

const lin = (c) => { const v = c / 255; return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; };

/** Björn Ottosson's OKLab, perceptually close to uniform. Returns [L, a, b]. */
export function oklab(rgb) {
  const [r, g, b] = rgb.map(lin);
  const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b);
  const m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b);
  const s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b);
  return [
    0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s,
    1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s,
    0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s,
  ];
}

/** Euclidean distance in OKLab (deltaE). 0 for identical colors. */
export function oklabDistance(hexA, hexB) {
  const a = oklab(hexToRgb(hexA)), b = oklab(hexToRgb(hexB));
  return Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
}

/** 0..200. 200 at an exact match, about 160 at deltaE 0.04, falling smoothly towards 0. */
export function matchScore(a, b) {
  return Math.round(200 * Math.exp(-((oklabDistance(a, b) / 0.085) ** 2)));
}

/** WCAG contrast ratio, 1 to 21. */
export function contrast(hexA, hexB) {
  const lum = (hex) => { const [r, g, b] = hexToRgb(hex).map(lin); return 0.2126 * r + 0.7152 * g + 0.0722 * b; };
  const x = lum(hexA), y = lum(hexB);
  return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05);
}

/** Black or white, whichever reads better on this background. */
export const readableOn = (hex) => (contrast(hex, "#000000") >= contrast(hex, "#FFFFFF") ? "#000000" : "#FFFFFF");

// Wedge offsets from the base, one wedge = 30 degrees. The base itself is offset 0. See degrees() for the angles.
export const SCHEMES = {
  complementary: { name: "Complementary", offsets: [0, 6], note: "Direct opposites sit 180° apart, so the pair has the strongest contrast." },
  triadic: { name: "Triadic", offsets: [0, 4, 8], note: "Three colors evenly spaced 120° apart form a triangle on the wheel." },
  "split-complementary": { name: "Split-complementary", offsets: [0, 5, 7], note: "A base color plus the two colors either side of its opposite, at 150° and 210°." },
  square: { name: "Square tetradic", offsets: [0, 3, 6, 9], note: "Four colors 90° apart form a square on the wheel." },
  analogous: { name: "Analogous", offsets: [0, 1, 11], note: "Neighbors 30° apart sit in one family of hues." },
  monochromatic: { name: "Monochromatic", offsets: [0], note: "One hue only. Variety comes from tints, tones and shades of that hue." },
};

export const degrees = (name) => SCHEMES[name].offsets.slice(1).map((o) => o * 30);

/**
 * wedges: the full set of wedge indices (0..11), base included. Order does not matter.
 * Rejects duplicates, extra wedges, a missing base, and any set that is not the scheme.
 */
export function isScheme(wedges, base, name) {
  const want = SCHEMES[name]?.offsets;
  if (!want) return false;
  const got = wedges.map((w) => mod12(w - base));
  return got.length === want.length && new Set(got).size === got.length && want.every((o) => got.includes(o));
}

/** assign: the share given to each swatch, in the round's canonical swatch order. Balanced means 60, 30, 10. */
export const BALANCE = [60, 30, 10];
export const isBalanced = (assign) => assign.length === 3 && assign.every((v, i) => v === BALANCE[i]);

/**
 * A Color Match round. The first round starts with only the hue wrong, the rest start anywhere
 * and are re-rolled if they land too close to the target. rng is injectable for tests.
 */
export function makeRound(first = false, rng = Math.random) {
  const pick = (lo, hi) => Math.round(lo + rng() * (hi - lo));
  const target = { h: pick(0, 359), s: pick(35, 95), b: pick(45, 95) };
  const tHex = hsbToHex(target.h, target.s, target.b);
  for (let tries = 0; ; tries++) {
    const start = first
      ? { h: (target.h + (rng() < 0.5 ? -1 : 1) * pick(40, 90) + 360) % 360, s: target.s, b: target.b }
      : { h: pick(0, 359), s: pick(15, 90), b: pick(25, 90) };
    if (tries > 50 || matchScore(hsbToHex(start.h, start.s, start.b), tHex) <= 120) return { target, start };
  }
}

/** Signed gaps from mine to the target: target minus mine, hue on the shortest turn. */
export const gaps = (target, mine) => ({ h: hueDelta(target.h, mine.h), s: target.s - mine.s, b: target.b - mine.b });
