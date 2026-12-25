// DOM helpers shared by every view. Text always goes in as text nodes, never as HTML.
const SVG = "http://www.w3.org/2000/svg";

function build(node, props, kids) {
  for (const [k, v] of Object.entries(props || {})) {
    if (v == null || v === false) continue;
    if (k.startsWith("on")) node.addEventListener(k.slice(2).toLowerCase(), v);
    else if (k === "class") node.setAttribute("class", v);
    else if (k === "style" && typeof v === "object") for (const [p, x] of Object.entries(v)) node.style.setProperty(p, x);
    else if (k === "value" || k === "checked") node[k] = v;
    else node.setAttribute(k, v === true ? "" : v);
  }
  for (const kid of kids.flat(Infinity)) if (kid != null && kid !== false) node.append(kid);
  return node;
}
export const h = (tag, props, ...kids) => build(document.createElement(tag), props, kids);
export const s = (tag, props, ...kids) => build(document.createElementNS(SVG, tag), props, kids);

/** "**bold** and *italic*" -> safe nodes */
export function rich(text) {
  const out = document.createDocumentFragment();
  for (const part of text.split(/(\*\*[^*]+\*\*|\*[^*]+\*)/)) {
    if (part.startsWith("**")) out.append(h("strong", null, part.slice(2, -2)));
    else if (part.startsWith("*") && part.length > 2) out.append(h("em", null, part.slice(1, -1)));
    else out.append(part);
  }
  return out;
}

const ICONS = {
  home: "M3 11 12 4l9 7M5.5 9.5V20h13V9.5M10 20v-5h4v5",
  modules: "M12 3 3 8l9 5 9-5zM3 12.5l9 5 9-5M3 17l9 5 9-5",
  chart: "M4 20V10M10 20V4M16 20v-7M21 20H3",
  gear: "M12 15.2a3.2 3.2 0 1 0 0-6.4 3.2 3.2 0 0 0 0 6.4ZM19 12c0-.5 0-1-.1-1.4l2-1.6-2-3.4-2.4 1a7 7 0 0 0-2.4-1.4L13.700 2.700h-3.400L9.900 5.200a7 7 0 0 0-2.400 1.400l-2.400-1-2 3.400 2 1.600a7.500 7.500 0 0 0 0 2.800l-2 1.600 2 3.400 2.400-1a7 7 0 0 0 2.400 1.400l.4 2.500h3.400l.4-2.500a7 7 0 0 0 2.400-1.400l2.400 1 2-3.400-2-1.600c.1-.4.1-.9.1-1.400Z",
  user: "M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8ZM4 21c.6-4 3.700-6.500 8-6.500s7.400 2.500 8 6.500",
  id: "M5 3h14v18H5zM12 12a2.500 2.500 0 1 0 0-5 2.500 2.500 0 0 0 0 5ZM8.500 17c.4-1.700 1.700-2.700 3.500-2.700s3.100 1 3.500 2.700",
  bell: "M6 10a6 6 0 1 1 12 0c0 5 2 6 2 7H4c0-1 2-2 2-7ZM10 20.500a2.200 2.200 0 0 0 4 0",
  shield: "M12 3 4.500 6v5.500c0 4.500 3 8 7.500 9.500 4.500-1.500 7.500-5 7.500-9.500V6zM9 12l2.200 2.200L15.200 10",
  help: "M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18ZM9.500 9.500a2.500 2.500 0 1 1 3.600 2.200c-.8.4-1.100.9-1.100 1.800M12 16.800v.1",
  lock: "M6 11h12v9H6zM8.500 11V8a3.500 3.500 0 0 1 7 0v3",
  check: "m5 12.500 4.500 4.500L19 7.500",
  x: "M6 6l12 12M18 6 6 18",
  left: "M19 12H5m6-6-6 6 6 6",
  right: "M5 12h14m-6-6 6 6-6 6",
  down: "m6 9 6 6 6-6",
  play: "M8 5.500v13l11-6.500z",
  undo: "M9 14 4 9l5-5M4 9h10a6 6 0 0 1 0 12h-3",
  redo: "m15 14 5-5-5-5M20 9H10a6 6 0 0 0 0 12h3",
  reset: "M4 5v5h5M4.500 10a8 8 0 1 1-.5 4",
  download: "M12 4v11m-5-4.500 5 5 5-5M4 20h16",
  upload: "M12 16V5M7 9.500l5-5 5 5M4 20h16",
  bulb: "M9 18h6M10 21h4M8 14.500A6 6 0 1 1 16 14.500c-.7.6-1 1.200-1 2V17H9v-.5c0-.8-.3-1.400-1-2Z",
  star: "m12 3 2.700 5.700 6.300.8-4.600 4.300 1.200 6.200L12 17l-5.600 3 1.200-6.200L3 9.500l6.300-.8z",
  clipboard: "M8 5H5v16h14V5h-3M9 3h6v4H9zM9 13l2 2 4-4",
  calendar: "M4 6h16v15H4zM4 10.500h16M8 3v5M16 3v5",
  info: "M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18ZM12 11v5.500M12 7.700v.1",
  eye: "M2.500 12S6 5.500 12 5.500 21.500 12 21.500 12 18 18.500 12 18.500 2.500 12 2.500 12ZM12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6Z",
  pen: "m12 3-5 9 3.200 7h3.600L17 12zM12 3v8.500M12 14.500a1.500 1.500 0 1 0 0-3 1.500 1.500 0 0 0 0 3ZM9 22h6",
  wheel: "M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18ZM12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6ZM12 3v6M12 15v6M4.200 7.500l5.200 3M14.600 13.500l5.200 3M19.800 7.500l-5.200 3M9.400 13.500l-5.200 3",
  letter: "M4.500 20 12 4l7.500 16M7.500 14h9",
  type: "M4 4h3v3H4zM17 4h3v3h-3zM4 17h3v3H4zM17 17h3v3h-3zM7 5.500h10M7 18.500h10M5.500 7v10M18.500 7v10M9.500 10V9h5v1M12 9v6.500M10.800 15.500h2.400",
  flame: "M12 3c.5 3.500 5.500 5.500 5.500 11a5.500 5.500 0 0 1-11 0c0-2.500 1.200-4 2.500-5 .2 1.600.8 2.500 1.700 3C10.500 9 10.500 6 12 3Z",
  file: "M6 3h8l4 4v14H6zM14 3v4h4M9 12h6M9 16h6",
  trash: "M4 7h16M9 7V4h6v3M6.500 7l1 14h9l1-14M10 11v6M14 11v6",
  device: "M7 3h10v18H7zM11 18h2",
  image: "M4 5h16v14H4zM4 16l5-5 4 4 3-3 4 4M15.500 9.500h.1",
  keyboard: "M3 6h18v12H3zM7 10h.1M11 10h.1M15 10h.1M7 14h10",
  target: "M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18ZM12 16a4 4 0 1 0 0-8 4 4 0 0 0 0 8Z",
  copy: "M8 8h12v12H8zM16 8V4H4v12h4",
  users: "M9 11.500a3.500 3.500 0 1 0 0-7 3.500 3.500 0 0 0 0 7ZM2.500 20c.5-3.500 3-5.500 6.500-5.500s6 2 6.500 5.500M16 4.800a3.500 3.500 0 0 1 0 6.400M18 14.900c2 .7 3.200 2.500 3.500 5.100",
  logout: "M14 4H5v16h9M10 12h11m-4-4 4 4-4 4",
};
export const icon = (name) => s("svg", { class: "icon", viewBox: "0 0 24 24", "aria-hidden": "true" }, s("path", { d: ICONS[name] }));

export function toast(message, iconName) {
  const t = h("div", { class: "toast" }, iconName && icon(iconName), message);
  document.getElementById("toasts").append(t);
  setTimeout(() => t.classList.add("out"), 3200);
  setTimeout(() => t.remove(), 3600);
}

/** Run `work` once for a button, showing that it is busy. `fail` gets the error. */
export async function busy(btn, work, fail) {
  if (btn.getAttribute("aria-busy") === "true" || btn.getAttribute("aria-disabled") === "true") return;
  btn.setAttribute("aria-busy", "true");
  try { return await work(); } catch (e) { console.warn(e?.code || e?.message); fail(e); } finally { btn.removeAttribute("aria-busy"); }
}
/** Fill `box` from the network, with a loading line and a way to try again. `render` returns nodes. */
export async function load(box, work, render, explain) {
  box.setAttribute("aria-busy", "true");
  if (!box.childNodes.length) box.append(h("p", { class: "muted small" }, "Loading..."));
  try { const data = await work(); box.replaceChildren(...[render(data)].flat(Infinity).filter(Boolean)); }
  catch (e) { box.replaceChildren(h("p", { class: "muted" }, explain(e)), h("button", { class: "btn sm", type: "button", onclick: () => load(box, work, render, explain) }, "Try again")); }
  finally { box.removeAttribute("aria-busy"); }
}

export const calm = () => matchMedia("(prefers-reduced-motion: reduce)").matches;
export const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));

/** progress bar; value is 0..1 */
export function bar(value, label, cls = "") {
  const el = h("div", { class: "bar " + cls, role: "progressbar", "aria-label": label, "aria-valuemin": 0, "aria-valuemax": 100, "aria-valuenow": Math.round(value * 100) }, h("i"));
  el.set = (v) => { el.style.setProperty("--v", v); el.setAttribute("aria-valuenow", Math.round(v * 100)); };
  requestAnimationFrame(() => el.set(value));
  return el;
}

/**
 * Interruptible spring on a number. Returns {to, stop, value}. Retargeting keeps the live value and velocity.
 * damping 1 = no overshoot; response is in seconds.
 */
export function spring(value, onFrame, { damping = 1, response = 0.35 } = {}) {
  let v = 0, target = value, raf = 0, last = 0;
  const w = (2 * Math.PI) / response;
  const step = (now) => {
    let dt = Math.min(0.064, (now - last) / 1000 || 0.016);
    last = now;
    for (; dt > 0; dt -= 0.004) {
      const d = Math.min(dt, 0.004);
      v += (-w * w * (value - target) - 2 * damping * w * v) * d;
      value += v * d;
    }
    if (Math.abs(value - target) < 0.05 && Math.abs(v) < 0.5) { value = target; v = 0; raf = 0; onFrame(value); return; }
    onFrame(value);
    raf = requestAnimationFrame(step);
  };
  return {
    get value() { return value; },
    to(t, velocity) {
      target = t;
      if (velocity != null) v = velocity;
      if (calm()) { value = t; v = 0; onFrame(value); return; }
      if (!raf) { last = performance.now(); raf = requestAnimationFrame(step); }
    },
    set(x) { cancelAnimationFrame(raf); raf = 0; v = 0; value = target = x; onFrame(x); },
    stop() { cancelAnimationFrame(raf); raf = 0; },
  };
}
