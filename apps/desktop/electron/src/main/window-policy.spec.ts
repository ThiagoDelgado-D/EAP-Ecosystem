import { describe, expect, it } from "vitest";
import {
  CONTENT_SECURITY_FLOOR,
  externalLink,
  isAppUrl,
  isForeignLoopback,
  isPermissionGranted,
  withContentSecurityFloor,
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

describe("isForeignLoopback", () => {
  it("should let the app reach its own API", () => {
    expect(
      isForeignLoopback(`${appOrigin}/api/v1/auth/refresh`, appOrigin),
    ).toBe(false);
  });

  it.each([
    ["another loopback port", `http://127.0.0.1:${appPort + 1}/`],
    ["the same port under another host name", `http://localhost:${appPort}/`],
    ["another address in the loopback range", `http://127.0.0.2:${appPort}/`],
    ["the loopback address written short", "http://127.1:8080/"],
    ["IPv6 loopback", `http://[::1]:${appPort}/`],
    ["IPv4 loopback mapped into IPv6", "http://[::ffff:127.0.0.1]:5432/"],
    ["every interface", "http://0.0.0.0:6379/"],
    ["a subdomain of localhost", "http://sync.localhost:3000/"],
    ["a WebSocket to another port", `ws://127.0.0.1:${appPort + 1}/socket`],
  ])("should block %s", (_, otherProgram) => {
    expect(isForeignLoopback(otherProgram, appOrigin)).toBe(true);
  });

  it("should leave a website to the content security policy", () => {
    expect(isForeignLoopback(savedArticle, appOrigin)).toBe(false);
  });

  it("should leave something that isn't a URL alone", () => {
    expect(isForeignLoopback("not a url", appOrigin)).toBe(false);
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

describe("withContentSecurityFloor", () => {
  const apiPolicy = "default-src 'self'; img-src 'self' https:";

  it("should keep the API's policy and add the floor beside it", () => {
    const headers = withContentSecurityFloor({
      "Content-Security-Policy": [apiPolicy],
      "Content-Type": ["text/html"],
    });

    expect(headers["Content-Security-Policy"]).toEqual([apiPolicy, CONTENT_SECURITY_FLOOR]);
    expect(headers["Content-Type"]).toEqual(["text/html"]);
  });

  it("should find the API's policy whatever the header's case", () => {
    const headers = withContentSecurityFloor({ "content-security-policy": [apiPolicy] });

    expect(Object.keys(headers)).toEqual(["content-security-policy"]);
    expect(headers["content-security-policy"]).toEqual([apiPolicy, CONTENT_SECURITY_FLOOR]);
  });

  it("should still apply the floor to a response without a policy", () => {
    const headers = withContentSecurityFloor({ "Content-Type": ["application/json"] });

    expect(headers["content-security-policy"]).toEqual([CONTENT_SECURITY_FLOOR]);
  });

  it("should name no origin, so it holds for any version of the web client", () => {
    const sources = CONTENT_SECURITY_FLOOR.split(";").flatMap((directive) =>
      directive.trim().split(/\s+/).slice(1),
    );

    expect(sources.every((source) => source === "'self'" || source === "'none'")).toBe(true);
  });
});
