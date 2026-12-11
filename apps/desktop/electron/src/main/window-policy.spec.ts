import { describe, expect, it } from "vitest";
import {
  externalLink,
  isAppUrl,
  isPermissionGranted,
} from "./window-policy.js";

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

describe("externalLink", () => {
  it("should send a website to the system browser", () => {
    expect(externalLink(savedArticle, appOrigin)).toBe(savedArticle);
  });

  it("should send an email address to the mail client", () => {
    expect(externalLink("mailto:learner@example.org", appOrigin)).toBe(
      "mailto:learner@example.org",
    );
  });

  it("should keep the app's own pages inside the window", () => {
    expect(externalLink(appPage, appOrigin)).toBeUndefined();
  });

  it.each([
    "file:///etc/passwd",
    "FILE:///etc/passwd",
    "javascript:alert(1)",
    "JAVASCRIPT:alert(1)",
    "java\tscript:alert(1)",
    "  javascript:alert(1)",
    "\u0000javascript:alert(1)",
    "smb://share/folder",
    "ms-settings:",
  ])("should never hand %j to the operating system", (dangerousUrl) => {
    expect(externalLink(dangerousUrl, appOrigin)).toBeUndefined();
  });

  it.each([
    `http://127.0.0.1:${appPort}@evil.example/`,
    `http://evil.example/#http://127.0.0.1:${appPort}`,
    `http://127.0.0.1.evil.example:${appPort}/`,
  ])("should treat %j as another site, not as the app", (lookalikeUrl) => {
    expect(isAppUrl(lookalikeUrl, appOrigin)).toBe(false);
    expect(externalLink(lookalikeUrl, appOrigin)).toBeDefined();
  });

  it("should hand the system the parsed link, not the text it was given", () => {
    const linkWithShellSyntax = "https://example.org/$(touch /tmp/owned)";

    expect(externalLink(linkWithShellSyntax, appOrigin)).toBe(
      "https://example.org/$(touch%20/tmp/owned)",
    );
  });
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
        {
          permission: "media",
          requestingUrl: appPage,
          mediaTypes: ["audio", "video"],
        },
        appOrigin,
      ),
    ).toBe(false);
  });

  it("should let the app copy text to the clipboard", () => {
    expect(
      isPermissionGranted(
        { permission: "clipboard-sanitized-write", requestingUrl: appPage },
        appOrigin,
      ),
    ).toBe(true);
  });

  it.each([
    "clipboard-read",
    "geolocation",
    "notifications",
    "display-capture",
    "openExternal",
  ])("should refuse %s", (permission) => {
    expect(
      isPermissionGranted({ permission, requestingUrl: appPage }, appOrigin),
    ).toBe(false);
  });

  it("should refuse a granted permission to a page outside the app", () => {
    expect(
      isPermissionGranted(
        {
          permission: "media",
          requestingUrl: savedArticle,
          mediaTypes: ["audio"],
        },
        appOrigin,
      ),
    ).toBe(false);
  });
});
