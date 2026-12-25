// Point the app at a Supabase project: node tools/configure.mjs <url> <publishable key> [--google]
// Run without arguments to clear it. Never pass a secret key: these values ship to every browser.
import { readFileSync, writeFileSync } from "node:fs";

const args = process.argv.slice(2), google = args.includes("--google");
const [url = "", key = ""] = args.filter((a) => !a.startsWith("--"));
const origin = url && new URL(url).origin;
if (origin && !/^https:/.test(origin) && !/^http:\/\/(127\.0\.0\.1|localhost)(:|$)/.test(origin)) throw new Error("Use https, except on this computer.");
if (url && !key) throw new Error("The publishable key is missing.");
const role = key.split(".").length === 3 ? JSON.parse(Buffer.from(key.split(".")[1], "base64url")).role : "";
if (key && !(key.startsWith("sb_publishable_") || role === "anon")) throw new Error("That is not a publishable key. Secret keys must never reach the browser.");

const root = new URL("../", import.meta.url);
const edit = (name, fn) => { const f = new URL(name, root); writeFileSync(f, fn(readFileSync(f, "utf8"))); };
edit("js/config.js", (t) => t.replace(/CONFIG = .*/, `CONFIG = ${JSON.stringify({ url: origin, key, google }).replace(/"(\w+)":/g, " $1: ").replace("}", " }")};`));
edit("index.html", (t) => {
  if (!/connect-src [^;"]*/.test(t)) throw new Error("index.html has no connect-src to update.");
  return t.replace(/connect-src [^;"]*/, `connect-src 'self'${origin ? " " + origin : ""}`);
});
console.log(origin ? `Configured for ${origin}${google ? ", Google sign-in on" : ""}` : "Cleared");
