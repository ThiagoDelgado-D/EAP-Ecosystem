import { join } from "node:path";
import { app, dialog, ipcMain, session } from "electron";
import { startApi, stopApi, type RunningApi } from "./api-process.js";
import { loadDatabaseKey } from "./database-key.js";
import { hostBridgeHandlers, launchStateFrom } from "./host-bridge.js";
import { electronKeystore } from "./keystore.js";
import { localAccessClient } from "./local-access.js";
import { preferredPasswordStore } from "./password-store.js";
import { registerHostBridge } from "./register-host-bridge.js";
import { deriveShellSecrets } from "./secrets.js";
import { openLockedDownWindow } from "./window.js";
import { placeRefreshCookie, WINDOW_PARTITION } from "./window-session.js";

const passwordStore = preferredPasswordStore(
  process.platform,
  process.env.XDG_CURRENT_DESKTOP,
  process.argv,
);
if (passwordStore) {
  app.commandLine.appendSwitch("password-store", passwordStore);
}

const repositoryRoot = join(import.meta.dirname, "..", "..", "..", "..", "..");
const bridgePreload = join(import.meta.dirname, "..", "preload", "preload.cjs");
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

const showStartupError = (error: unknown): void => {
  console.error(error);
  const message = error instanceof Error ? error.message : String(error);
  dialog.showErrorBox("Cauce couldn't start", message);
};

app
  .whenReady()
  .then(async () => {
    const databaseKey = await loadDatabaseKey(electronKeystore, databaseKeyLocation);
    const runningApi = await startApi(launch, deriveShellSecrets(databaseKey));
    api = runningApi;
    runningApi.process.once("exit", () => app.quit());
    const localAccess = localAccessClient(runningApi.process);
    const launchAnswer = await localAccess.requestSession();
    const launchState = launchStateFrom(launchAnswer);
    const windowSession = session.fromPartition(WINDOW_PARTITION);
    const placeSession = (refreshToken: string) =>
      placeRefreshCookie(
        windowSession.cookies,
        runningApi.origin,
        refreshToken,
      );
    if (launchAnswer.type === "session") {
      await placeSession(launchAnswer.refreshToken);
    }
    registerHostBridge(
      ipcMain,
      hostBridgeHandlers(localAccess, { launchState }, placeSession),
      () => runningApi.origin,
    );
    openLockedDownWindow(runningApi.origin, bridgePreload, windowSession);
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
