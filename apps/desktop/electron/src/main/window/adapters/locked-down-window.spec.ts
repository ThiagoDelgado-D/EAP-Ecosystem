import { EventEmitter } from "node:events";
import type { Session } from "electron";
import { beforeEach, describe, expect, it, vi } from "vitest";

type WindowOpenHandler = (details: { url: string }) => { action: string };
type PermissionRequestHandler = (
  webContents: unknown,
  permission: string,
  grant: (granted: boolean) => void,
  details: { requestingUrl: string; mediaTypes?: string[] },
) => void;

type HeadersReceivedListener = (
  details: { responseHeaders?: Record<string, string[]> },
  callback: (response: { responseHeaders: Record<string, string[]> }) => void,
) => void;

type BeforeRequestListener = (
  details: { url: string },
  callback: (response: { cancel: boolean }) => void,
) => void;

class FakeWebContents extends EventEmitter {
  windowOpenHandler?: WindowOpenHandler;
  permissionRequestHandler?: PermissionRequestHandler;
  headersReceived?: { filter: { urls: string[] }; listener: HeadersReceivedListener };
  beforeRequest?: BeforeRequestListener;
  readonly session = {
    setPermissionRequestHandler: (handler: PermissionRequestHandler) => {
      this.permissionRequestHandler = handler;
    },
    setPermissionCheckHandler: vi.fn(),
    webRequest: {
      onBeforeRequest: (_: { urls: string[] }, listener: BeforeRequestListener) => {
        this.beforeRequest = listener;
      },
      onHeadersReceived: (filter: { urls: string[] }, listener: HeadersReceivedListener) => {
        this.headersReceived = { filter, listener };
      },
    },
  };

  setWindowOpenHandler(handler: WindowOpenHandler): void {
    this.windowOpenHandler = handler;
  }
}

const electron = vi.hoisted(() => ({
  windows: [] as { options: { webPreferences: Record<string, unknown> }; loadedUrl?: string }[],
  openExternal: vi.fn(),
}));

vi.mock("electron", () => {
  class BrowserWindow {
    readonly webContents = new FakeWebContents();
    loadedUrl?: string;

    constructor(readonly options: { webPreferences: Record<string, unknown> }) {
      electron.windows.push(this);
    }

    loadURL(url: string): Promise<void> {
      this.loadedUrl = url;
      return Promise.resolve();
    }
  }
  return { BrowserWindow, shell: { openExternal: electron.openExternal } };
});

const { openLockedDownWindow } = await import("./locked-down-window.js");
const { CONTENT_SECURITY_FLOOR } = await import(
  "../common/content-security-floor.js"
);

const appOrigin = `http://127.0.0.1:${49_152 + Math.floor(Math.random() * 16_000)}`;
const savedArticle = "https://example.org/articles/spaced-repetition";
const bridgePreload = "/opt/Cauce/resources/app/dist/preload/preload.cjs";
const windowSession = { partition: "cauce-window" };

const navigation = (url: string) => ({ url, preventDefault: vi.fn() });

describe("openLockedDownWindow", () => {
  let webContents: FakeWebContents;

  beforeEach(() => {
    electron.windows.length = 0;
    electron.openExternal.mockReset();
    const window = openLockedDownWindow(
      appOrigin,
      bridgePreload,
      windowSession as unknown as Session,
    ) as unknown as { webContents: FakeWebContents };
    webContents = window.webContents;
  });

  it("should run the page sandboxed and isolated, without Node", () => {
    expect(electron.windows[0].options.webPreferences).toMatchObject({
      sandbox: true,
      contextIsolation: true,
      nodeIntegration: false,
      webviewTag: false,
    });
  });

  it("should load only the host bridge's preload, keeping the sandbox", () => {
    expect(electron.windows[0].options.webPreferences).toMatchObject({
      preload: bridgePreload,
      sandbox: true,
      contextIsolation: true,
    });
  });

  it("should keep the window in the session it was given", () => {
    expect(electron.windows[0].options.webPreferences.session).toBe(windowSession);
  });

  it("should let the app reach its own API", () => {
    const respond = vi.fn();

    webContents.beforeRequest?.({ url: `${appOrigin}/api/v1/auth/refresh` }, respond);

    expect(respond).toHaveBeenCalledWith({ cancel: false });
  });

  it("should block a request to another program on a loopback port", () => {
    const respond = vi.fn();
    const otherProgram = `http://127.0.0.1:${Number(new URL(appOrigin).port) + 1}/`;

    webContents.beforeRequest?.({ url: otherProgram }, respond);

    expect(respond).toHaveBeenCalledWith({ cancel: true });
  });

  it("should add the content security floor to every response from the app's origin", () => {
    const apiPolicy = "default-src 'self'";
    const respond = vi.fn();

    webContents.headersReceived?.listener(
      { responseHeaders: { "Content-Security-Policy": [apiPolicy] } },
      respond,
    );

    expect(webContents.headersReceived?.filter.urls).toEqual([`${appOrigin}/*`]);
    expect(respond).toHaveBeenCalledWith({
      responseHeaders: { "Content-Security-Policy": [apiPolicy, CONTENT_SECURITY_FLOOR] },
    });
  });

  it("should load the app's own origin", () => {
    expect(electron.windows[0].loadedUrl).toBe(appOrigin);
  });

  it("should let the window move between the app's own pages", () => {
    const toAppPage = navigation(`${appOrigin}/learning-paths`);

    webContents.emit("will-navigate", toAppPage);

    expect(toAppPage.preventDefault).not.toHaveBeenCalled();
  });

  it.each(["will-navigate", "will-redirect"])(
    "should open a website in the system browser instead of the window on %s",
    (event) => {
      const toWebsite = navigation(savedArticle);

      webContents.emit(event, toWebsite);

      expect(toWebsite.preventDefault).toHaveBeenCalled();
      expect(electron.openExternal).toHaveBeenCalledWith(savedArticle);
    },
  );

  it("should block a local file without handing it to the system", () => {
    const toLocalFile = navigation("file:///etc/passwd");

    webContents.emit("will-navigate", toLocalFile);

    expect(toLocalFile.preventDefault).toHaveBeenCalled();
    expect(electron.openExternal).not.toHaveBeenCalled();
  });

  it("should never open a second window, and send its link to the system browser", () => {
    const decision = webContents.windowOpenHandler?.({ url: savedArticle });

    expect(decision).toEqual({ action: "deny" });
    expect(electron.openExternal).toHaveBeenCalledWith(savedArticle);
  });

  it("should refuse to embed a webview", () => {
    const attach = { preventDefault: vi.fn() };

    webContents.emit("will-attach-webview", attach);

    expect(attach.preventDefault).toHaveBeenCalled();
  });

  it("should answer permission requests from the app's policy", () => {
    const grant = vi.fn();

    webContents.permissionRequestHandler?.({}, "geolocation", grant, { requestingUrl: appOrigin });

    expect(grant).toHaveBeenCalledWith(false);
  });
});
