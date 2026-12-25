// Hash router + navigation. A view is a function (params) => Element.
// Optional on the element: .title, .bare (hide nav), .cleanup(), .update(params) -> true when it handled the change itself.
import { h, icon, calm, busy, toast } from "./ui.js";
import { get } from "./store.js";
import { configured, explain } from "./cloud.js";
import { boot, needsCode, needsPassword, isGuest, logOut, knownBrowser, hasNotice, remember } from "./session.js";
import { announce, watchBadges } from "./notices.js";
import { mark, wordmark } from "./logo.js";
import { watchModules, introFor, settle } from "./module-intro.js";

const ROUTES = [
  [/^\/?$/, () => import("./views/home.js"), []],
  [/^\/(login|register|forgot|code|reset)$/, () => import("./views/auth.js"), ["tab"]],
  [/^\/modules$/, () => import("./views/modules.js"), []],
  [/^\/m\/([\w-]+)$/, () => import("./views/module.js"), ["module"]],
  [/^\/m\/([\w-]+)\/about\/([\w-]+)$/, () => import("./views/about.js"), ["module", "doc"]],
  [/^\/m\/([\w-]+)\/([\w-]+)(?:\/([\w-]+))?(?:\/(\d+))?$/, () => import("./views/lesson.js"), ["module", "lesson", "step", "n"]],
  [/^\/play\/bezier(?:\/(\d+))?$/, () => import("./games/bezier.js"), ["level"]],
  [/^\/play\/color-match$/, () => import("./games/color-match.js"), []],
  [/^\/play\/harmony$/, () => import("./games/harmony.js"), []],
  [/^\/dashboard$/, () => import("./views/dashboard.js"), []],
  [/^\/class(?:\/([\w-]+))?$/, () => import("./views/classroom.js"), ["id"]],
  [/^\/settings(?:\/([\w-]+))?$/, () => import("./views/settings.js"), ["tab"]],
];
const LINKS = [["#/", "Home", "home", /^\/?$/], ["#/modules", "Modules", "modules", /^\/(modules|m\/|play)/], ["#/dashboard", "Dashboard", "chart", /^\/(dashboard|class)/], ["#/settings", "Settings", "gear", /^\/settings/]];

const main = document.getElementById("main"), nav = document.getElementById("nav");
let view = null, viewLoad = null, token = 0;

const ind = h("span", { class: "ind", "aria-hidden": "true" });
const links = LINKS.map(([href, label, ic]) => h("a", { href }, icon(ic), label));
/** Settings has the "log out anyway" choice, so work that can't be saved right now is dealt with there. */
async function leave() {
  const done = await logOut();
  location.hash = done ? "#/login" : "#/settings/privacy";
  if (!done) toast("Some work isn't saved to your account yet. Log out from here to choose.", "info");
}
const out = h("button", { class: "nav-out", type: "button", onclick: () => busy(out, leave, (e) => toast(explain(e), "info")) }, icon("logout"), "Log out");
nav.append(h("div", { class: "wrap" },
  h("a", { class: "brand", href: "#/", "aria-label": "VGRAPHIQ home" }, mark(), wordmark()),
  h("nav", { "aria-label": "Main" }, links, ind), out));

function paintNav(path) {
  let on = null;
  LINKS.forEach(([, , , re], i) => {
    if (re.test(path)) { links[i].setAttribute("aria-current", "page"); on = links[i]; } else links[i].removeAttribute("aria-current");
  });
  ind.style.opacity = on ? 1 : 0;
  if (on) ind.style.transform = `translateX(${on.offsetLeft + 14}px) scaleX(${(on.offsetWidth - 28) / 100})`;
}

const missing = () => {
  const el = h("div", { class: "wrap stack" }, h("h1", null, "That page isn't here"), h("p", { class: "muted" }, "The link may be old or mistyped."), h("a", { class: "btn primary", href: "#/modules" }, "Go to modules"));
  el.title = "Not found";
  return el;
};
const broken = () => {
  const el = h("div", { class: "wrap stack" }, h("h1", null, "This page didn't load"), h("p", { class: "muted" }, "Check your connection, then try again. Your progress is safe."), h("button", { class: "btn primary", onclick: () => location.reload() }, "Try again"));
  el.title = "Couldn't load";
  return el;
};

/** Where this person has to go first, or nothing. */
function gate(path) {
  const only = (to) => (path === to ? null : "#" + to);
  if (needsCode()) return only("/code");
  if (needsPassword()) return only("/reset");
  const door = /^\/(login|register|forgot|code|reset)$/.test(path);
  if (!get().user && hasNotice() && path === "/register") return "#/login";
  if (!get().user && (!door || /code|reset/.test(path))) {
    if (!door) remember(location.hash);
    return knownBrowser() || hasNotice() ? "#/login" : "#/register";
  }
  return get().user && door && !(isGuest() && !/code|reset/.test(path)) ? "#/" : null;
}

async function route() {
  const mine = ++token;
  let path = location.hash.slice(1) || "/";
  try { path = decodeURI(path); } catch { /* malformed escape: no route matches, so the not-found view shows */ }
  const door = gate(path);
  if (door) return location.replace(door);
  const intro = introFor(path);
  const hit = ROUTES.map(([re, load, names]) => [re.exec(path), load, names]).find(([m]) => m);
  const params = hit ? Object.fromEntries(hit[2].map((n, i) => [n, hit[0][i + 1]])) : {};
  if (hit && hit[1] === viewLoad && view?.update?.(params)) { document.title = `${view.title} | VGRAPHIQ`; return; }

  let next;
  try { next = hit ? (await hit[1]()).default(params) : missing(); }
  catch (e) { console.error(e); next = broken(); }
  if (intro) await intro.covered;
  if (mine !== token) return next?.cleanup?.(); // a newer navigation won
  next ||= missing();

  const swap = () => {
    if (mine !== token) return next.cleanup?.();
    view?.cleanup?.();
    view = next; viewLoad = hit?.[1];
    nav.hidden = !!next.bare;
    main.replaceChildren(next);
    document.title = next.title ? `${next.title} | VGRAPHIQ` : "VGRAPHIQ";
    scrollTo(0, 0);
    paintNav(path);
  };
  const first = !view;
  if (first || intro || calm() || !document.startViewTransition) swap();
  else {
    const vt = document.startViewTransition(swap);
    vt.ready.catch(() => {}); // rejects when a newer navigation cuts this one short, which is fine
    await vt.updateCallbackDone;
  }
  if (!first) { const t = next.querySelector("h1") || main; t.tabIndex = -1; t.focus({ preventScroll: true }); }
  if (intro) settle(intro, next);
}

document.querySelector("[data-skip]").addEventListener("click", (e) => { e.preventDefault(); main.focus(); });
watchModules(main);
new ResizeObserver(() => paintNav(location.hash.slice(1) || "/")).observe(nav);
document.fonts?.ready.then(() => paintNav(location.hash.slice(1) || "/"));
async function begin() {
  if (!configured) return main.replaceChildren(h("div", { class: "wrap stack" }, h("h1", null, "VGRAPHIQ isn't connected yet"), h("p", { class: "muted" }, "This copy has no database address. See docs/PRODUCTION.md, then run tools/configure.mjs.")));
  const wait = setTimeout(() => main.replaceChildren(h("p", { class: "wrap muted", role: "status" }, "Loading your progress...")), 600);
  try { await boot(); } catch (e) {
    clearTimeout(wait);
    return main.replaceChildren(h("div", { class: "wrap stack" }, h("h1", null, "VGRAPHIQ can't load your account"), h("p", { class: "muted" }, explain(e)), h("button", { class: "btn primary", onclick: () => location.reload() }, "Try again")));
  }
  clearTimeout(wait);
  addEventListener("hashchange", route);
  watchBadges();
  await route();
  announce().catch(() => {});
}
begin();
// fetch the other screens once this one is up, so the first visit to each is instant
setTimeout(() => ROUTES.forEach(([, load]) => load().catch(() => {})), 800);
