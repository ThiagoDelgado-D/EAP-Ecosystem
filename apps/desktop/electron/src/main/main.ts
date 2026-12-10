import { join } from "node:path";
import { app, BrowserWindow, dialog } from "electron";
import { startApi, stopApi, type RunningApi } from "./api-process.js";
import { loadDatabaseKey } from "./database-key.js";
import { electronKeystore } from "./keystore.js";
import { preferredPasswordStore } from "./password-store.js";

const passwordStore = preferredPasswordStore(
  process.platform,
  process.env.XDG_CURRENT_DESKTOP,
  process.argv,
);
if (passwordStore) {
  app.commandLine.appendSwitch("password-store", passwordStore);
}

const repositoryRoot = join(import.meta.dirname, "..", "..", "..", "..", "..");
const apiFolder = join(repositoryRoot, "apps", "api");
const dataFolder = app.getPath("userData");

const databaseKeyLocation = {
  keyFile: join(dataFolder, "database-key.json"),
  databasePath: join(dataFolder, "cauce.db"),
};

const launch = {
  entry: join(apiFolder, "dist", "apps", "api", "src", "main.js"),
  workingDirectory: apiFolder,
  webDist: join(repositoryRoot, "apps", "web", "dist", "web", "browser"),
  databasePath: databaseKeyLocation.databasePath,
};

let api: RunningApi | undefined;

const openWindow = (origin: string): void => {
  const window = new BrowserWindow({ width: 1280, height: 800 });
  void window.loadURL(origin);
};

const showStartupError = (error: unknown): void => {
  console.error(error);
  const message = error instanceof Error ? error.message : String(error);
  dialog.showErrorBox("Cauce couldn't start", message);
};

app
  .whenReady()
  .then(async () => {
    const databaseKey = await loadDatabaseKey(electronKeystore, databaseKeyLocation);
    api = await startApi(launch, databaseKey);
    api.process.once("exit", () => app.quit());
    openWindow(api.origin);
  })
  .catch((error: unknown) => {
    showStartupError(error);
    app.quit();
  });

app.on("window-all-closed", () => {
  if (!api) {
    app.quit();
    return;
  }
  void stopApi(api.process);
});
