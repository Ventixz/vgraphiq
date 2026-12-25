// Rebuild js/vendor/supabase.js. The app has no build step, so the one dependency is bundled once and committed.
import { execSync } from "node:child_process";
import { mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

const VERSION = "2.121.0", ESBUILD = "0.27.2";
const dir = mkdtempSync(join(tmpdir(), "vendor-")), out = fileURLToPath(new URL("../js/vendor/supabase.js", import.meta.url));
const run = (cmd) => execSync(cmd, { cwd: dir, stdio: "inherit" });
writeFileSync(join(dir, "package.json"), "{}");
writeFileSync(join(dir, "in.js"), 'export { createClient } from "@supabase/supabase-js";');
run(`npm i --no-audit --no-fund @supabase/supabase-js@${VERSION} esbuild@${ESBUILD}`);
run(`npx esbuild in.js --bundle --format=esm --minify --platform=browser --target=es2022 --legal-comments=eof "--banner:js=// @supabase/supabase-js ${VERSION}, MIT, https://github.com/supabase/supabase-js. Built with: node tools/vendor.mjs" "--outfile=${out}"`);
