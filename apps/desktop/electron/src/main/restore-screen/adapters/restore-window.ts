import { BrowserWindow, type Session } from "electron";
import { RESTORE_SCREEN_URL } from "../../../screens/restore/contract/address.js";
import { linuxWindowIcon, lockedDownPreferences } from "../../window/index.js";

export const openRestoreWindow = (
  preload: string,
  screens: Session,
  parent?: BrowserWindow,
): BrowserWindow => {
  const window = new BrowserWindow({
    parent,
    modal: parent !== undefined,
    width: 720,
    height: 820,
    minWidth: 460,
    minHeight: 600,
    title: "Cauce · Open your data",
    autoHideMenuBar: true,
    icon: linuxWindowIcon,
    show: false,
    webPreferences: { ...lockedDownPreferences, preload, session: screens },
  });
  const { webContents } = window;
  webContents.on("will-navigate", (event) => event.preventDefault());
  webContents.on("will-redirect", (event) => event.preventDefault());
  webContents.on("will-attach-webview", (event) => event.preventDefault());
  webContents.setWindowOpenHandler(() => ({ action: "deny" }));
  window.once("ready-to-show", () => window.show());
  void window.loadURL(RESTORE_SCREEN_URL);
  return window;
};
