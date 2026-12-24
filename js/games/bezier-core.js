// Pure path maths for the pen game and diagrams. No DOM, so node --test can cover it.
// Node: {x, y, ix, iy, ox, oy}; i = incoming handle, o = outgoing handle, absolute coordinates, null when absent.

const f = (v) => Math.round(v * 10) / 10;
const has = (v) => v != null;

export function segments(nodes, closed) {
  const out = [];
  for (let i = 0; i < nodes.length - (closed ? 0 : 1); i++) {
    const a = nodes[i], b = nodes[(i + 1) % nodes.length];
    out.push([a.x, a.y, has(a.ox) ? a.ox : a.x, has(a.oy) ? a.oy : a.y, has(b.ix) ? b.ix : b.x, has(b.iy) ? b.iy : b.y, b.x, b.y, !has(a.ox) && !has(b.ix)]);
  }
  return out;
}

export function pathD(nodes, closed) {
  if (!nodes.length) return "";
  let d = `M${f(nodes[0].x)} ${f(nodes[0].y)}`;
  for (const [, , cx, cy, dx, dy, x, y, line] of segments(nodes, closed)) d += line ? `L${f(x)} ${f(y)}` : `C${f(cx)} ${f(cy)} ${f(dx)} ${f(dy)} ${f(x)} ${f(y)}`;
  return closed ? d + "Z" : d;
}

/** Points spaced about `gap` apart along the path. */
export function sample(nodes, closed, gap = 8) {
  if (nodes.length === 1) return [[nodes[0].x, nodes[0].y]];
  const out = [];
  for (const [ax, ay, bx, by, cx, cy, dx, dy] of segments(nodes, closed)) {
    const len = Math.hypot(bx - ax, by - ay) + Math.hypot(cx - bx, cy - by) + Math.hypot(dx - cx, dy - cy);
    const n = Math.max(2, Math.ceil(len / gap));
    for (let i = 0; i <= n; i++) {
      const t = i / n, u = 1 - t, a = u * u * u, b = 3 * u * u * t, c = 3 * u * t * t, d = t * t * t;
      out.push([a * ax + b * bx + c * cx + d * dx, a * ay + b * by + c * cy + d * dy]);
    }
  }
  return out;
}

const within = (from, to, tol) => {
  if (!from.length || !to.length) return 0;
  let hit = 0;
  for (const [x, y] of from) if (to.some(([a, b]) => (a - x) ** 2 + (b - y) ** 2 <= tol * tol)) hit++;
  return hit / from.length;
};

/**
 * Compare drawn paths with the model, both ways, so neither missing nor stray strokes pass.
 * paths/model: [{nodes, closed}]. Returns coverage and precision, 0..1.
 */
export function compare(paths, model, tol = 9) {
  const all = (ps) => ps.filter((p) => p.nodes.length > 1).flatMap((p) => sample(p.nodes, p.closed));
  const drawn = all(paths), want = all(model);
  return { coverage: within(want, drawn, tol), precision: within(drawn, want, tol) };
}

export const countNodes = (paths) => paths.reduce((n, p) => n + p.nodes.length, 0);

/** Up to 100: 70 for accuracy, 30 for node economy. 0 until the shape is actually traced. */
export function grade(paths, level) {
  const { coverage, precision } = compare(paths, level.model);
  const used = countNodes(paths), ideal = countNodes(level.model);
  const sealed = level.model.every((m) => !m.closed) || paths.filter((p) => p.closed).length >= level.model.filter((m) => m.closed).length;
  const pass = coverage >= 0.97 && precision >= 0.93 && sealed;
  const spare = level.budget === ideal ? 1 : Math.min(1, Math.max(0, (level.budget - used) / (level.budget - ideal)));
  const accuracy = Math.min(coverage, precision);
  return { pass, coverage, precision, used, sealed, points: pass ? Math.round(70 * accuracy + 30 * spare) : 0 };
}

/** Snap a vector to the nearest 45 degrees, keeping its length. */
export function constrain(dx, dy) {
  const len = Math.hypot(dx, dy), a = Math.round(Math.atan2(dy, dx) / (Math.PI / 4)) * (Math.PI / 4);
  return [Math.cos(a) * len, Math.sin(a) * len];
}
