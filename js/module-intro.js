// Choosing a module: its card grows to fill the screen, the emblem acts out the skill, then both settle into the module page.
// The page changes underneath while the screen is covered, so nothing waits on the animation. Any click or key skips it.
import { h, calm } from "./ui.js";
import { moduleArt, pose } from "./module-art.js";
import { findModule } from "./content/index.js";

const COVER = 420, FOLD = 230, ACT = 900, SETTLE = 460;
const OUT = "cubic-bezier(.22, 1, .36, 1)", INOUT = "cubic-bezier(.65, 0, .2, 1)";
let now = null;

/** A rounded box as a clip, so the veil can be a card, the whole screen, or a tile. */
const clip = (r, round) => `inset(${r.top}px ${innerWidth - r.right}px ${innerHeight - r.bottom}px ${r.left}px round ${round}px)`;
const FULL = "inset(0px 0px 0px 0px round 0px)";

function begin(id, card, art) {
  const from = art.getBoundingClientRect(), box = card.getBoundingClientRect(), size = Math.min(260, innerWidth * 0.56);
  const emblem = moduleArt(id), name = h("p", { class: "mi-name" }, findModule(id).title);
  const veil = h("div", { class: "mi-veil" }), el = h("div", { class: "mi", "aria-hidden": "true" }, veil, emblem, name);
  const mid = { x: innerWidth / 2, y: innerHeight * 0.44 };
  emblem.style.cssText = `width:${size}px;height:${size}px;left:${mid.x - size / 2}px;top:${mid.y - size / 2}px`;
  name.style.top = `${mid.y + size / 2 + 20}px`;
  document.body.append(el);
  art.style.visibility = "hidden";

  const at = (r) => `translate(${r.left + r.width / 2 - mid.x}px, ${r.top + r.height / 2 - mid.y}px) scale(${r.width / size})`;
  const me = { id, el, veil, emblem, name, at, raf: 0, over: false };
  const start = performance.now();
  const covered = veil.animate({ clipPath: [clip(box, 22), FULL] }, { duration: COVER, easing: OUT, fill: "both" }).finished;
  emblem.animate({ transform: [at(from), "none"] }, { duration: COVER + 60, easing: OUT, fill: "both" });
  name.animate({ opacity: [0, 1], transform: ["translateY(14px)", "none"] }, { duration: 320, delay: FOLD + 120, easing: OUT, fill: "both" });
  me.covered = covered.catch(() => {});
  me.acted = new Promise((done) => {
    const frame = (t) => {
      const ms = t - start;
      pose(emblem, ms < FOLD ? 1 - Math.max(ms, 0) / FOLD : Math.min((ms - FOLD) / ACT, 1));
      if (ms < FOLD + ACT && !me.over) me.raf = requestAnimationFrame(frame); else done();
    };
    me.raf = requestAnimationFrame(frame);
  });
  me.skip = () => end(me, true);
  addEventListener("pointerdown", me.skip); addEventListener("keydown", me.skip); addEventListener("resize", me.skip);
  return me;
}

function end(me, quick) {
  if (me.over) return;
  me.over = true;
  cancelAnimationFrame(me.raf);
  removeEventListener("pointerdown", me.skip); removeEventListener("keydown", me.skip); removeEventListener("resize", me.skip);
  if (now === me) now = null;
  me.tile?.style.removeProperty("visibility");
  // when it lands, the real tile is already under it, so the fade only blends the two gradients
  me.el.style.pointerEvents = "none";
  me.el.animate({ opacity: [1, 0] }, { duration: quick ? 140 : 220, easing: "linear", fill: "forwards" }).finished.then(() => me.el.remove());
}

/** Start the act when a pointer picks a module emblem. The keyboard keeps its instant page change. */
export function watchModules(root) {
  root.addEventListener("click", (e) => {
    const card = e.target.closest('a[href^="#/m/"]'), art = card?.querySelector(".m-art");
    if (!art || !e.detail || e.button || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || calm() || !card.animate) return;
    now?.skip();
    now = begin(card.hash.split("/")[2], card, art);
  });
}
/** The act on its way to this path. A different path cancels it. */
export function introFor(path) {
  if (now && path !== `/m/${now.id}`) now.skip();
  return now;
}
/** The module page is in place under the veil: finish the act, then hand the emblem over to its header. */
export async function settle(me, view) {
  await me.acted;
  const tile = view.querySelector(".md-tile"), art = tile?.querySelector(".m-art");
  if (me.over || !view.isConnected || !art) return end(me, true);
  const to = art.getBoundingClientRect(), box = tile.getBoundingClientRect(), opts = { duration: SETTLE, easing: INOUT, fill: "both" };
  me.tile = tile;
  tile.style.visibility = "hidden";
  me.name.animate({ opacity: [1, 0], transform: ["none", "translateY(-8px)"] }, { duration: 160, easing: "ease-out", fill: "both" });
  view.classList.add("is-arriving");
  me.emblem.animate({ transform: ["none", me.at(to)] }, opts);
  await me.veil.animate({ clipPath: [FULL, clip(box, parseFloat(getComputedStyle(tile).borderRadius) || 22)] }, opts).finished.catch(() => {});
  end(me);
}
