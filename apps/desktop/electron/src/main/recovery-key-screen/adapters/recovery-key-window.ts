import { readFile } from "node:fs/promises";
import { BrowserWindow, protocol, session, type Session } from "electron";
import { RECOVERY_KEY_SCREEN_URL } from "../../../screens/recovery-key/contract.js";
import { SHELL_SCREEN_SCHEME } from "../../../screens/shell-screens.js";
import type { RecoveryKeyWindow } from "../common/recovery-key-window.port.js";
import {
  SHELL_SCREEN_POLICY,
  shellScreenFile,
} from "../../shell-screens/index.js";
import { lockedDownPreferences } from "../../window/index.js";

const SHELL_SCREEN_PARTITION = "shell-screens";

export const registerShellScreenScheme = (): void => {
  protocol.registerSchemesAsPrivileged([
    {
      scheme: SHELL_SCREEN_SCHEME,
      privileges: { standard: true, secure: true },
    },
  ]);
};

export const shellScreenSession = (screensFolder: string): Session => {
  const screens = session.fromPartition(SHELL_SCREEN_PARTITION);
  screens.protocol.handle(SHELL_SCREEN_SCHEME, async (request) => {
    const file = shellScreenFile(request.url, screensFolder);
    if (!file) return new Response(null, { status: 404 });
    return new Response(await readFile(file.path), {
      headers: {
        "content-type": file.contentType,
        "content-security-policy": SHELL_SCREEN_POLICY,
      },
    });
  });
  screens.setPermissionRequestHandler((_, __, grant) => grant(false));
  screens.setPermissionCheckHandler(() => false);
  return screens;
};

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
