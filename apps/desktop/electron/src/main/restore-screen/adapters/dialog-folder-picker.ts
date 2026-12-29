import { dialog, type BrowserWindow } from "electron";
import type { FolderPicker } from "../common/folder-picker.port.js";

export const dialogFolderPicker = (
  restoreWindow: () => BrowserWindow | undefined,
): FolderPicker => ({
  pick: async () => {
    const window = restoreWindow();
    const options = {
      title: "Choose the folder that holds your Cauce backups",
      properties: ["openDirectory" as const],
    };
    const { canceled, filePaths } = window
      ? await dialog.showOpenDialog(window, options)
      : await dialog.showOpenDialog(options);
    if (canceled) return null;
    return filePaths[0] ?? null;
  },
});
