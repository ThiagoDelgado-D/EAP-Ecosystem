import { describe, expect, it } from "vitest";
import { isFromAppWindow } from "./app-window-sender.js";

const appOrigin = `http://127.0.0.1:${49_152 + Math.floor(Math.random() * 16_000)}`;

describe("isFromAppWindow", () => {
  it("should accept the main frame on the app's origin, on any route", () => {
    const appFrame = { parent: null, url: `${appOrigin}/learning-paths/7` };

    const accepted = isFromAppWindow(appFrame, appOrigin);

    expect(accepted).toBe(true);
  });

  it("should refuse a frame embedded in the page, even on the app's origin", () => {
    const embeddedFrame = { parent: {}, url: `${appOrigin}/` };

    const accepted = isFromAppWindow(embeddedFrame, appOrigin);

    expect(accepted).toBe(false);
  });

  it("should refuse the main frame on another loopback port", () => {
    const otherPort = new URL(appOrigin);
    otherPort.port = String(Number(otherPort.port) + 1);
    const otherPortFrame = { parent: null, url: `${otherPort.origin}/` };

    const accepted = isFromAppWindow(otherPortFrame, appOrigin);

    expect(accepted).toBe(false);
  });

  it("should refuse a page that isn't served over the app's origin", () => {
    const localFileFrame = { parent: null, url: "file:///tmp/page.html" };

    const accepted = isFromAppWindow(localFileFrame, appOrigin);

    expect(accepted).toBe(false);
  });

  it("should refuse a message with no frame left to check", () => {
    const accepted = isFromAppWindow(null, appOrigin);

    expect(accepted).toBe(false);
  });
});
