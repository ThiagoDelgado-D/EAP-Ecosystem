import { cp, mkdir, readFile, rm, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { build } from "esbuild";

const repositoryRoot = join(import.meta.dirname, "..", "..", "..", "..");
const apiBuild = join(
  repositoryRoot,
  "apps",
  "api",
  "dist",
  "apps",
  "api",
  "src",
);
const webBuild = join(repositoryRoot, "apps", "web", "dist", "web", "browser");
const resources = join(import.meta.dirname, "..", "resources");
const stagedApp = join(import.meta.dirname, "..", "app");
const desktopPackage = JSON.parse(
  await readFile(join(import.meta.dirname, "..", "package.json"), "utf8"),
);
const apiResources = join(resources, "api");

const sqliteDriver = "better-sqlite3-multiple-ciphers";
const targetPlatform = process.argv[2] ?? `${process.platform}-${process.arch}`;

const optionalNestPeersCauceNeverLoads = [
  "@nestjs/microservices",
  "@nestjs/microservices/microservices-module",
  "@nestjs/websockets/socket-module",
  "@fastify/static",
  "class-transformer/storage",
];

const workspacePackagesFromTheirBuilds = {};

const commonJsGlobalsInsideEsm = [
  'import { createRequire } from "node:module";',
  'import { dirname as __bundleDirname } from "node:path";',
  'import { fileURLToPath as __bundleFileUrlToPath } from "node:url";',
  "const require = createRequire(import.meta.url);",
  "const __filename = __bundleFileUrlToPath(import.meta.url);",
  "const __dirname = __bundleDirname(__filename);",
].join(" ");

await rm(resources, { recursive: true, force: true });
await rm(stagedApp, { recursive: true, force: true });

await build({
  entryPoints: [join(apiBuild, "main.js")],
  outfile: join(apiResources, "server", "main.mjs"),
  bundle: true,
  platform: "node",
  format: "esm",
  target: "node22",
  external: [sqliteDriver, ...optionalNestPeersCauceNeverLoads],
  tsconfigRaw: workspacePackagesFromTheirBuilds,
  banner: { js: commonJsGlobalsInsideEsm },
  logLevel: "warning",
});

await cp(
  join(repositoryRoot, "apps", "api", "dist", "schema-migrations.json"),
  join(apiResources, "schema-migrations.json"),
);

const driverSource = join(repositoryRoot, "node_modules", sqliteDriver);
const driverTarget = join(apiResources, "server", "node_modules", sqliteDriver);
await mkdir(join(driverTarget, "prebuilds"), { recursive: true });
await cp(join(driverSource, "lib"), join(driverTarget, "lib"), {
  recursive: true,
});
await cp(
  join(driverSource, "package.json"),
  join(driverTarget, "package.json"),
);
await cp(
  join(driverSource, "prebuilds", `${targetPlatform}.node`),
  join(driverTarget, "prebuilds", `${targetPlatform}.node`),
);

await cp(webBuild, join(resources, "web"), { recursive: true });

await cp(join(import.meta.dirname, "..", "dist"), join(stagedApp, "dist"), {
  recursive: true,
  filter: (source) => !source.endsWith(".map"),
});
await writeFile(
  join(stagedApp, "package.json"),
  JSON.stringify(
    {
      name: desktopPackage.name,
      productName: desktopPackage.productName,
      desktopName: desktopPackage.desktopName,
      version: desktopPackage.version,
      type: desktopPackage.type,
      main: desktopPackage.main,
    },
    null,
    2,
  ),
);
