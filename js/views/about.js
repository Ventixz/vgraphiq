// #/m/:module/about/:doc: one module document, with tabs for its siblings and a "Mark as read" action.
import { h, icon } from "../ui.js";
import { blocks } from "../blocks.js";
import { findModule } from "../content/index.js";
import { complete, isDone } from "../store.js";

const docKey = (m, d) => `${m.id}/about/${d.id}`;

function resolve(p) {
  const m = findModule(p.module);
  const i = m?.docs?.findIndex((d) => d.id === p.doc) ?? -1;
  return i >= 0 ? { m, i } : null;
}

/** Next unread doc after this one (wrapping round), else back to the module. */
function afterRead(m, i) {
  const order = [...m.docs.slice(i + 1), ...m.docs.slice(0, i)];
  const unread = order.find((d) => !isDone(docKey(m, d)));
  return unread ? `#/m/${m.id}/about/${unread.id}` : `#/m/${m.id}`;
}

export default function aboutView(params) {
  if (!resolve(params)) return null;
  const root = h("div", { class: "wrap md-page stack" });
  const moduleId = params.module;

  function render(p, focus) {
    const { m, i } = resolve(p);
    const doc = m.docs[i];
    const read = isDone(docKey(m, doc));

    const tabs = h("nav", { class: "md-tabs", "aria-label": "Module documents" },
      h("ul", null, m.docs.map((d) => h("li", null,
        h("a", { class: "md-tab", href: `#/m/${m.id}/about/${d.id}`, "aria-current": d.id === doc.id ? "page" : null },
          d.title,
          isDone(docKey(m, d)) ? [icon("check"), h("span", { class: "sr" }, " (read)")] : null)))));

    const foot = read
      ? h("p", null, h("span", { class: "tag good" }, icon("check"), "Read"))
      : h("button", {
          class: "btn primary", type: "button",
          onclick: () => {
            complete(docKey(m, doc));
            location.hash = afterRead(m, i);
          },
        }, icon("check"), "Mark as read");

    root.replaceChildren(
      h("p", null, h("a", { class: "md-back", href: `#/m/${m.id}` }, icon("left"), `Back to ${m.title}`)),
      tabs,
      h("article", { class: "panel md-doc" },
        h("h1", { tabindex: -1 }, doc.title),
        h("div", { class: "md-prose stack" }, blocks(doc.blocks)),
        h("footer", { class: "md-foot" }, foot)));
    root.title = `${m.title}: ${doc.title}`;
    if (focus) {
      root.querySelector("h1").focus({ preventScroll: true });
      scrollTo(0, 0);
    }
  }

  render(params, false);
  // Same module, new doc: redraw here. Anything else goes through the router.
  root.update = (p) => {
    if (p.module !== moduleId || !resolve(p)) return false;
    render(p, true);
    return true;
  };
  return root;
}
