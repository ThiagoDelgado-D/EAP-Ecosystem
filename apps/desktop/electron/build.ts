import { build } from "esbuild";

await build({
  entryPoints: ["src/main/main.ts"],
  outfile: "dist/main/main.js",
  bundle: true,
  platform: "node",
  format: "esm",
  target: "node22",
  external: ["electron"],
  sourcemap: true,
  logLevel: "warning",
});
