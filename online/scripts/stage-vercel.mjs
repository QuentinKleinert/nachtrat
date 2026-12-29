// Bundle exactly one application for a file-based Vercel deployment.
import {
  mkdirSync,
  readFileSync,
  readdirSync,
  statSync,
  writeFileSync,
} from "node:fs";
import { dirname, relative, resolve } from "node:path";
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
// Mit Zielordner: die fertige App dorthin schreiben. Ohne: Manifest ausgeben.
const target = process.argv[3];
if (target) {
  for (const f of files) {
    const path = resolve(target, f.file);
    mkdirSync(dirname(path), { recursive: true });
    writeFileSync(path, f.data);
  }
  console.log(files.length + " Dateien nach " + target);
} else console.log(JSON.stringify(files));
