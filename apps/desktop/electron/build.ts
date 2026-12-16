import { build, type BuildOptions } from "esbuild";

const shared: BuildOptions = {
  bundle: true,
  external: ["electron"],
  sourcemap: true,
  logLevel: "warning",
};

await Promise.all([
  build({
    ...shared,
    entryPoints: ["src/main/main.ts"],
    outfile: "dist/main/main.js",
    platform: "node",
    format: "esm",
    target: "node22",
  }),
  build({
    ...shared,
    entryPoints: ["src/preload/preload.ts"],
    outfile: "dist/preload/preload.cjs",
    platform: "browser",
    format: "cjs",
    target: "chrome140",
  }),
]);
