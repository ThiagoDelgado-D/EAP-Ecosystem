import { describe, expect, it, vi } from "vitest";
import {
  sendToAppWindow,
  type AppWindowContents,
} from "./app-window-events.js";

const appOrigin = `http://127.0.0.1:${49_152 + Math.floor(Math.random() * 16_000)}`;
const channel = "host:update-status";

const windowShowing = (url: string, destroyed = false) => ({
  mainFrame: { parent: null, url },
  isDestroyed: () => destroyed,
  send: vi.fn<AppWindowContents["send"]>(),
});

describe("sendToAppWindow", () => {
  it("should send to the app's page, on any route", () => {
    const appWindow = windowShowing(`${appOrigin}/pomodoro`);
    const readyStatus = { state: "ready", version: "1.0.4" };

    sendToAppWindow(appWindow, appOrigin, channel, readyStatus);

    expect(appWindow.send).toHaveBeenCalledWith(channel, readyStatus);
  });

  it("should send nothing to a page on another origin", () => {
    const strayWindow = windowShowing("https://example.com/");

    sendToAppWindow(strayWindow, appOrigin, channel, { state: "idle" });

    expect(strayWindow.send).not.toHaveBeenCalled();
  });

  it("should send nothing to a window that was closed", () => {
    const closedWindow = windowShowing(`${appOrigin}/`, true);

    sendToAppWindow(closedWindow, appOrigin, channel, { state: "checking" });

    expect(closedWindow.send).not.toHaveBeenCalled();
  });

  it("should do nothing before the window opens", () => {
    expect(() =>
      sendToAppWindow(undefined, appOrigin, channel, { state: "failed" }),
    ).not.toThrow();
  });
});
