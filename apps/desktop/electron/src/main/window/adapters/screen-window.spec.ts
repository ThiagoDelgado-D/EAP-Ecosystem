import { EventEmitter } from "node:events";
import type { BrowserWindow, Session } from "electron";
import { beforeEach, describe, expect, it, vi } from "vitest";

type WindowOpenHandler = () => { action: string };

class FakeWebContents extends EventEmitter {
  windowOpenHandler?: WindowOpenHandler;

  setWindowOpenHandler(handler: WindowOpenHandler): void {
    this.windowOpenHandler = handler;
  }
}

interface FakeWindowOptions {
  title: string;
  show: boolean;
  modal?: boolean;
  parent?: unknown;
  webPreferences: Record<string, unknown>;
}

const electron = vi.hoisted(() => ({
  windows: [] as {
    options: FakeWindowOptions;
    loadedUrl?: string;
    shown: boolean;
    emit: (event: string) => boolean;
    webContents: FakeWebContents;
  }[],
}));

vi.mock("electron", () => {
  class BrowserWindow extends EventEmitter {
    readonly webContents = new FakeWebContents();
    loadedUrl?: string;
    shown = false;

    constructor(readonly options: FakeWindowOptions) {
      super();
      electron.windows.push(this);
    }

    show(): void {
      this.shown = true;
    }

    loadURL(url: string): Promise<void> {
      this.loadedUrl = url;
      return Promise.resolve();
    }
  }
  return { BrowserWindow };
});

const { openScreenWindow } = await import("./screen-window.js");

const restoreScreen = {
  url: "cauce-screens://restore/index.html",
  title: "Cauce · Open your data",
  width: 720,
  height: 820,
  minWidth: 460,
  minHeight: 600,
};
const screenPreload = "/app/dist/preload/restore-preload.cjs";
const screensSession = { partition: "screens" } as unknown as Session;

const openRestoreScreen = () => {
  openScreenWindow(restoreScreen, screenPreload, screensSession);
  return electron.windows[0];
};

describe("openScreenWindow", () => {
  beforeEach(() => {
    electron.windows.length = 0;
  });

  it("loads the screen's address in a sandboxed window on the screens session", () => {
    const window = openRestoreScreen();

    expect(window.loadedUrl).toBe(restoreScreen.url);
    expect(window.options.title).toBe(restoreScreen.title);
    expect(window.options.webPreferences).toMatchObject({
      sandbox: true,
      contextIsolation: true,
      nodeIntegration: false,
      preload: screenPreload,
      session: screensSession,
    });
  });

  it("stays hidden until its page is ready to show", () => {
    const window = openRestoreScreen();
    expect(window.shown).toBe(false);

    window.emit("ready-to-show");

    expect(window.shown).toBe(true);
  });

  it.each(["will-navigate", "will-redirect", "will-attach-webview"])(
    "refuses %s",
    (eventName) => {
      const window = openRestoreScreen();
      const event = { preventDefault: vi.fn() };

      window.webContents.emit(eventName, event);

      expect(event.preventDefault).toHaveBeenCalledOnce();
    },
  );

  it("refuses every new window", () => {
    const window = openRestoreScreen();

    expect(window.webContents.windowOpenHandler?.()).toEqual({
      action: "deny",
    });
  });

  it("opens as a modal child of the window it belongs to", () => {
    const appWindow = { id: "app-window" };

    openScreenWindow(
      {
        ...restoreScreen,
        parent: appWindow as unknown as BrowserWindow,
        modal: true,
      },
      screenPreload,
      screensSession,
    );

    expect(electron.windows[0].options).toMatchObject({
      parent: appWindow,
      modal: true,
    });
  });
});
