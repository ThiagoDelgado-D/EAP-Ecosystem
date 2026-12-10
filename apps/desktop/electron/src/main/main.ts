import { join } from "node:path";
import { app, BrowserWindow } from "electron";
import { startApi, stopApi, type RunningApi } from "./api-process.js";

const repositoryRoot = join(import.meta.dirname, "..", "..", "..", "..", "..");
const apiFolder = join(repositoryRoot, "apps", "api");

const launch = {
  entry: join(apiFolder, "dist", "apps", "api", "src", "main.js"),
  workingDirectory: apiFolder,
  webDist: join(repositoryRoot, "apps", "web", "dist", "web", "browser"),
  databasePath: join(app.getPath("userData"), "cauce.db"),
};

let api: RunningApi | undefined;

const openWindow = (origin: string): void => {
  const window = new BrowserWindow({ width: 1280, height: 800 });
  void window.loadURL(origin);
};

app
  .whenReady()
  .then(async () => {
    api = await startApi(launch);
    api.process.once("exit", () => app.quit());
    openWindow(api.origin);
  })
  .catch((error: unknown) => {
    console.error(error);
    app.quit();
  });

app.on("window-all-closed", () => {
  if (!api) {
    app.quit();
    return;
  }
  void stopApi(api.process);
});
