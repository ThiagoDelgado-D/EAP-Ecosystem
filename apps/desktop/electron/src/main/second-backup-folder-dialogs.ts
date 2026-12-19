import { dialog, type BrowserWindow } from "electron";
import type { SecondBackupFolderHost } from "./second-backup-folder.js";

export class AppWindowClosedError extends Error {
  constructor() {
    super("The app's window is closed, so there is nowhere to ask from.");
    this.name = "AppWindowClosedError";
  }
}

const KEEP_FOLDER = 0;
const CANCEL = 1;

export const secondBackupFolderDialogs = (
  appWindow: () => BrowserWindow | undefined,
): Omit<SecondBackupFolderHost, "handToApi"> => {
  const owner = (): BrowserWindow => {
    const window = appWindow();
    if (!window) throw new AppWindowClosedError();
    return window;
  };
  return {
    pickFolder: async (suggested) => {
      const { canceled, filePaths } = await dialog.showOpenDialog(owner(), {
        title: "Choose a second folder for your backups",
        defaultPath: suggested,
        properties: ["openDirectory"],
      });
      return canceled ? undefined : filePaths[0];
    },
    confirmFolder: async (folder, replacing) => {
      const { response } = await dialog.showMessageBox(owner(), {
        type: "question",
        buttons: ["Back up here", "Cancel"],
        defaultId: KEEP_FOLDER,
        cancelId: CANCEL,
        message: replacing
          ? "Back up to this folder instead?"
          : "Back up to this folder too?",
        detail: replacing ? `${folder}\n\nInstead of: ${replacing}` : folder,
      });
      return response === KEEP_FOLDER;
    },
  };
};
