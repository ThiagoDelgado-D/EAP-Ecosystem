import { describe, expect, it } from "vitest";
import { isAppUrl, isExternalLink, isPermissionGranted } from "./window-policy.js";

const appPort = 49_152 + Math.floor(Math.random() * 16_000);
const appOrigin = `http://127.0.0.1:${appPort}`;
const appPage = `${appOrigin}/resources/today`;
const savedArticle = "https://example.org/articles/spaced-repetition";

describe("isAppUrl", () => {
  it("should accept a page of the app's own origin", () => {
    expect(isAppUrl(appPage, appOrigin)).toBe(true);
  });

  it("should reject another program on another loopback port", () => {
    expect(isAppUrl(`http://127.0.0.1:${appPort + 1}/`, appOrigin)).toBe(false);
  });

  it("should reject the same port under another host name", () => {
    expect(isAppUrl(`http://localhost:${appPort}/`, appOrigin)).toBe(false);
  });

  it("should reject a website", () => {
    expect(isAppUrl(savedArticle, appOrigin)).toBe(false);
  });

  it("should reject something that isn't a URL", () => {
    expect(isAppUrl("not a url", appOrigin)).toBe(false);
  });
});

describe("isExternalLink", () => {
  it("should send a website to the system browser", () => {
    expect(isExternalLink(savedArticle, appOrigin)).toBe(true);
  });

  it("should send an email address to the mail client", () => {
    expect(isExternalLink("mailto:learner@example.org", appOrigin)).toBe(true);
  });

  it("should keep the app's own pages inside the window", () => {
    expect(isExternalLink(appPage, appOrigin)).toBe(false);
  });

  it.each(["file:///etc/passwd", "javascript:alert(1)", "smb://share/folder", "ms-settings:"])(
    "should never hand %s to the operating system",
    (dangerousUrl) => {
      expect(isExternalLink(dangerousUrl, appOrigin)).toBe(false);
    },
  );
});

describe("isPermissionGranted", () => {
  it("should let the app record from the microphone for voice capture", () => {
    expect(
      isPermissionGranted(
        { permission: "media", requestingUrl: appPage, mediaTypes: ["audio"] },
        appOrigin,
      ),
    ).toBe(true);
  });

  it("should not let the app turn on the camera", () => {
    expect(
      isPermissionGranted(
        { permission: "media", requestingUrl: appPage, mediaTypes: ["audio", "video"] },
        appOrigin,
      ),
    ).toBe(false);
  });

  it("should let the app copy text to the clipboard", () => {
    expect(
      isPermissionGranted({ permission: "clipboard-sanitized-write", requestingUrl: appPage }, appOrigin),
    ).toBe(true);
  });

  it.each(["clipboard-read", "geolocation", "notifications", "display-capture", "openExternal"])(
    "should refuse %s",
    (permission) => {
      expect(isPermissionGranted({ permission, requestingUrl: appPage }, appOrigin)).toBe(false);
    },
  );

  it("should refuse a granted permission to a page outside the app", () => {
    expect(
      isPermissionGranted(
        { permission: "media", requestingUrl: savedArticle, mediaTypes: ["audio"] },
        appOrigin,
      ),
    ).toBe(false);
  });
});
