import { EventEmitter } from "node:events";
import { beforeEach, describe, expect, it, vi } from "vitest";

type WindowOpenHandler = (details: { url: string }) => { action: string };
type PermissionRequestHandler = (
  webContents: unknown,
  permission: string,
  grant: (granted: boolean) => void,
  details: { requestingUrl: string; mediaTypes?: string[] },
) => void;

class FakeWebContents extends EventEmitter {
  windowOpenHandler?: WindowOpenHandler;
  permissionRequestHandler?: PermissionRequestHandler;
  readonly session = {
    setPermissionRequestHandler: (handler: PermissionRequestHandler) => {
      this.permissionRequestHandler = handler;
    },
    setPermissionCheckHandler: vi.fn(),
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

const { openLockedDownWindow } = await import("./window.js");

const appOrigin = `http://127.0.0.1:${49_152 + Math.floor(Math.random() * 16_000)}`;
const savedArticle = "https://example.org/articles/spaced-repetition";

const navigation = (url: string) => ({ url, preventDefault: vi.fn() });

describe("openLockedDownWindow", () => {
  let webContents: FakeWebContents;

  beforeEach(() => {
    electron.windows.length = 0;
    electron.openExternal.mockReset();
    const window = openLockedDownWindow(appOrigin) as unknown as { webContents: FakeWebContents };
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
