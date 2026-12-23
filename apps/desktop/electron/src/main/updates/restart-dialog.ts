import { dialog, type BrowserWindow } from "electron";

export const confirmRestartDialog =
  (window: () => BrowserWindow | undefined) =>
  async (version: string): Promise<boolean> => {
    const options = {
      type: "info" as const,
      title: "Update ready",
      message: `Cauce ${version} is ready to install.`,
      detail:
        "Restart now to start using it, or keep working and it installs when you close Cauce.",
      buttons: ["Restart now", "Later"],
      defaultId: 0,
      cancelId: 1,
    };
    const parent = window();
    const { response } = parent
      ? await dialog.showMessageBox(parent, options)
      : await dialog.showMessageBox(options);
    return response === 0;
  };
