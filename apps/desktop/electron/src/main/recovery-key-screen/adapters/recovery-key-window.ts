import { BrowserWindow, type Session } from "electron";
import { RECOVERY_KEY_SCREEN_URL } from "../../../screens/recovery-key/contract.js";
import type { RecoveryKeyWindow } from "../common/recovery-key-window.port.js";
import { linuxWindowIcon, lockedDownPreferences } from "../../window/index.js";

export const openRecoveryKeyWindow = (
  parent: BrowserWindow | undefined,
  preload: string,
  screens: Session,
): RecoveryKeyWindow => {
  const window = new BrowserWindow({
    parent,
    width: 620,
    height: 780,
    minWidth: 420,
    minHeight: 560,
    title: "Cauce · Recovery key",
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
  void window.loadURL(RECOVERY_KEY_SCREEN_URL);

  return {
    focus: () => {
      if (window.isMinimized()) window.restore();
      window.focus();
    },
    close: () => {
      if (!window.isDestroyed()) window.close();
    },
    onClosed: (listener) => {
      window.once("closed", listener);
    },
  };
};
