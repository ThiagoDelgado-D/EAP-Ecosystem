import { cp } from "node:fs/promises";
import { build, type BuildOptions } from "esbuild";
import { bundledFakes } from "./scripts/bundled-fakes.ts";

const commonJsGlobalsInsideEsm = [
  'import { createRequire } from "node:module";',
  'import { dirname as __bundleDirname } from "node:path";',
  'import { fileURLToPath as __bundleFileUrlToPath } from "node:url";',
  "const require = createRequire(import.meta.url);",
  "const __filename = __bundleFileUrlToPath(import.meta.url);",
  "const __dirname = __bundleDirname(__filename);",
].join(" ");

const shared: BuildOptions = {
  bundle: true,
  external: ["electron"],
  sourcemap: true,
  logLevel: "warning",
};

const mainProcess = build({
  ...shared,
  entryPoints: ["src/main/main.ts"],
  outfile: "dist/main/main.js",
  platform: "node",
  format: "esm",
  target: "node22",
  banner: { js: commonJsGlobalsInsideEsm },
  metafile: true,
});

await Promise.all([
  cp(
    "src/screens/recovery-key/index.html",
    "dist/screens/recovery-key/index.html",
  ),
  cp(
    "src/screens/recovery-key/recovery-key.css",
    "dist/screens/recovery-key/recovery-key.css",
  ),
  cp("build/icon.png", "dist/icon.png"),
  cp("src/screens/restore/page/index.html", "dist/screens/restore/index.html"),
  cp(
    "src/screens/restore/page/restore.css",
    "dist/screens/restore/restore.css",
  ),
  mainProcess,
  build({
    ...shared,
    entryPoints: ["src/preload/preload.ts"],
    outfile: "dist/preload/preload.cjs",
    platform: "browser",
    format: "cjs",
    target: "chrome140",
  }),
  build({
    ...shared,
    entryPoints: ["src/preload/recovery-key-preload.ts"],
    outfile: "dist/preload/recovery-key-preload.cjs",
    platform: "browser",
    format: "cjs",
    target: "chrome140",
  }),
  build({
    ...shared,
    entryPoints: ["src/preload/restore-preload.ts"],
    outfile: "dist/preload/restore-preload.cjs",
    platform: "browser",
    format: "cjs",
    target: "chrome140",
  }),
  build({
    ...shared,
    entryPoints: ["src/screens/recovery-key/recovery-key.ts"],
    outfile: "dist/screens/recovery-key/recovery-key.js",
    platform: "browser",
    format: "esm",
    target: "chrome140",
  }),
  build({
    ...shared,
    entryPoints: ["src/screens/restore/page/restore.ts"],
    outfile: "dist/screens/restore/restore.js",
    platform: "browser",
    format: "esm",
    target: "chrome140",
  }),
]);

const fakes = bundledFakes((await mainProcess).metafile);
if (fakes.length > 0) {
  throw new Error(
    `The main process carries fakes that only specs may use: ${fakes.join(", ")}`,
  );
}
