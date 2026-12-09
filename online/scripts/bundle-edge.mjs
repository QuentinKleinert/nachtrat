import { build } from "esbuild";
import { mkdirSync } from "node:fs";
mkdirSync("supabase/functions/nachtrat-game", { recursive: true });
await build({
  entryPoints: ["server/edge-entry.ts"],
  bundle: true,
  platform: "node",
  target: "es2022",
  format: "esm",
  outfile: "supabase/functions/nachtrat-game/index.ts",
  external: ["node:*", "@supabase/supabase-js", "zod"],
  minify: true,
});
