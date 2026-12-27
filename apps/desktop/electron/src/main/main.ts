import { arch, homedir, release } from "node:os";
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
import { hostBridgeHandlers, launchStateFrom } from "./host-bridge.js";
import { localAccessClient } from "./local-access.js";
import { electronKeystore, preferredPasswordStore } from "./keystore/index.js";
import { prepareOwnerOnlyDatabase } from "./private-files/index.js";
import { recoveryKeyHost } from "./recovery-key-screen/recovery-key-host.js";
import {
  confirmRecoveryKey,
  opensDatabaseKey,
  prepareRecoveryKey,
  replaceRecoveryKey,
} from "./recovery-key/index.js";
import {
  openRecoveryKeyWindow,
  registerShellScreenScheme,
  shellScreenSession,
} from "./recovery-key-screen/recovery-key-window.js";
import { registerHostBridge } from "./register-host-bridge.js";
import { secondBackupFolderDialogs } from "./second-backup-folder-dialogs.js";
import { describeSystem } from "./system-description.js";
import {
  readSecondBackupFolder,
  secondBackupFolderChooser,
  suggestedCloudFolder,
} from "./second-backup-folder.js";
import { appFiles } from "./app-files.js";
import { electronUpdateSource } from "./updates/electron-update-source.js";
import { confirmRestartDialog } from "./updates/restart-dialog.js";
import { fileMatchesSha512 } from "./updates/update-integrity.js";
import { updateSettingsStore } from "./updates/update-settings-store.js";
import { updatesInPlaceWork } from "./updates/update-support.js";
import { updatesHost } from "./updates/updates-host.js";
import { registerRecoveryKeyScreen } from "./recovery-key-screen/register-recovery-key-screen.js";
import { deriveShellSecrets, loadDatabaseKey } from "./database-key/index.js";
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
const updateSettingsFile = join(dataFolder, "update-settings.json");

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
    if (databaseKey instanceof Error) throw databaseKey;
    prepareOwnerOnlyDatabase(databaseKeyLocation.databasePath);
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
      prepare: async (profileId) => {
        const state = await prepareRecoveryKey(
          electronKeystore,
          recoveryKeyFiles,
          databaseKey,
          profileId,
        );
        if (state instanceof Error) throw state;
        return state;
      },
      confirm: () => confirmRecoveryKey(recoveryKeyFiles),
      opens: (recoveryKey, profileId) =>
        opensDatabaseKey(recoveryKeyFiles, recoveryKey, databaseKey, profileId),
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
    const inPlaceUpdates = updatesInPlaceWork(
      app.isPackaged,
      process.platform,
      process.env,
    );
    const appUpdates = updatesHost({
      supported: inPlaceUpdates,
      settings: updateSettingsStore(updateSettingsFile),
      source: electronUpdateSource(),
      confirmRestart: confirmRestartDialog(() => appWindow),
      fileMatches: fileMatchesSha512,
      every: (milliseconds, task) => setInterval(task, milliseconds).unref(),
    });
    app.on("before-quit", () => appUpdates.beforeQuit());
    registerHostBridge(
      ipcMain,
      hostBridgeHandlers(
        localAccess,
        { launchState },
        placeSession,
        recoveryKey,
        chooseSecondBackupFolder,
        appUpdates,
        {
          inPlaceUpdates,
          backups: true,
          appVersion: app.getVersion(),
          system: describeSystem({
            platform: process.platform,
            release: release(),
            arch: arch(),
          }),
        },
      ),
      () => runningApi.origin,
    );
    registerRecoveryKeyScreen(ipcMain, recoveryKey.screen);
    appWindow = openLockedDownWindow(
      runningApi.origin,
      bridgePreload,
      windowSession,
    );
    appUpdates.start();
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
