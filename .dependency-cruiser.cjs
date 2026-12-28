/** @type {import('dependency-cruiser').IConfiguration} */
module.exports = {
  forbidden: [
    {
      name: "desktop-shell-imports-no-app-source",
      severity: "error",
      comment:
        "The desktop shell starts the API as a process and loads the web client over HTTP; it never imports their source (ADR-0018).",
      from: { path: "^apps/desktop/" },
      to: { path: "^apps/(web|api)/" },
    },
    {
      name: "api-imports-no-app-source",
      severity: "error",
      comment:
        "The API talks to the shell over the process channel (types in desktop-channel) and serves the web client's build; it never imports their source.",
      from: { path: "^apps/api/" },
      to: { path: "^apps/(desktop|web)/" },
    },
    {
      name: "web-client-imports-no-app-source",
      severity: "error",
      comment:
        "The web client reaches the API over HTTP and runs inside the shell's window; it never imports their source (ADR-0030).",
      from: { path: "^apps/web/" },
      to: { path: "^apps/(api|desktop)/" },
    },
    {
      name: "only-the-main-process-imports-electron",
      severity: "error",
      comment:
        "Electron's APIs belong to the shell's main process; the window, the API and the packages run without them (ADR-0018). Each preload entry only exposes its window's named operations (the host bridge, or the recovery key screen), and the smoke test only takes the path to Electron's binary to launch the app.",
      from: { pathNot: "^apps/desktop/electron/(src/main/|smoke/|src/preload/(preload|recovery-key-preload)\\.ts$)" },
      to: { path: "(^|/)node_modules/electron/" },
    },
    {
      name: "shell-common-code-stays-pure",
      severity: "error",
      comment:
        "A mechanism's common/ folder holds code that does no I/O and reaches nothing outside: it imports no Node module, and crypto reaches it through a port (ADR-0036, 2026-12-24 revision). Its specs are test code and may use Node to build their data.",
      from: {
        path: "^apps/desktop/electron/src/main/[^/]+/common/",
        pathNot: "\\.spec\\.ts$",
      },
      to: { dependencyTypes: ["core"] },
    },
    {
      name: "shell-common-code-imports-no-adapter",
      severity: "error",
      comment:
        "A mechanism's common/ folder depends on ports, never on the adapters that implement them (ADR-0036).",
      from: { path: "^apps/desktop/electron/src/main/[^/]+/common/" },
      to: { path: "^apps/desktop/electron/src/main/[^/]+/adapters/" },
    },
    {
      name: "shell-common-code-imports-no-electron",
      severity: "error",
      comment:
        "A mechanism's common/ folder never loads Electron or a package built on it (ADR-0036).",
      from: { path: "^apps/desktop/electron/src/main/[^/]+/common/" },
      to: { path: "(^|/)node_modules/electron(-updater)?/" },
    },
    {
      name: "shell-common-code-borrows-only-types",
      severity: "error",
      comment:
        "A mechanism's common/ folder takes only types from another mechanism's door, since a door also exports adapters; a type import loads nothing when the shell runs (ADR-0036). Its specs are test code and may take another mechanism's fakes from its door (ADR-0036, 2026-12-28 revision).",
      from: {
        path: "^apps/desktop/electron/src/main/([^/]+)/common/",
        pathNot: "\\.spec\\.ts$",
      },
      to: {
        path: "^apps/desktop/electron/src/main/[^/]+/index\\.ts$",
        pathNot: "^apps/desktop/electron/src/main/$1/",
        dependencyTypesNot: ["type-only"],
      },
    },
    {
      name: "shell-mechanisms-meet-at-their-doors",
      severity: "error",
      comment:
        "A mechanism is used through its index.ts, and its fakes through its testing.ts; nothing outside it imports its common/ or adapters/ files (ADR-0036).",
      from: { path: "^apps/desktop/electron/src/main/([^/]+)" },
      to: {
        path: "^apps/desktop/electron/src/main/[^/]+/(common|adapters)/",
        pathNot: "^apps/desktop/electron/src/main/$1/",
      },
    },
    {
      name: "shell-fakes-only-in-specs",
      severity: "error",
      comment:
        "A mechanism's testing.ts exports fakes for specs; the app never imports it (ADR-0036).",
      from: { pathNot: "\\.spec\\.ts$" },
      to: { path: "^apps/desktop/electron/src/main/[^/]+/testing\\.ts$" },
    },
  ],
  options: {
    doNotFollow: { path: "node_modules" },
    exclude: { path: "(^|/)(dist|coverage|\\.angular)/" },
    tsPreCompilationDeps: true,
    enhancedResolveOptions: {
      exportsFields: ["exports"],
      conditionNames: ["import", "require", "node", "default", "types"],
    },
  },
};
