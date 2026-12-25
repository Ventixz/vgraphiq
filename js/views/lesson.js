// #/m/:module/:lesson/:step/:n. One lesson, one step at a time, all inside one sheet.
import { h, s, icon, rich, clamp, calm, spring, toast, busy } from "../ui.js";
import { blocks } from "../blocks.js";
import { diagram } from "../diagrams/index.js";
import { MODULES, findModule } from "../content/index.js";
import { LEVELS } from "../games/levels.js";
import { get, set, complete, xp, isDone, lessonProgress, lessonState } from "../store.js";
import { explain } from "../cloud.js";
import { isGuest, handIn, takeBack, download } from "../session.js";

const keyOf = (m, l, st) => `${m.id}/${l.id}/${st.id}`;
const lk = (m, l) => `${m.id}/${l.id}`;
const stepHref = (m, l, st) => `#/m/${m.id}/${l.id}/${st.id}`;
const firstOpen = (m, l) => l.steps.find((st) => !isDone(keyOf(m, l, st))) ?? l.steps[0];
const nextModule = (m) => MODULES.slice(MODULES.indexOf(m) + 1).find((x) => x.lessons?.length);
const resolve = (p) => {
  const m = findModule(p.module);
  const l = m?.lessons?.find((x) => x.id === p.lesson);
  return m && l ? { m, l } : null;
};
/** Rewrite the address bar without a hashchange, so the router does not redraw. */
const sync = (path) => { if (location.hash !== "#" + path) history.replaceState(null, "", "#" + path); };
const fmtSize = (n) => (n < 1024 ? `${n} B` : n < 1048576 ? `${Math.round(n / 1024)} KB` : `${(n / 1048576).toFixed(1)} MB`);
const MAX_FILE = 10 * 1048576; // the bucket has the same limit
const acceptedExts = (accept) => (accept || "").split(",").map((x) => x.trim().toLowerCase()).filter((x) => x.startsWith("."));

export default function lessonView(params) {
  if (!resolve(params)) return null;
  const root = h("div", { class: "wrap lp" });
  let p = params;               // params of the current draw
  let teardown = [];
  const later = (fn) => teardown.push(fn);
  const on = (target, type, fn, opts) => {
    target.addEventListener(type, fn, opts);
    later(() => target.removeEventListener(type, fn, opts));
  };
  const cleanup = () => { const fns = teardown; teardown = []; fns.forEach((f) => f()); };

  function draw(next, opts = {}) {
    cleanup();
    p = next;
    const { m, l } = resolve(next);
    const open = ["open", "done"].includes(lessonState(m, l));
    const st = open ? (l.steps.find((x) => x.id === next.step) ?? firstOpen(m, l)) : null;
    if (open && st.id !== "read") sync(`/m/${m.id}/${l.id}/${st.id}`);

    const sheet = h("div", { class: "lp-sheet" }, open ? body(m, l, st, next.n, opts) : unavailable(m, l));
    root.replaceChildren(
      h("header", { class: "lp-head" },
        h("a", { class: "lp-back", href: `#/m/${m.id}` }, icon("left"), `Back to ${m.title}`),
        h("h1", null, l.title),
        open ? stepPath(m, l, st) : null),
      sheet);
    root.title = `${m.title}: ${l.title}`;
    if (opts.focus) {
      scrollTo(0, 0);
      sheet.querySelector("[tabindex='-1']")?.focus({ preventScroll: true });
    }
  }

  /** Complete a step, then show the lesson panel, the reflection panel, or the next step. */
  function finish(m, l, st) {
    const before = xp();
    complete(keyOf(m, l, st));
    const gained = xp() - before;
    if (lessonProgress(m, l) === 1) return draw(p, { panel: "lesson", gained, focus: true });
    if (st.id === "reflect") return draw(p, { panel: "reflect", focus: true });
    location.hash = stepHref(m, l, l.steps[l.steps.indexOf(st) + 1] ?? firstOpen(m, l));
  }

  function body(m, l, st, n, opts) {
    if (opts.panel === "lesson") return lessonPanel(m, l, opts.gained);
    if (opts.panel === "reflect") return reflectPanel(m);
    if (st.id === "read") return readStep(m, l, st, n);
    if (st.id === "drill") return drillStep(m, l, st);
    if (st.id === "transfer") return transferStep(m, l, st);
    if (st.id === "check") return checkStep(m, l, st);
    if (st.id === "reflect") return reflectStep(m, l, st);
    return h("p", null, "This step is in preparation.");
  }

  // ---- read: the slide deck -------------------------------------------------

  function readStep(m, l, st, n) {
    const slides = st.slides || [];
    if (!slides.length) return h("p", null, "This step is in preparation.");
    const last = slides.length - 1;
    let i = clamp((parseInt(n, 10) || 1) - 1, 0, last);
    sync(`/m/${m.id}/${l.id}/read/${i + 1}`);

    const view = h("div", { class: "lp-view" });
    const count = h("p", { class: "lp-count num", "aria-live": "polite" });
    const dots = h("div", { class: "lp-dots", role: "group", "aria-label": "Slides" },
      slides.map((sl, k) => h("button", {
        class: "lp-dot", type: "button", "aria-label": `Slide ${k + 1}: ${sl.title}`,
        onclick: () => goTo(k, k > i ? 1 : -1),
      })));
    const prev = h("button", { class: "btn", type: "button", onclick: () => goTo(i - 1, -1) }, icon("left"), "Previous");
    const next = h("button", { class: "btn primary", type: "button", onclick: advance });
    const nextStep = l.steps[l.steps.indexOf(st) + 1];
    const finishLabel = nextStep ? `Finish and start the ${nextStep.title.toLowerCase()}` : "Finish";

    let cur = null;   // the visible slide
    let spr = null;   // the running swipe spring
    let settle = null; // finishes a swipe that is still springing, when a new touch starts

    function slideEl(sl) {
      const fig = sl.visual ? diagram(sl.visual) : null;
      const el = h("section", { class: "lp-slide" },
        h("h2", { class: "lp-slide-title", tabindex: -1 }, sl.title),
        h("div", { class: fig ? "lp-split" : "lp-single" },
          fig ? h("div", { class: "lp-visual" }, fig) : null,
          h("div", { class: "lp-copy" },
            sl.heading ? h("h3", null, sl.heading) : null,
            blocks(sl.blocks))));
      el.dispose = () => fig?.cleanup?.();
      return el;
    }

    function paint() {
      prev.disabled = i === 0;
      next.replaceChildren(i === last ? finishLabel : "Next", icon("right"));
      count.replaceChildren(`${i + 1} of ${slides.length}`, h("span", { class: "sr" }, `: ${slides[i].heading || slides[i].title}`));
      [...dots.children].forEach((d, k) => { d.tabIndex = k === i ? 0 : -1; k === i ? d.setAttribute("aria-current", "true") : d.removeAttribute("aria-current"); });
    }

    /** Move to slide `to`. dir is +1 for forward, -1 back. Keyboard and dots pass anim false. */
    function goTo(to, dir, { anim = true, outgoing = true } = {}) {
      if (to === i || to < 0 || to > last) return;
      i = to;
      const prevEl = cur, had = document.activeElement;
      // a slide still leaving is dropped at once
      for (const el of view.querySelectorAll(".is-leaving")) {
        el.getAnimations().forEach((a) => a.cancel());
        el.dispose?.();
        el.remove();
      }
      if (prevEl) {
        prevEl.getAnimations().forEach((a) => a.cancel());
        prevEl.style.transform = "";
        if (anim && outgoing && !calm()) {
          prevEl.classList.add("is-leaving");
          prevEl.inert = true;
          prevEl.setAttribute("aria-hidden", "true");
          const out = prevEl.animate(
            [{ opacity: 1, transform: "translateX(0)" }, { opacity: 0, transform: `translateX(${-24 * dir}px)` }],
            { duration: 320, easing: "ease-in", fill: "forwards" });
          out.onfinish = () => { prevEl.dispose?.(); prevEl.remove(); };
        } else {
          prevEl.dispose?.();
          prevEl.remove();
        }
      }
      cur = slideEl(slides[i]);
      view.append(cur);
      paint();
      sync(`/m/${m.id}/${l.id}/read/${i + 1}`);
      if (anim && !calm()) {
        cur.animate(
          [{ opacity: 0, transform: `translateX(${24 * dir}px)` }, { opacity: 1, transform: "translateX(0)" }],
          { duration: 320, easing: "cubic-bezier(.22, 1, .36, 1)" });
      }
      // Next and Previous keep focus so they can be pressed again; anything that vanished hands focus to the new slide
      if (!had?.isConnected || had === document.body || had.disabled || dots.contains(had)) cur.querySelector("h2").focus({ preventScroll: true });
    }

    function advance() {
      if (i < last) goTo(i + 1, 1);
      else finish(m, l, st);
    }

    // keyboard: instant, and only when focus is not in something that uses the arrows
    on(document, "keydown", (e) => {
      if (!root.isConnected || e.altKey || e.ctrlKey || e.metaKey || e.shiftKey) return;
      if (e.key !== "ArrowLeft" && e.key !== "ArrowRight") return;
      if (e.target.closest?.("input, textarea, select, [contenteditable], svg, .table")) return;
      e.preventDefault();
      if (e.key === "ArrowRight") goTo(i + 1, 1, { anim: false });
      else goTo(i - 1, -1, { anim: false });
    });

    // touch swipe: follows the finger, rubber-bands at the ends, then springs to commit or return
    const SKIP = "svg, input, textarea, select, table, button, a, label, [contenteditable]";
    let drag = null;
    on(view, "pointerdown", (e) => {
      if (e.pointerType !== "touch" || !e.isPrimary || e.target.closest(SKIP)) return;
      settle?.();
      drag = { id: e.pointerId, x0: e.clientX, y0: e.clientY, x: e.clientX, t: e.timeStamp, v: 0, dx: 0, axis: null, el: cur };
    });
    on(view, "pointermove", (e) => {
      if (!drag || e.pointerId !== drag.id) return;
      const dx = e.clientX - drag.x0, dy = e.clientY - drag.y0;
      if (!drag.axis) {
        if (Math.abs(dx) < 8 && Math.abs(dy) < 8) return;
        drag.axis = Math.abs(dx) > Math.abs(dy) ? "x" : "y";
        if (drag.axis === "y") { drag = null; return; }
        view.setPointerCapture(e.pointerId);
        drag.el.getAnimations().forEach((a) => a.cancel());
      }
      const dt = e.timeStamp - drag.t || 16;
      drag.v = (e.clientX - drag.x) / dt;
      drag.x = e.clientX;
      drag.t = e.timeStamp;
      drag.dx = dx;
      const edge = (dx > 0 && i === 0) || (dx < 0 && i === last);
      drag.el.style.transform = `translateX(${edge ? dx * 0.35 : dx}px)`;
    });
    const endDrag = (e) => {
      if (!drag || e.pointerId !== drag.id) return;
      const g = drag;
      drag = null;
      if (g.axis === "x") release(g.dx, g.v, g.el);
    };
    on(view, "pointerup", endDrag);
    on(view, "pointercancel", endDrag);

    function release(dx, v, el) {
      const w = view.clientWidth;
      const dir = -Math.sign(dx);            // swipe left goes forward
      const to = i + dir;
      const commit = to >= 0 && to <= last && (Math.abs(dx) > w * 0.25 || (Math.abs(v) > 0.5 && Math.sign(v) === Math.sign(dx)));
      const target = commit ? Math.sign(dx) * w : 0;
      let done = false;
      const finishSwipe = () => {
        if (done) return;
        done = true;
        settle = null;
        el.style.transform = "";
        if (commit) goTo(to, dir, { anim: true, outgoing: false });
      };
      spr = spring(dx, (x) => {
        el.style.transform = `translateX(${x}px)`;
        if (x === target) finishSwipe();
      }, { response: 0.35 });
      settle = () => { spr.stop(); finishSwipe(); };
      spr.to(target, v * 1000);
    }

    later(() => {
      spr?.stop();
      settle = null;
      for (const el of view.children) el.dispose?.();
    });

    cur = slideEl(slides[i]);
    view.append(cur);
    paint();
    return h("div", { class: "lp-deck" },
      view,
      h("div", { class: "lp-controls" }, prev, h("div", { class: "lp-mid" }, count, dots), next));
  }

  // ---- drill: the game lives in its own route -------------------------------

  function drillStep(m, l, st) {
    const done = isDone(keyOf(m, l, st));
    const nxt = l.steps[l.steps.indexOf(st) + 1];
    const best = get().best;
    let progress = null, start = st.href;
    if (st.href?.startsWith("#/play/bezier/")) {
      // Bezier levels belong to lessons through LEVELS; this lesson's levels are the ones tagged with its id
      const mine = LEVELS.map((lv, i) => ({ n: i + 1, lv })).filter((x) => x.lv.lesson === l.id);
      const traced = (n) => best[`bezier/${n}`] > 0;
      progress = `${mine.filter((x) => traced(x.n)).length} of ${mine.length} levels traced`;
      start = `#/play/bezier/${(mine.find((x) => !traced(x.n)) ?? mine[0]).n}`;
    } else if (st.href?.startsWith("#/play/")) {
      const b = best[st.href.slice(7)];
      if (b != null) progress = `Best so far: ${b} points`;
    }
    return h("div", { class: "lp-drill" },
      h("div", { class: "lp-drill-art" }, drillArt(m)),
      h("div", { class: "lp-drill-copy stack" },
        h("h2", { tabindex: -1 }, st.name),
        h("p", null, rich(st.text)),
        progress ? h("p", { class: "num" }, progress) : null,
        done ? h("p", null, h("span", { class: "tag good" }, icon("check"), "Done")) : null,
        h("div", { class: "row" },
          done
            ? h("a", { class: "btn", href: st.href }, icon("reset"), "Play again")
            : h("a", { class: "btn primary lg", href: start }, icon("play"), "Start drill"),
          done && nxt ? h("a", { class: "btn primary", href: stepHref(m, l, nxt) }, `Next: ${nxt.title}`, icon("right")) : null)));
  }

  // ---- transfer: practice file in, no upload ---------------------------------

  const whoSees = () => isGuest() ? "Only a note of the name is kept, in this browser. Create an account to hand in files."
    : get().user.inClass ? `Your instructor in ${get().user.className || "your class"} can open this file.`
      : "Saved to your account. Join a class from the Dashboard so your instructor can open it.";

  function transferStep(m, l, st) {
    const k = lk(m, l);
    const box = h("div", { class: "lp-transfer lp-narrow stack" });
    const err = h("p", { class: "err", "aria-live": "polite" });

    // Choosing and dropping share one path. An account uploads the file; a guest only gets a note of its name
    let sending = false;
    async function take(f) {
      if (!f || sending) return;
      const exts = acceptedExts(st.accept);
      if (exts.length && !exts.some((x) => f.name.toLowerCase().endsWith(x))) {
        err.textContent = `That file type isn't accepted here. Use ${exts.join(", ")}.`;
        return;
      }
      if (!f.size || f.size > MAX_FILE) { err.textContent = f.size ? "That file is over 10 MB. Export a smaller one." : "That file is empty."; return; }
      err.textContent = "";
      if (isGuest()) set((s2) => { s2.files[k] = { name: f.name, size: f.size, at: Date.now() }; });
      else {
        sending = true;
        const zone = box.querySelector(".lp-dropzone");
        zone.setAttribute("aria-busy", "true");
        zone.querySelector(".lp-drop-text").textContent = `Uploading ${f.name}...`;
        try { await handIn(k, f); } catch (e) { sending = false; paint(false); box.querySelector(".lp-file .err").textContent = explain(e); return; }
        sending = false;
      }
      if (box.isConnected) paint(true);
    }

    function paint(focus) {
      const saved = get().files[k];
      const input = h("input", {
        class: "sr", type: "file", accept: st.accept,
        onchange: (e) => { take(e.target.files[0]); e.target.value = ""; },
      });
      const zone = h("div", {
        class: "lp-dropzone",
        ondragover: (e) => { e.preventDefault(); zone.classList.add("is-over"); },
        ondragleave: () => zone.classList.remove("is-over"),
        ondrop: (e) => { e.preventDefault(); zone.classList.remove("is-over"); take(e.dataTransfer.files[0]); },
      },
        h("p", { class: "lp-drop-text" }, saved ? "Drop another file to replace it" : "Drop your file here"),
        h("p", { class: "muted small" }, "or"),
        h("label", { class: "lp-drop" }, input, icon("upload"), h("span", null, saved ? "Choose a different file" : "Choose a file")));
      box.replaceChildren(
        h("h2", { tabindex: -1 }, "Transfer challenge"),
        h("div", { class: "lp-prose" }, blocks(st.blocks)),
        st.file ? h("p", null, h("a", { class: "btn", href: st.file, download: "" }, icon("download"), "Download practice file")) : null,
        st.saveAs ? h("p", null, "Save your file as ", h("strong", null, st.saveAs), ".") : null,
        h("div", { class: "lp-file stack" },
          zone,
          err,
          saved
            ? h("div", { class: "lp-saved stack" },
                h("p", { tabindex: -1, class: "lp-saved-name" }, h("strong", null, saved.name), ` (${fmtSize(saved.size)}) `, isGuest() ? null : h("span", { class: "tag good" }, saved.feedback ? "Reviewed" : "Handed in")),
                saved.feedback ? h("p", { class: "lp-feedback-note" }, h("strong", null, "From your instructor: "), saved.feedback) : null,
                h("p", { class: "muted small" }, whoSees()),
                h("div", { class: "row" },
                  saved.path ? h("button", { class: "btn sm", type: "button", onclick: (e) => busy(e.currentTarget, () => download(saved.path, saved.name), (x) => toast(explain(x), "info")) }, icon("download"), "Download") : null,
                  h("button", {
                    class: "btn quiet sm", type: "button",
                    onclick: (e) => {
                      if (isGuest()) { set((s2) => { delete s2.files[k]; }); return paint(true); }
                      busy(e.currentTarget, async () => { await takeBack(k); paint(true); }, (x) => toast(explain(x), "info"));
                    },
                  }, icon("trash"), "Remove")))
            : h("p", { class: "muted small" }, "No file chosen yet.")),
        h("div", { class: "row" },
          h("button", {
            class: "btn primary", type: "button", "aria-disabled": String(!saved),
            onclick: () => { if (get().files[k]) finish(m, l, st); },
          }, "Mark transfer as done")));
      if (focus) box.querySelector(saved ? ".lp-saved-name" : "h2").focus({ preventScroll: true });
    }
    paint(false);
    return box;
  }

  // ---- check: one question at a time -----------------------------------------

  function checkStep(m, l, st) {
    const qs = st.questions || [];
    const k = lk(m, l);
    const live = h("p", { class: "sr", "aria-live": "polite" });
    const box = h("div", { class: "lp-check stack" });
    let qi = 0, right = 0, keyPick = null, curFig = null;
    later(() => curFig?.cleanup?.());

    function question() {
      curFig?.cleanup?.();
      keyPick = null;
      const q = qs[qi];
      let picked = null;
      const fig = q.visual ? diagram({ ...q.visual, still: true }) : null;
      curFig = fig;
      const marks = [];
      const opts = q.options.map((o, j) => {
        const mark = h("span", { class: "lp-mark", "aria-hidden": "true" });
        marks.push(mark);
        return h("button", {
          class: "sel lp-opt", type: "button", "aria-keyshortcuts": String(j + 1),
          onclick: () => pick(j),
        }, h("span", { class: "lp-key num", "aria-hidden": "true" }, String(j + 1)), h("span", { class: "lp-opt-text" }, rich(o)), mark);
      });
      const feedback = h("p", { class: "lp-feedback" });
      const nextBtn = h("button", { class: "btn primary", type: "button", hidden: true, onclick: advance },
        qi < qs.length - 1 ? "Next question" : "See result", icon("right"));

      function pick(j) {
        if (picked !== null || j >= q.options.length) return;
        picked = j;
        const ok = j === q.answer;
        if (ok) right++;
        opts.forEach((b, kk) => {
          b.setAttribute("aria-disabled", "true");
          if (kk === q.answer) { b.classList.add("is-right"); marks[kk].replaceChildren(icon("check")); }
          if (kk === j && !ok) { b.classList.add("is-wrong"); marks[kk].replaceChildren(icon("x")); }
        });
        const text = ok ? "Correct" : `The answer is ${q.options[q.answer]}.`;
        feedback.replaceChildren(icon(ok ? "check" : "x"), text);
        feedback.className = `lp-feedback ${ok ? "is-good" : "is-bad"}`;
        live.textContent = text;
        nextBtn.hidden = false;
        nextBtn.focus({ preventScroll: true });
      }
      keyPick = pick;

      box.replaceChildren(
        h("p", { class: "muted small num" + (fig ? "" : " lp-qcount") }, `Question ${qi + 1} of ${qs.length}`),
        h("div", { class: fig ? "lp-split" : "lp-single lp-narrow" },
          fig ? h("div", { class: "lp-visual" }, fig) : null,
          h("div", { class: "lp-copy" },
            h("h2", { tabindex: -1 }, q.q),
            h("div", { class: "lp-options", role: "group", "aria-label": "Answers" }, opts))),
        h("div", { class: fig ? "stack" : "stack lp-narrow" }, feedback, h("div", { class: "row" }, nextBtn)));
      box.querySelector("h2").focus({ preventScroll: true });
    }

    function advance() {
      qi++;
      if (qi < qs.length) question();
      else results();
    }

    function results() {
      keyPick = null;
      curFig?.cleanup?.();
      const prev = get().quiz[k];
      if (!prev || right > prev.right) set((s2) => { s2.quiz[k] = { right, total: qs.length }; });
      const text = `${right} of ${qs.length} right first time`;
      live.textContent = text;
      box.replaceChildren(
        h("h2", { tabindex: -1 }, text),
        h("div", { class: "row" },
          h("button", { class: "btn", type: "button", onclick: () => { right = 0; qi = 0; question(); } }, icon("reset"), "Try again"),
          h("button", { class: "btn primary", type: "button", onclick: () => finish(m, l, st) }, "Finish lesson")));
      box.querySelector("h2").focus({ preventScroll: true });
    }

    on(document, "keydown", (e) => {
      if (!root.isConnected || e.altKey || e.ctrlKey || e.metaKey || e.shiftKey) return;
      if (e.target.closest?.("input, textarea, select, [contenteditable]")) return;
      const j = Number(e.key) - 1;
      if (Number.isInteger(j) && j >= 0 && keyPick) keyPick(j);
    });

    if (!qs.length) return h("div", { class: "stack" }, h("p", null, "No questions yet."),
      h("button", { class: "btn primary", type: "button", onclick: () => finish(m, l, st) }, "Finish lesson"));
    question();
    return h("div", null, box, live);
  }

  // ---- reflect: notes that save themselves ------------------------------------

  function reflectStep(m, l, st) {
    const k = lk(m, l);
    const saved = get().notes[k] || "";
    const status = h("p", { class: "small muted", "aria-live": "polite" }, saved ? "Saved" : "");
    const ta = h("textarea", { class: "input", id: "lp-notes", rows: 6, maxlength: 5000, "aria-labelledby": "lp-q", value: saved });
    let timer = 0;
    const write = () => set((s2) => { s2.notes[k] = ta.value; });
    const gate = () => finishBtn.setAttribute("aria-disabled", String(ta.value.trim().length < 10));
    const finishBtn = h("button", {
      class: "btn primary", type: "button", "aria-disabled": String(saved.trim().length < 10),
      onclick: () => {
        if (ta.value.trim().length < 10) return;
        if (timer) { clearTimeout(timer); timer = 0; }
        write();
        finish(m, l, st);
      },
    }, "Finish module");

    on(ta, "input", () => {
      clearTimeout(timer);
      status.textContent = "Saving...";
      timer = setTimeout(() => { timer = 0; write(); status.textContent = "Saved"; }, 400);
      gate();
    });
    later(() => { if (timer) { clearTimeout(timer); timer = 0; write(); } });

    return h("div", { class: "lp-reflect lp-narrow stack" },
      h("h2", { id: "lp-q", tabindex: -1 }, st.q),
      ta,
      h("div", { class: "row between" }, status, finishBtn));
  }

  // ---- panels after the last step -------------------------------------------

  function lessonPanel(m, l, gained) {
    const i = m.lessons.indexOf(l);
    const nxt = m.lessons[i + 1];
    const nxtOpen = nxt && lessonState(m, nxt) === "open";
    return h("section", { class: "lp-done stack" },
      h("h2", { tabindex: -1 }, `Lesson ${i + 1} complete`),
      h("p", { class: "num" }, gained ? `+${gained} XP on this step. ` : null, `${xp()} XP in total.`),
      h("div", { class: "row" },
        nxtOpen ? h("a", { class: "btn primary lg", href: stepHref(m, nxt, firstOpen(m, nxt)) }, `Start lesson ${i + 2}`, icon("right")) : null,
        nxt && !nxtOpen ? h("p", { class: "muted" }, `Lesson ${i + 2} is in preparation.`) : null,
        h("a", { class: "btn", href: `#/m/${m.id}` }, `Back to ${m.title}`)));
  }

  function reflectPanel(m) {
    const nm = nextModule(m);
    return h("section", { class: "lp-done stack" },
      h("h2", { tabindex: -1 }, "Reflection saved"),
      h("p", { class: "muted" }, "Your notes are saved. Find them on the Dashboard."),
      h("div", { class: "row" },
        h("a", { class: "btn", href: "#/dashboard" }, icon("chart"), "Dashboard"),
        nm
          ? h("a", { class: "btn primary", href: `#/m/${nm.id}` }, `Next module: ${nm.title}`, icon("right"))
          : h("a", { class: "btn primary", href: "#/modules" }, "All modules")));
  }

  function unavailable(m, l) {
    const i = m.lessons.indexOf(l);
    const soon = lessonState(m, l) === "soon";
    return h("div", { class: "lp-empty stack" },
      h("h2", { tabindex: -1 }, soon ? "In preparation" : "Locked for now"),
      h("p", { class: "muted" }, soon ? `${l.title} is being prepared.` : `Finish lesson ${i} to unlock this lesson.`),
      h("a", { class: "btn", href: `#/m/${m.id}` }, icon("left"), `Back to ${m.title}`));
  }

  root.update = (next) => {
    // Only a change of slide stays in place; anything else is a new view, so the router handles the transition and focus
    if (next.module !== p.module || next.lesson !== p.lesson || next.step !== p.step) return false;
    draw(next, { focus: true });
    return true;
  };
  root.cleanup = cleanup;
  draw(params);
  return root;
}

function stepPath(m, l, st) {
  return h("nav", { class: "lp-path", "aria-label": "Lesson steps" },
    h("ol", null, l.steps.map((x) => {
      const d = isDone(keyOf(m, l, x));
      return h("li", null, h("a", {
        href: stepHref(m, l, x),
        class: d ? "is-done" : null,
        "aria-current": x === st ? "step" : null,
      },
        h("span", { class: "lp-node", "aria-hidden": "true" }, d ? icon("check") : null),
        x.title,
        d ? h("span", { class: "sr" }, " (done)") : null));
    })));
}

const WHEEL = ["#ff2600", "#fb6312", "#f69f23", "#fac712", "#feef00", "#7fd200", "#00b500", "#00c2af", "#006fc4", "#3a48ba", "#7421b0", "#d2298e"];
/** Twelve hues with a complementary pair picked out. */
function wheelArt() {
  const at = (deg, r) => [160 + r * Math.sin((deg * Math.PI) / 180), 100 - r * Math.cos((deg * Math.PI) / 180)].map((v) => v.toFixed(2)).join(" ");
  const ink = { stroke: "#2e2e2e", "stroke-width": 2.6 };
  return s("svg", { class: "lp-art", viewBox: "0 0 320 200", "aria-hidden": "true" },
    WHEEL.map((fill, i) => s("path", { fill, d: `M160 100L${at(i * 30 - 15, 84)}A84 84 0 0 1 ${at(i * 30 + 15, 84)}Z` })),
    s("path", { ...ink, d: `M${at(-30, 81)}L${at(150, 81)}` }),
    [11, 5].map((i) => { const [cx, cy] = at(i * 30, 81).split(" "); return s("circle", { ...ink, cx, cy, r: 11.5, fill: WHEEL[i] }); }));
}

function drillArt(m) {
  if (m.id === "color") return wheelArt();
  return s("svg", { class: "lp-art", viewBox: "0 0 320 200", "aria-hidden": "true" },
    s("path", { class: "lp-curve", d: "M28 164 C 96 36, 176 176, 292 40" }),
    s("path", { class: "lp-nib", d: "M150 150 Q 160 92 196 46 Q 232 92 242 150 Z" }),
    s("path", { class: "lp-nib", d: "M196 46 V112" }),
    s("circle", { class: "lp-nib", cx: 196, cy: 124, r: 6 }),
    [[28, 164], [292, 40]].map(([x, y]) => s("rect", { class: "lp-anchor", x: x - 5, y: y - 5, width: 10, height: 10 })));
}
