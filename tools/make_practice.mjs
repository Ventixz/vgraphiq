// Writes the downloadable practice files from the same shapes the game uses. Run: node tools/make_practice.mjs
import { writeFileSync } from "node:fs";
import { LEVELS } from "../js/games/levels.js";
import { pathD } from "../js/games/bezier-core.js";

const page = (title, body, w = 1190, h = 842) => `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}">
<title>${title}</title>
<rect id="paper" width="${w}" height="${h}" fill="#fff"/>
<text x="48" y="60" font-family="Inter, Arial, sans-serif" font-size="24" font-weight="700" fill="#211a1f">${title}</text>
${body}
</svg>
`;
const model = (levels, note) => `<text x="48" y="90" font-family="Inter, Arial, sans-serif" font-size="15" fill="#5a4c55">${note}</text>
<g id="model" fill="none" stroke="#c8d1da" stroke-width="7" stroke-linejoin="round" stroke-linecap="round">
` + levels.map((l, i) => {
  const cols = Math.min(levels.length, 3), cell = 1094 / cols, k = [0, 0, 0.8, levels.length > 3 ? 0.5 : 0.52][cols];
  const x = 48 + (i % cols + 0.5) * cell - 400 * k, y = (levels.length > 3 ? 130 + Math.floor(i / cols) * 340 : 290 - 60 * k * cols / 3);
  return `<g id="${l.name.toLowerCase().replace(/ /g, "-")}" transform="translate(${x.toFixed(0)} ${y.toFixed(0)}) scale(${k.toFixed(3)})">${l.model.map((p) => `<path d="${pathD(p.nodes, p.closed)}"/>`).join("")}</g>`;
}).join("\n") + `\n</g>\n<g id="your-path" fill="none" stroke="#d92b3a" stroke-width="2"></g>`;

const by = (id) => LEVELS.filter((l) => l.lesson === id);
writeFileSync("practice/01-straight-paths.svg", page("Practice File 01: Straight Paths", model(by("l1"), "Recreate each element on the your-path layer using only corner points.")));
writeFileSync("practice/02-curves.svg", page("Practice File 02: Curves", model(by("l2"), "Recreate each shape on the your-path layer. Revise until your node count is close to the model.")));
writeFileSync("practice/03-icons-letterforms.svg", page("Practice File 03: Icons and Letterforms", model(by("l3"), "Reference shapes. Trace one, or bring a basic mark of your own.")));

const box = (x, y, w, h, fill, id) => `<rect id="${id}" x="${x}" y="${y}" width="${w}" height="${h}" fill="${fill}" stroke="#c8d1da" stroke-width="2"/>`;
const label = (x, y, t) => `<text x="${x}" y="${y}" font-family="Inter, Arial, sans-serif" font-size="15" fill="#211a1f">${t}</text>`;
writeFileSync("practice/04-color-basics.svg", page("Practice File 04: Color Basics",
  label(48, 110, "1. Build a five-step value scale from one base hue. 2. Label each step with its approximate hex and HSB values.")
  + ["1", "2", "3", "4", "5"].map((t, i) => box(48 + i * 220, 140, 200, 180, "#ffffff", `step-${t}`) + label(48 + i * 220, 348, "Hex") + label(48 + i * 220, 374, "HSB")).join("")
  + label(48, 440, "3. Place the same base color in both centers to observe simultaneous contrast.")
  + box(48, 470, 420, 300, "#f3efec", "light-background") + box(188, 550, 140, 140, "#ffffff", "base-on-light")
  + box(508, 470, 420, 300, "#211a1f", "dark-background") + box(648, 550, 140, 140, "#ffffff", "base-on-dark")));
