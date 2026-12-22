import { homedir } from "node:os";
import { join } from "node:path";
import { app, dialog, ipcMain, session, type BrowserWindow } from "electron";
import {
  announceNewRecoveryKey,
  handSecondBackupFolder,
  startApi,
  stopApi,
  type RunningApi,
} from "./api-process.js";
import { prepareBackupPlaces } from "./backup-places.js";
import { loadDatabaseKey } from "./database-key.js";
import { hostBridgeHandlers, launchStateFrom } from "./host-bridge.js";
import { electronKeystore } from "./keystore.js";
import { localAccessClient } from "./local-access.js";
import { preferredPasswordStore } from "./password-store.js";
import { recoveryKeyHost } from "./recovery-key/recovery-key-host.js";
import {
  confirmRecoveryKey,
  opensDatabaseKey,
  prepareRecoveryKey,
  replaceRecoveryKey,
} from "./recovery-key/recovery-key-store.js";
import {
  openRecoveryKeyWindow,
  registerShellScreenScheme,
  shellScreenSession,
} from "./recovery-key/recovery-key-window.js";
import { registerHostBridge } from "./register-host-bridge.js";
import { secondBackupFolderDialogs } from "./second-backup-folder-dialogs.js";
import {
  readSecondBackupFolder,
  secondBackupFolderChooser,
  suggestedCloudFolder,
} from "./second-backup-folder.js";
import { appFiles } from "./app-files.js";
import { registerRecoveryKeyScreen } from "./recovery-key/register-recovery-key-screen.js";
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
registerShellScreenScheme();

const files = appFiles(
  app.isPackaged
    ? { packaged: true, resourcesPath: process.resourcesPath }
    : {
        packaged: false,
        repositoryRoot: join(import.meta.dirname, "..", "..", "..", "..", ".."),
      },
);
const bridgePreload = join(import.meta.dirname, "..", "preload", "preload.cjs");
const recoveryKeyPreload = join(
  import.meta.dirname,
  "..",
  "preload",
  "recovery-key-preload.cjs",
);
const screensFolder = join(import.meta.dirname, "..", "screens");
const dataFolder = app.getPath("userData");

const databaseKeyLocation = {
  keyFile: join(dataFolder, "database-key.json"),
  databasePath: join(dataFolder, "cauce.db"),
};

const recoveryKeyFiles = {
  wrappedKeyFile: join(dataFolder, "wrapped-database-key.json"),
  pendingKeyFile: join(dataFolder, "pending-recovery-key.json"),
};

const backupSettingsFile = join(dataFolder, "backup-settings.json");

const launch = {
  entry: files.apiEntry,
  workingDirectory: files.apiWorkingDirectory,
  webDist: files.webDist,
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
    const databaseKey = await loadDatabaseKey(
      electronKeystore,
      databaseKeyLocation,
    );
    const backupPlaces = prepareBackupPlaces({
      dataFolder,
      wrappedKeyFile: recoveryKeyFiles.wrappedKeyFile,
      appVersion: app.getVersion(),
      secondFolder: readSecondBackupFolder(backupSettingsFile),
    });
    const runningApi = await startApi(
      launch,
      deriveShellSecrets(databaseKey),
      backupPlaces,
    );
    api = runningApi;
    runningApi.process.once("exit", () => app.quit());
    const localAccess = localAccessClient(runningApi.process);
    const launchAnswer = await localAccess.requestSession();
    const launchState = launchStateFrom(launchAnswer);
    const screens = shellScreenSession(screensFolder);
    let appWindow: BrowserWindow | undefined;
    const recoveryKey = recoveryKeyHost({
      prepare: (profileId) =>
        prepareRecoveryKey(
          electronKeystore,
          recoveryKeyFiles,
          databaseKey,
          profileId,
        ),
      confirm: () => confirmRecoveryKey(recoveryKeyFiles),
      opens: (recoveryKey, profileId) =>
        opensDatabaseKey(
          recoveryKeyFiles.wrappedKeyFile,
          recoveryKey,
          databaseKey,
          profileId,
        ),
      replace: (recoveryKey, profileId) =>
        replaceRecoveryKey(
          recoveryKeyFiles,
          databaseKey,
          profileId,
          recoveryKey,
        ),
      announceNewRecoveryKey: () => announceNewRecoveryKey(runningApi.process),
      openWindow: () =>
        openRecoveryKeyWindow(appWindow, recoveryKeyPreload, screens),
    });
    const windowSession = session.fromPartition(WINDOW_PARTITION);
    const placeSession = (refreshToken: string) =>
      placeRefreshCookie(
        windowSession.cookies,
        runningApi.origin,
        refreshToken,
      );
    if (launchAnswer.type === "session") {
      await placeSession(launchAnswer.refreshToken);
      await recoveryKey.prepare(launchAnswer.profileId);
    }
    const chooseSecondBackupFolder = secondBackupFolderChooser(
      backupSettingsFile,
      {
        ...secondBackupFolderDialogs(() => appWindow),
        handToApi: (folder) =>
          handSecondBackupFolder(runningApi.process, folder),
      },
      () => suggestedCloudFolder(process.env, homedir()),
    );
    registerHostBridge(
      ipcMain,
      hostBridgeHandlers(
        localAccess,
        { launchState },
        placeSession,
        recoveryKey,
        chooseSecondBackupFolder,
      ),
      () => runningApi.origin,
    );
    registerRecoveryKeyScreen(ipcMain, recoveryKey.screen);
    appWindow = openLockedDownWindow(
      runningApi.origin,
      bridgePreload,
      windowSession,
    );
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
