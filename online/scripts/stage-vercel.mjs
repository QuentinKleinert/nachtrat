// Bundle exactly one application for a file-based Vercel deployment.
import { readFileSync, readdirSync, statSync } from "node:fs";
import { resolve, relative } from "node:path";
const online = process.argv[2] === "online";
const root = resolve(import.meta.dirname, "../..");
const app = online ? resolve(root, "online") : root;
const files = [];
function collect(path) {
  const file = relative(app, path);
  if (statSync(path).isDirectory()) {
    for (const n of readdirSync(path).sort())
      if (!n.startsWith(".")) collect(resolve(path, n));
    return;
  }
  if (!/\.(tsx?|json|html|svg|css|js)$/.test(file) || file.includes(".test."))
    return;
  // Nur für die lokale Entwicklung (PGlite, nachgebaute Anmeldung).
  if (file === "server/local.ts") return;
  let source = path;
  if (online && /^src\/(game|content)\//.test(file))
    source = resolve(root, file);
  files.push({ file, data: readFileSync(source, "utf8"), encoding: "utf-8" });
}
for (const f of [
  "index.html",
  "package.json",
  "package-lock.json",
  "tsconfig.json",
  "vite.config.ts",
  "vercel.json",
  "src",
  "public",
  ...(online ? ["api", "server"] : []),
])
  collect(resolve(app, f));
console.log(JSON.stringify(files));
