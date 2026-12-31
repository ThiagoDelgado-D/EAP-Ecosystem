import {
  BrowserWindow,
  shell,
  type Session,
  type WebPreferences,
} from "electron";
import {
  externalLink,
  isAppUrl,
  isForeignLoopback,
  isPermissionGranted,
} from "./window-policy.js";
import { withContentSecurityFloor } from "../common/content-security-floor.js";
import { linuxWindowIcon } from "./window-icon.js";

export const lockedDownPreferences: WebPreferences = {
  sandbox: true,
  contextIsolation: true,
  nodeIntegration: false,
  nodeIntegrationInSubFrames: false,
  nodeIntegrationInWorker: false,
  webviewTag: false,
  webSecurity: true,
};

const openInSystem = (url: string, appOrigin: string): void => {
  const link = externalLink(url, appOrigin);
  if (link) void shell.openExternal(link);
};

export const openLockedDownWindow = (
  appOrigin: string,
  preload: string,
  windowSession: Session,
): BrowserWindow => {
  const window = new BrowserWindow({
    width: 1280,
    height: 800,
    icon: linuxWindowIcon,
    webPreferences: {
      ...lockedDownPreferences,
      preload,
      session: windowSession,
    },
  });
  const { webContents } = window;

  const keepInsideApp = (event: Electron.Event<{ url: string }>): void => {
    if (isAppUrl(event.url, appOrigin)) return;
    event.preventDefault();
    openInSystem(event.url, appOrigin);
  };
  webContents.on("will-navigate", keepInsideApp);
  webContents.on("will-redirect", keepInsideApp);
  webContents.on("will-attach-webview", (event) => event.preventDefault());
  webContents.setWindowOpenHandler(({ url }) => {
    openInSystem(url, appOrigin);
    return { action: "deny" };
  });

  webContents.session.setPermissionRequestHandler(
    (_, permission, grant, details) => {
      const mediaTypes =
        "mediaTypes" in details ? details.mediaTypes : undefined;
      grant(
        isPermissionGranted(
          { permission, requestingUrl: details.requestingUrl, mediaTypes },
          appOrigin,
        ),
      );
    },
  );
  webContents.session.setPermissionCheckHandler(
    (_, permission, requestingOrigin, details) =>
      isPermissionGranted(
        {
          permission,
          requestingUrl: requestingOrigin,
          mediaTypes: details.mediaType ? [details.mediaType] : undefined,
        },
        appOrigin,
      ),
  );

  webContents.session.webRequest.onBeforeRequest(
    { urls: ["*://*/*"] },
    ({ url }, callback) => {
      callback({ cancel: isForeignLoopback(url, appOrigin) });
    },
  );
  webContents.session.webRequest.onHeadersReceived(
    { urls: [`${appOrigin}/*`] },
    ({ responseHeaders = {} }, callback) => {
      callback({ responseHeaders: withContentSecurityFloor(responseHeaders) });
    },
  );

  void window.loadURL(appOrigin);
  return window;
};
