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
