// The Bézier game. Click = corner, drag = smooth point, first point = close.
// Shift constrains, Alt unlinks, Ctrl/Cmd+Z and Ctrl+Y / Shift+Cmd+Z undo and redo. Buttons cover all of it on touch.
import { h, s, icon, bar, calm, clamp } from "../ui.js";
import { get, score, complete, isDone, bezierPoints, lessonState } from "../store.js";
import { findModule } from "../content/index.js";
import { pathD, grade, countNodes, constrain } from "./bezier-core.js";
import { LEVELS } from "./levels.js";

const W = 800, H = 520, SNAP = 11;
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const lastOf = (lesson) => LEVELS.findLastIndex((l) => l.lesson === lesson) + 1;

export default function bezier(params) {
  let level = 0, lv, paths = [], undo = [], redo = [], drag = null, cursor = null, kbd = null, won = false, demo = 0, mine = "[]", handleMode = false;
  const sticky = { shift: false, alt: false };

  // artboard
  const model = s("g", { class: "bz-model" }), band = s("path", { class: "bz-band" }), fill = s("path", { class: "bz-fill" }), trace = s("path", { class: "bz-trace" }), marks = s("g"), ghostPen = s("g", { class: "bz-pen", hidden: true }, s("path", { d: "M0 0 9 23 21 30 30 21 23 9ZM0 0 14 14M24 33l9-9 5 5-9 9z" }));
  const ring = s("circle", { class: "bz-cursor", r: 9, hidden: true });
  const board = s("svg", { class: "bz-board", viewBox: `0 0 ${W} ${H}`, tabindex: 0, role: "application", "aria-label": "Artboard. Click to place points, drag to pull handles. With the keyboard: arrow keys move the pen, Shift with arrows moves it finely, Enter places a point, H switches to pulling the last point's handles." },
    s("defs", null, s("linearGradient", { id: "bz-g", x1: 0, y1: 0, x2: 1, y2: 1 }, s("stop", { offset: 0, "stop-color": "#ffe7ae" }), s("stop", { offset: 0.55, "stop-color": "#ffc98a" }), s("stop", { offset: 1, "stop-color": "#ee8272" }))),
    model, fill, trace, band, marks, ring, ghostPen);

  // chrome
  const title = h("h1", null), stage = h("span", { class: "muted num" }), tip = h("p", { class: "bz-tip" });
  const pips = h("div", { class: "bz-pips", "aria-hidden": "true" }), count = h("span", { class: "num" }), status = h("p", { class: "bz-status", role: "status", "aria-live": "polite" });
  const pts = h("span", { class: "num" }), ptsBar = bar(bezierPoints() / 1000, "Points", "points");
  const tool = (label, ic, onclick, extra = {}) => h("button", { class: "btn sm", type: "button", onclick, ...extra }, icon(ic), label);
  const bUndo = tool("Undo", "undo", () => step(undo, redo)), bRedo = tool("Redo", "redo", () => step(redo, undo));
  const bShift = tool("Constrain", "target", () => stick("shift"), { "aria-pressed": "false", title: "Same as holding Shift" });
  const bAlt = tool("Unlink", "pen", () => stick("alt"), { "aria-pressed": "false", title: "Same as holding Alt or Option" });
  const bShow = tool("Show me", "play", () => (demo ? stopDemo() : playDemo()));
  const back = h("a", { class: "btn quiet sm" }, icon("left"), "Leave");
  const picker = h("nav", { class: "bz-levels", "aria-label": "Levels" });
  const result = h("div", { class: "bz-result", hidden: true });

  const el = h("div", { class: "bz" },
    h("header", { class: "bz-top" }, back, h("div", { class: "bz-title" }, title, stage), picker),
    h("div", { class: "bz-body" },
      h("aside", { class: "bz-side" },
        h("div", { class: "bz-tipbox" }, icon("bulb"), tip),
        h("div", { class: "bz-count" }, count, pips), status),
      h("div", { class: "bz-stage" }, board, result)),
    h("footer", { class: "bz-foot" },
      h("div", { class: "bz-points" }, pts, ptsBar),
      h("div", { class: "row bz-tools" }, bUndo, bRedo, tool("Clear", "reset", () => { if (paths.length) edit(() => { paths = []; }); }), bShift, bAlt, bShow)));
  el.bare = true;

  // ---- state
  const snapshot = () => JSON.stringify(paths);
  function edit(change) { stopDemo(); undo.push(snapshot()); redo = []; change(); settle(); }
  function step(from, to) { if (!from.length || won || drag) return; stopDemo(); to.push(snapshot()); paths = JSON.parse(from.pop()); settle(); }
  function stick(k) { sticky[k] = !sticky[k]; (k === "shift" ? bShift : bAlt).setAttribute("aria-pressed", sticky[k]); }
  const openPath = () => (paths.length && !paths.at(-1).closed ? paths.at(-1) : null);
  const modelNodes = () => lv.model.flatMap((m) => m.nodes);
  const lastNode = () => paths.at(-1)?.nodes.at(-1);

  function snapNode(x, y) {
    let best = null, d = SNAP;
    for (const m of modelNodes()) { const q = Math.hypot(m.x - x, m.y - y); if (q < d) { d = q; best = m; } }
    return best ? [best.x, best.y] : [x, y];
  }
  function snapHandle(node, x, y) {
    const m = modelNodes().find((q) => q.x === node.x && q.y === node.y);
    if (m) for (const [a, b] of [[m.ox, m.oy], [m.ix, m.iy], ...(m.ox != null ? [[2 * m.x - m.ox, 2 * m.y - m.oy]] : []), ...(m.ix != null ? [[2 * m.x - m.ix, 2 * m.y - m.iy]] : [])])
      if (a != null && Math.hypot(a - x, b - y) < SNAP) return [a, b];
    return [x, y];
  }
  const constrained = (from, x, y, on) => { if (!on || !from) return [x, y]; const [dx, dy] = constrain(x - from.x, y - from.y); return [from.x + dx, from.y + dy]; };
  const near = (a, b, x, y, r) => a != null && Math.hypot(a - x, b - y) <= r;

  function setHandle(node, side, x, y, linked) {
    const o = side === "o" ? "i" : "o";
    if (Math.hypot(x - node.x, y - node.y) < SNAP) x = y = null; // dropped back on its point: that side goes straight
    node[side + "x"] = x; node[side + "y"] = y;
    if (!linked || x == null) return;
    const len = drag?.fresh || node[o + "x"] == null ? Math.hypot(x - node.x, y - node.y) : Math.hypot(node[o + "x"] - node.x, node[o + "y"] - node.y);
    const a = Math.atan2(y - node.y, x - node.x);
    node[o + "x"] = node.x - Math.cos(a) * len; node[o + "y"] = node.y - Math.sin(a) * len;
  }
  const smooth = (n) => n.ix != null && n.ox != null && Math.abs(Math.sin(Math.atan2(n.iy - n.y, n.ix - n.x) - Math.atan2(n.oy - n.y, n.ox - n.x))) < 0.02 && (n.ix - n.x) * (n.ox - n.x) + (n.iy - n.y) * (n.oy - n.y) < 0;

  /** What is under the pen: a handle, the closing point, a point, or empty artboard. */
  function hit(x, y, r) {
    const cur = openPath();
    if (cur && cur.nodes.length > 1 && near(cur.nodes[0].x, cur.nodes[0].y, x, y, r)) return { type: "close", node: cur.nodes[0], path: cur };
    for (const p of [...paths].reverse()) for (const n of [...p.nodes].reverse()) {
      if (near(n.x, n.y, x, y, r * 0.8)) return { type: "node", node: n };
      for (const side of ["o", "i"]) if (near(n[side + "x"], n[side + "y"], x, y, r * 0.8)) return { type: "handle", node: n, side };
    }
    return null;
  }
  function place(x, y, shift) {
    if (countNodes(paths) >= lv.budget) { say("No nodes left. Undo a step or clear and try again.", "bad"); return null; }
    const prev = openPath()?.nodes.at(-1);
    [x, y] = snapNode(...constrained(prev, x, y, shift));
    const node = { x, y, ix: null, iy: null, ox: null, oy: null };
    const cur = openPath();
    if (cur) cur.nodes.push(node); else paths.push({ closed: false, nodes: [node] });
    return node;
  }

  // ---- pointer
  const at = (e) => { const p = new DOMPoint(e.clientX, e.clientY).matrixTransform(board.getScreenCTM().inverse()); return [p.x, p.y]; };
  const reach = (e) => (e.pointerType === "touch" ? 24 : 12) / (board.getScreenCTM().a || 1);
  board.addEventListener("pointerdown", (e) => {
    if (won || (e.button && e.pointerType === "mouse") || drag) return;
    stopDemo();
    kbd = null; ring.setAttribute("hidden", "");
    const [x, y] = at(e), t = hit(x, y, reach(e)), alt = e.altKey || sticky.alt;
    const before = snapshot();
    if (t?.type === "handle") drag = { ...t, linked: smooth(t.node) };
    else if (t?.type === "close") { t.path.closed = true; drag = { type: "pull", node: t.node, closing: true, sx: x, sy: y }; }
    else if (t && alt) { drag = { type: "convert", node: t.node, sx: x, sy: y }; }
    else if (t) drag = { ...t, dx: t.node.x - x, dy: t.node.y - y, from: { ...t.node } };
    else {
      const node = place(x, y, e.shiftKey || sticky.shift);
      if (!node) return;
      drag = { type: "pull", node, fresh: true, sx: x, sy: y };
    }
    drag.before = before; drag.id = e.pointerId;
    board.setPointerCapture(e.pointerId);
    board.focus({ preventScroll: true });
    paint();
  });
  board.addEventListener("pointermove", (e) => {
    const [x, y] = at(e);
    cursor = [x, y];
    if (!drag) { if (e.pointerType === "mouse") { board.dataset.over = hit(x, y, reach(e))?.type || ""; paintBand(e.shiftKey || sticky.shift); } return; }
    if (e.pointerId !== drag.id) return;
    const alt = e.altKey || sticky.alt, shift = e.shiftKey || sticky.shift, n = drag.node;
    if (drag.type === "node") {
      if (!drag.moved && Math.hypot(x + drag.dx - drag.from.x, y + drag.dy - drag.from.y) < 3) return;
      let nx = x + drag.dx, ny = y + drag.dy;
      [nx, ny] = snapNode(...constrained(drag.from, nx, ny, shift));
      for (const k of ["i", "o"]) if (drag.from[k + "x"] != null) { n[k + "x"] = drag.from[k + "x"] + nx - drag.from.x; n[k + "y"] = drag.from[k + "y"] + ny - drag.from.y; }
      n.x = nx; n.y = ny; drag.moved = true;
    } else if (drag.type === "handle") {
      setHandle(n, drag.side, ...snapHandle(n, ...constrained(n, x, y, shift)), drag.linked && !alt); drag.moved = true;
    } else if (drag.moved || Math.hypot(x - drag.sx, y - drag.sy) > 5) {
      drag.moved = true;
      const p = snapHandle(n, ...constrained(n, x, y, shift));
      if (drag.closing && alt) { // closing drag with Alt shapes only the arriving side
        n.ix = 2 * n.x - p[0]; n.iy = 2 * n.y - p[1];
      } else setHandle(n, "o", ...p, !alt);
    }
    paint();
  });
  const release = (e) => {
    if (!drag || e.pointerId !== drag.id) return;
    const d = drag; drag = null;
    if (d.type === "node" && !d.moved && d.node === openPath()?.nodes.at(-1)) d.node.ox = d.node.oy = null; // click the last point: next segment starts straight
    if (d.type === "convert" && !d.moved) d.node.ix = d.node.iy = d.node.ox = d.node.oy = null; // Alt-click: back to a corner
    if (snapshot() !== d.before) { undo.push(d.before); redo = []; }
    settle();
  };
  board.addEventListener("pointerup", release);
  board.addEventListener("pointercancel", (e) => { if (drag?.id === e.pointerId) { paths = JSON.parse(drag.before); drag = null; settle(); } });
  board.addEventListener("pointerleave", () => { if (!drag) { cursor = null; paintBand(); } });

  // ---- keyboard
  board.addEventListener("keydown", (e) => {
    if (won || e.ctrlKey || e.metaKey) return;
    const dir = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key];
    if (dir) {
      e.preventDefault(); stopDemo();
      const k = e.shiftKey ? 1 : 10, n = lastNode();
      if (handleMode && n) {
        kbd = [clamp((n.ox ?? n.x) + dir[0] * k, 0, W), clamp((n.oy ?? n.y) + dir[1] * k, 0, H)];
        edit(() => { drag = { fresh: true }; setHandle(n, "o", ...kbd, !sticky.alt); drag = null; });
      } else kbd = kbd ? [clamp(kbd[0] + dir[0] * k, 0, W), clamp(kbd[1] + dir[1] * k, 0, H)] : n ? [n.x, n.y] : [W / 2, H / 2];
      cursor = kbd; paint(); paintBand();
    } else if (e.key === "Enter" || e.key === " ") {
      e.preventDefault(); stopDemo();
      if (handleMode) { handleMode = false; say("Pen mode."); return; }
      kbd ||= [W / 2, H / 2];
      const t = hit(kbd[0], kbd[1], SNAP);
      if (t?.type === "close") edit(() => { t.path.closed = true; });
      else if (!t) { const b = snapshot(), n = place(kbd[0], kbd[1], sticky.shift); if (n) { undo.push(b); redo = []; kbd = [n.x, n.y]; settle(); } }
    } else if (e.key.toLowerCase() === "h" && lastNode()) { handleMode = !handleMode; say(handleMode ? "Handle mode. Arrow keys pull the last point's handles. Press H to go back." : "Pen mode."); }
  });
  const onKey = (e) => {
    if (!(e.ctrlKey || e.metaKey) || e.altKey) return;
    const k = e.key.toLowerCase();
    if (k === "z") { e.preventDefault(); e.shiftKey ? step(redo, undo) : step(undo, redo); }
    else if (k === "y") { e.preventDefault(); step(redo, undo); }
  };
  addEventListener("keydown", onKey);

  // ---- drawing
  const allD = () => paths.map((p) => pathD(p.nodes, p.closed)).join("");
  function paint() {
    const d = allD();
    trace.setAttribute("d", d);
    fill.setAttribute("d", paths.every((p) => p.closed) ? d : "");
    const kids = [];
    paths.forEach((p) => p.nodes.forEach((n, i) => {
      for (const k of ["i", "o"]) if (n[k + "x"] != null) kids.push(s("line", { class: "bz-arm", x1: n.x, y1: n.y, x2: n[k + "x"], y2: n[k + "y"] }), s("circle", { class: "bz-handle", cx: n[k + "x"], cy: n[k + "y"], r: 5 }));
      kids.push(s("rect", { class: "bz-node" + (p === openPath() && i === 0 && p.nodes.length > 1 ? " first" : ""), x: n.x - 5.5, y: n.y - 5.5, width: 11, height: 11 }));
    }));
    marks.replaceChildren(...kids);
    const used = countNodes(paths);
    [...pips.children].forEach((c, i) => c.classList.toggle("on", i < used));
    count.textContent = `${used} of ${lv.budget} nodes used`;
    bUndo.disabled = !undo.length || won; bRedo.disabled = !redo.length || won;
    if (kbd) { ring.removeAttribute("hidden"); ring.setAttribute("cx", kbd[0]); ring.setAttribute("cy", kbd[1]); }
  }
  function paintBand(shift) {
    const n = openPath()?.nodes.at(-1);
    if (!n || !cursor || drag || won || demo) return band.setAttribute("d", "");
    const [x, y] = constrained(n, ...cursor, shift);
    band.setAttribute("d", pathD([n, { x, y }], false));
  }
  function say(text, kind = "") { status.textContent = text; status.dataset.kind = kind; }

  /** Runs after every finished edit: redraw, then judge. */
  function settle() {
    paint(); paintBand();
    const r = grade(paths, lv);
    if (r.pass) return win(r);
    if (r.used >= lv.budget && !openPath()) say("Every node is used and the shape is still off. Undo, or adjust a point.", "bad");
    else if (paths.length && paths.every((p) => p.closed) && r.precision < 0.93) say("Closed, but it drifts from the guide. Drag a point or handle to fix it.", "bad");
    else if (paths.length && paths.every((p) => p.closed) && lv.model.length > paths.length) say(`${lv.model.length - paths.length} more ${lv.model.length - paths.length === 1 ? "path" : "paths"} to go.`);
    else say("");
  }

  function win(r) {
    won = true;
    const improved = score(`bezier/${level}`, r.points), from = lv.lesson;
    band.setAttribute("d", ""); ring.setAttribute("hidden", "");
    const total = LEVELS.map((l, i) => (l.lesson === from ? get().best[`bezier/${i + 1}`] : 1)).every(Boolean);
    const first = total && !isDone(`pen/${from}/drill`) && complete(`pen/${from}/drill`);
    if (!total || !first) complete(`pen/play/${level}`);
    const end = level === lastOf(from);
    el.classList.add("won");
    if (!calm() && trace.getAttribute("d")) {
      const len = trace.getTotalLength();
      trace.animate([{ strokeDasharray: `${len} ${len}`, strokeDashoffset: len }, { strokeDasharray: `${len} ${len}`, strokeDashoffset: 0 }], { duration: 800, easing: "cubic-bezier(.4,0,.1,1)" });
    }
    const head = h("h2", { tabindex: -1 }, end && total ? "Congratulations! Stage complete" : `${lv.name} traced`);
    result.replaceChildren(head,
      h("p", { class: "num" }, h("strong", null, `${r.points} points`), ` with ${r.used} of ${lv.budget} nodes.`, improved ? "" : ` Your best is ${get().best[`bezier/${level}`]}.`),
      h("div", { class: "row" },
        !end ? h("a", { class: "btn primary", href: `#/play/bezier/${level + 1}` }, "Next level", icon("right")) : h("a", { class: "btn primary", href: `#/m/pen/${from}${total ? "" : "/drill"}` }, total ? "Continue lesson" : "Back to lesson", icon("right")),
        h("button", { class: "btn", type: "button", onclick: () => load(level) }, icon("reset"), "Play again")));
    result.hidden = false;
    points(); drawPicker();
    say("");
    setTimeout(() => head.focus({ preventScroll: true }), 50);
  }

  // ---- "Show me": the pen traces the model once
  async function playDemo() {
    const run = (demo = Math.random());
    mine = snapshot();
    paths = []; bShow.lastChild.textContent = "Stop"; ghostPen.removeAttribute("hidden"); say("Watch the pen. Click the artboard to take over.");
    const live = () => demo === run;
    const go = (a, b, ms, f) => new Promise((done) => {
      if (calm()) { f(b); return setTimeout(done, ms / 2); }
      const t0 = performance.now();
      const tick = (t) => { if (!live()) return done(); const k = clamp((t - t0) / ms, 0, 1), q = 1 - (1 - k) ** 3; f([a[0] + (b[0] - a[0]) * q, a[1] + (b[1] - a[1]) * q]); k < 1 ? requestAnimationFrame(tick) : done(); };
      requestAnimationFrame(tick);
    });
    let pen = [W - 60, H - 60];
    const move = (p) => { pen = p; ghostPen.setAttribute("transform", `translate(${p[0]} ${p[1]})`); };
    for (const m of lv.model) {
      const p = { closed: false, nodes: [] }; paths.push(p);
      for (const n of m.nodes) {
        await go(pen, [n.x, n.y], 380, move); if (!live()) return;
        const c = { x: n.x, y: n.y, ix: null, iy: null, ox: null, oy: null }; p.nodes.push(c); paint();
        if (n.ox != null || n.ix != null) {
          const to = n.ox != null ? [n.ox, n.oy] : [2 * n.x - n.ix, 2 * n.y - n.iy];
          await go([n.x, n.y], to, 320, (q) => { move(q); if (n.ix != null) { const k = Math.hypot(q[0] - n.x, q[1] - n.y) / (Math.hypot(to[0] - n.x, to[1] - n.y) || 1); c.ix = n.x + (n.ix - n.x) * k; c.iy = n.y + (n.iy - n.y) * k; } if (n.ox != null) { c.ox = q[0]; c.oy = q[1]; } paint(); });
          if (!live()) return;
        }
      }
      if (m.closed) { await go(pen, [m.nodes[0].x, m.nodes[0].y], 380, move); if (!live()) return; p.closed = true; paint(); }
      await wait(250); if (!live()) return;
    }
    await wait(700);
    if (live()) { stopDemo(); say("Your turn."); }
  }
  /** Ends the demo, finished or interrupted, and puts the learner's own drawing back. */
  function stopDemo() {
    if (!demo) return;
    demo = 0; bShow.lastChild.textContent = "Show me"; ghostPen.setAttribute("hidden", "");
    paths = JSON.parse(mine);
    say(""); paint(); paintBand();
  }

  // ---- level
  function points() { const p = bezierPoints(); pts.textContent = `${p} of 1000 points`; ptsBar.set(p / 1000); }
  const pen = findModule("pen"), usable = (l) => ["open", "done"].includes(lessonState(pen, pen.lessons.find((x) => x.id === l.lesson)));
  function drawPicker() {
    picker.replaceChildren(...LEVELS.map((l, i) => {
      const best = get().best[`bezier/${i + 1}`], ok = usable(l), label = `Level ${i + 1}, ${l.name}${best ? `, best ${best} points` : ""}${ok ? "" : ", locked"}`;
      return h(ok ? "a" : "span", { class: "bz-lv" + (best ? " got" : ""), href: ok && `#/play/bezier/${i + 1}`, "aria-label": label, title: label, role: ok ? null : "img", "aria-current": i + 1 === level ? "page" : null }, String(i + 1));
    }));
  }
  function load(n) {
    stopDemo(); level = n; lv = LEVELS[n - 1];
    paths = []; undo = []; redo = []; drag = null; won = false; kbd = null; handleMode = false;
    el.classList.remove("won"); result.hidden = true; ring.setAttribute("hidden", "");
    title.textContent = "Bézier game"; stage.textContent = `Level ${n}: ${lv.name}`; tip.textContent = lv.tip; el.title = `Level ${n}, Bézier game`;
    back.href = `#/m/pen/${lv.lesson}/drill`;
    const curves = lv.model.some((m) => m.nodes.some((q) => q.ox != null || q.ix != null));
    const d = lv.model.map((m) => pathD(m.nodes, m.closed)).join("");
    model.replaceChildren(s("path", { class: curves ? "bz-guide curves" : "bz-guide", d }), ...lv.model.flatMap((m) => m.nodes.flatMap((q) => [
      ...["i", "o"].filter((k) => q[k + "x"] != null).flatMap((k) => [s("line", { class: "bz-garm", x1: q.x, y1: q.y, x2: q[k + "x"], y2: q[k + "y"] }), s("circle", { class: "bz-ghandle", cx: q[k + "x"], cy: q[k + "y"], r: 5 })]),
      s("rect", { class: "bz-gnode", x: q.x - 4, y: q.y - 4, width: 8, height: 8 })])));
    pips.replaceChildren(...Array.from({ length: lv.budget }, () => h("i")));
    say(""); points(); drawPicker(); paint(); paintBand(); frame();
  }
  /** Tall screens crop the artboard to the shape so it stays big enough to draw on. */
  function frame() {
    const { width, height } = board.getBoundingClientRect();
    if (!width || width / height > 1.2) return board.setAttribute("viewBox", `0 0 ${W} ${H}`);
    const reachOf = (k) => modelNodes().flatMap((q) => [q[k], ...["i", "o"].filter((d) => q[d + k] != null).flatMap((d) => [q[d + k], 2 * q[k] - q[d + k]])]); // handles and their mirror images
    const xs = reachOf("x"), ys = reachOf("y");
    const x = Math.min(...xs) - 24, y = Math.min(...ys) - 24;
    board.setAttribute("viewBox", `${x} ${y} ${Math.max(...xs) - x + 24} ${Math.max(...ys) - y + 24}`);
  }
  const fit = new ResizeObserver(() => { if (!drag) frame(); });
  fit.observe(board);
  const wanted = (p) => { const n = clamp(Number(p.level) || 1, 1, LEVELS.length); return usable(LEVELS[n - 1]) ? n : (history.replaceState(null, "", "#/play/bezier/1"), 1); };
  el.update = (p) => { load(wanted(p)); title.tabIndex = -1; title.focus({ preventScroll: true }); return true; };
  el.cleanup = () => { demo = 0; fit.disconnect(); removeEventListener("keydown", onKey); };
  load(wanted(params));
  return el;
}
