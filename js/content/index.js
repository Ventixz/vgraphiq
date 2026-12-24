import pen from "./pen.js";
import color from "./color.js";

// These two have no curriculum in the source prototype. Add a `docs` and `lessons` array like pen.js to open them.
const letter = { id: "letter", title: "Letter shaping", short: "Letter shaping", icon: "letter", blurb: "Lessons for this module are being prepared.", docs: [], lessons: [] };
const type = { id: "type", title: "Typography", short: "Typography", icon: "type", blurb: "Lessons for this module are being prepared.", docs: [], lessons: [] };

export const MODULES = [pen, color, letter, type];
export const findModule = (id) => MODULES.find((m) => m.id === id);
