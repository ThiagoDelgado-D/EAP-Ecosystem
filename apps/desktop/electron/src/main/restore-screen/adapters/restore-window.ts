import type { BrowserWindow, Session } from "electron";
import { RESTORE_SCREEN_URL } from "../../../screens/restore/contract/address.js";
import { openScreenWindow } from "../../window/index.js";

export const openRestoreWindow = (
  preload: string,
  screens: Session,
  parent?: BrowserWindow,
): BrowserWindow =>
  openScreenWindow(
    {
      url: RESTORE_SCREEN_URL,
      title: "Cauce · Open your data",
      width: 720,
      height: 820,
      minWidth: 460,
      minHeight: 600,
      parent,
      modal: parent !== undefined,
    },
    preload,
    screens,
  );
