import { arch, homedir, hostname, release } from "node:os";
import { join } from "node:path";
import {
  app,
  dialog,
  ipcMain,
  session,
  type BrowserWindow,
  type Session,
} from "electron";
import { HOST_EVENTS, type BackupRestoreOutcome } from "desktop-channel";
import {
  announceNewRecoveryKey,
  handSecondBackupFolder,
  localAccessClient,
  startApi,
  stopApi,
  type RunningApi,
} from "./api-process/index.js";
import { prepareBackupPlaces } from "./backup-places.js";
import { sendToAppWindow } from "./bridge-channel/index.js";
import { hostBridgeHandlers, launchStateFrom } from "./host-bridge.js";
import { electronKeystore, preferredPasswordStore } from "./keystore/index.js";
import { prepareOwnerOnlyDatabase } from "./private-files/index.js";
import {
  confirmRecoveryKey,
  opensDatabaseKey,
  prepareRecoveryKey,
  readLocalProfile,
  replaceRecoveryKey,
} from "./recovery-key/index.js";
import {
  openRecoveryKeyWindow,
  recoveryKeyHost,
  registerRecoveryKeyScreen,
} from "./recovery-key-screen/index.js";
import {
  openRestoreScreen,
  unlockCauseOf,
  type RestoreScreenSession,
} from "./restore-screen/index.js";
import {
  registerShellScreenScheme,
  shellScreenSession,
} from "./shell-screens/index.js";
import { registerHostBridge } from "./register-host-bridge.js";
import { listBackupCopies, RestoreUnavailableError } from "./restore/index.js";
import { secondBackupFolderDialogs } from "./second-backup-folder-dialogs.js";
import { describeSystem } from "./system-description.js";
import {
  readSecondBackupFolder,
  secondBackupFolderChooser,
  suggestedCloudFolder,
} from "./second-backup-folder.js";
import { suggestedBackupsFinder } from "./suggested-backups.js";
import { appFiles } from "./app-files.js";
import { electronUpdateSource } from "./updates/electron-update-source.js";
import { confirmRestartDialog } from "./updates/restart-dialog.js";
import { fileMatchesSha512 } from "./updates/update-integrity.js";
import { updateSettingsStore } from "./updates/update-settings-store.js";
import { updatesInPlaceWork } from "./updates/update-support.js";
import { updatesHost } from "./updates/updates-host.js";
import { deriveShellSecrets, loadDatabaseKey } from "./database-key/index.js";
import {
  openLockedDownWindow,
  placeRefreshCookie,
  WINDOW_PARTITION,
} from "./window/index.js";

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
const restorePreload = join(
  import.meta.dirname,
  "..",
  "preload",
  "restore-preload.cjs",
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

const restorePlaces = {
  dataFolder,
  databasePath: databaseKeyLocation.databasePath,
  keyFile: databaseKeyLocation.keyFile,
  wrappedKeyFile: recoveryKeyFiles.wrappedKeyFile,
  schemaMigrations: files.schemaMigrations,
};

const restoreScreenPlaces = {
  keystore: electronKeystore,
  location: databaseKeyLocation,
  recoveryKeyFiles,
  restore: restorePlaces,
};

const findSuggestedBackups = suggestedBackupsFinder({
  suggestedFolder: () => suggestedCloudFolder(process.env, homedir()),
  copiesIn: (folder) => {
    const copies = listBackupCopies(files.schemaMigrations, folder);
    if (copies instanceof RestoreUnavailableError) return undefined;
    return copies;
  },
});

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

interface OpenedDatabase {
  databaseKey: string;
  restoreScreen?: RestoreScreenSession;
}

const openDatabase = async (
  screens: Session,
): Promise<OpenedDatabase | undefined> => {
  const loaded = await loadDatabaseKey(electronKeystore, databaseKeyLocation);
  if (!(loaded instanceof Error)) return { databaseKey: loaded };

  const cause = unlockCauseOf(loaded);
  if (!cause) throw loaded;

  const restoreScreen = openRestoreScreen(
    { registry: ipcMain, preload: restorePreload, screens },
    restoreScreenPlaces,
    {
      start: {
        step: "unlock",
        cause,
        suggestedFolder: suggestedCloudFolder(process.env, homedir()) ?? null,
      },
      profileId: readLocalProfile(recoveryKeyFiles) ?? null,
    },
  );
  const ending = await restoreScreen.ended;
  if (ending.type === "quit") return undefined;
  return { databaseKey: ending.databaseKey, restoreScreen };
};

app
  .whenReady()
  .then(async () => {
    const screens = shellScreenSession(screensFolder);
    const opened = await openDatabase(screens);
    if (!opened) {
      app.quit();
      return;
    }
    const { databaseKey, restoreScreen } = opened;
    prepareOwnerOnlyDatabase(databaseKeyLocation.databasePath);
    const backupPlaces = prepareBackupPlaces({
      dataFolder,
      wrappedKeyFile: recoveryKeyFiles.wrappedKeyFile,
      appVersion: app.getVersion(),
      computerName: hostname(),
      secondFolder: readSecondBackupFolder(backupSettingsFile),
    });
    const runningApi = await startApi(
      launch,
      deriveShellSecrets(databaseKey),
      backupPlaces,
    );
    if (runningApi instanceof Error) throw runningApi;
    api = runningApi;
    const quitWhenTheApiExits = (): void => app.quit();
    runningApi.process.once("exit", quitWhenTheApiExits);
    const localAccess = localAccessClient(runningApi.process);
    const launchAnswer = await localAccess.requestSession();
    if (launchAnswer instanceof Error) throw launchAnswer;
    const launchState = launchStateFrom(launchAnswer);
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
        { cookies: windowSession.cookies },
        { appOrigin: runningApi.origin, refreshToken },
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
    const relaunch = (): void => {
      app.relaunch();
      app.exit(0);
    };
    const restoreFromBackup = async (): Promise<BackupRestoreOutcome> => {
      let apiStopped = false;
      const restoreScreen = openRestoreScreen(
        {
          registry: ipcMain,
          preload: restorePreload,
          screens,
          parent: appWindow,
          beforePlacing: async () => {
            if (apiStopped) return;
            runningApi.process.off("exit", quitWhenTheApiExits);
            await stopApi(runningApi.process);
            apiStopped = true;
          },
        },
        restoreScreenPlaces,
        {
          start: {
            step: "restore",
            suggestedFolder:
              suggestedCloudFolder(process.env, homedir()) ?? null,
          },
          profileId: null,
        },
      );
      const ending = await restoreScreen.ended;
      restoreScreen.close();
      if (!apiStopped) return { restored: false, reason: "cancelled" };
      relaunch();
      return ending.type === "quit"
        ? { restored: false, reason: "cancelled" }
        : { restored: true };
    };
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
      announce: (status) =>
        sendToAppWindow(
          appWindow?.webContents,
          runningApi.origin,
          HOST_EVENTS.onUpdateStatus,
          status,
        ),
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
        restoreFromBackup,
        findSuggestedBackups,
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
    restoreScreen?.close();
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
