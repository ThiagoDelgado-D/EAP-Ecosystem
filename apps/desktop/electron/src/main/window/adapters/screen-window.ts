import { BrowserWindow, type Session } from "electron";
import { lockedDownPreferences } from "./locked-down-window.js";
import { linuxWindowIcon } from "./window-icon.js";

export interface ScreenWindow {
  url: string;
  title: string;
  width: number;
  height: number;
  minWidth: number;
  minHeight: number;
  parent?: BrowserWindow;
  modal?: boolean;
}

export const openScreenWindow = (
  screen: ScreenWindow,
  preload: string,
  screens: Session,
): BrowserWindow => {
  const window = new BrowserWindow({
    parent: screen.parent,
    modal: screen.modal,
    width: screen.width,
    height: screen.height,
    minWidth: screen.minWidth,
    minHeight: screen.minHeight,
    title: screen.title,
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
  void window.loadURL(screen.url);
  return window;
};
