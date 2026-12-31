import type { BrowserWindow, Session } from "electron";
import { RECOVERY_KEY_SCREEN_URL } from "../../../screens/recovery-key/contract.js";
import type { RecoveryKeyWindow } from "../common/recovery-key-window.port.js";
import { openScreenWindow } from "../../window/index.js";

export const openRecoveryKeyWindow = (
  parent: BrowserWindow | undefined,
  preload: string,
  screens: Session,
): RecoveryKeyWindow => {
  const window = openScreenWindow(
    {
      url: RECOVERY_KEY_SCREEN_URL,
      title: "Cauce · Recovery key",
      width: 620,
      height: 780,
      minWidth: 420,
      minHeight: 560,
      parent,
    },
    preload,
    screens,
  );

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
