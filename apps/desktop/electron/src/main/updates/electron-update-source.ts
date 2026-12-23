import electronUpdater from "electron-updater";
import { announcedSha512 } from "./update-integrity.js";
import type { UpdateSource } from "./update-source.js";

export const electronUpdateSource = (): UpdateSource => {
  const { autoUpdater } = electronUpdater;
  autoUpdater.autoDownload = true;
  autoUpdater.autoInstallOnAppQuit = false;
  autoUpdater.allowPrerelease = false;
  autoUpdater.allowDowngrade = false;
  autoUpdater.logger = console;

  return {
    check: async () => {
      await autoUpdater.checkForUpdates();
    },
    onAvailable: (listener) =>
      autoUpdater.on("update-available", (info) => listener(info.version)),
    onUpToDate: (listener) =>
      autoUpdater.on("update-not-available", () => listener()),
    onDownloaded: (listener) =>
      autoUpdater.on("update-downloaded", (event) =>
        listener({
          version: event.version,
          file: event.downloadedFile,
          sha512: announcedSha512(event.files, event.downloadedFile),
        }),
      ),
    onFailed: (listener) => autoUpdater.on("error", () => listener()),
    installAndRestart: () => autoUpdater.quitAndInstall(true, true),
    keepInstallOnQuit: (keep) => {
      autoUpdater.autoInstallOnAppQuit = keep;
    },
  };
};
