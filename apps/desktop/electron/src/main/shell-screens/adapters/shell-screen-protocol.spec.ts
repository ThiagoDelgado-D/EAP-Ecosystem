import { join } from "node:path";
import { describe, expect, it } from "vitest";
import {
  isFromShellScreen,
  SHELL_SCREEN_POLICY,
  shellScreenFile,
} from "./shell-screen-protocol.js";

const screensFolder = join("opt", "cauce", "screens");

describe("shellScreenFile", () => {
  it.each([
    ["index.html", "text/html; charset=utf-8"],
    ["recovery-key.js", "text/javascript; charset=utf-8"],
    ["recovery-key.css", "text/css; charset=utf-8"],
  ])("should serve the recovery key screen's %s", (fileName, contentType) => {
    expect(
      shellScreenFile(`cauce-shell://recovery-key/${fileName}`, screensFolder),
    ).toEqual({
      path: join(screensFolder, "recovery-key", fileName),
      contentType,
    });
  });

  it.each([
    ["index.html", "text/html; charset=utf-8"],
    ["restore.js", "text/javascript; charset=utf-8"],
    ["restore.css", "text/css; charset=utf-8"],
  ])("should serve the restore screen's %s", (fileName, contentType) => {
    expect(
      shellScreenFile(`cauce-shell://restore/${fileName}`, screensFolder),
    ).toEqual({
      path: join(screensFolder, "restore", fileName),
      contentType,
    });
  });

  it("should serve nothing for a file only the recovery key screen ships", () => {
    expect(
      shellScreenFile("cauce-shell://restore/recovery-key.js", screensFolder),
    ).toBeUndefined();
  });

  it.each([
    [
      "a file the screen doesn't ship",
      "cauce-shell://recovery-key/recovery-key.js.map",
    ],
    [
      "a path out of the screen's folder",
      "cauce-shell://recovery-key/../../main/main.js",
    ],
    [
      "an encoded path out of the folder",
      "cauce-shell://recovery-key/%2e%2e/%2e%2e/main/main.js",
    ],
    ["another screen", "cauce-shell://settings/index.html"],
    ["a name every object answers to", "cauce-shell://constructor/index.html"],
    ["another scheme", "file:///opt/cauce/screens/recovery-key/index.html"],
    ["something that isn't a URL", "recovery-key/index.html"],
  ])("should serve nothing for %s", (_, url) => {
    expect(shellScreenFile(url, screensFolder)).toBeUndefined();
  });
});

describe("isFromShellScreen", () => {
  it("should accept the recovery key screen's own page", () => {
    expect(
      isFromShellScreen(
        { parent: null, url: "cauce-shell://recovery-key/index.html" },
        "recovery-key",
      ),
    ).toBe(true);
  });

  it.each([
    ["no frame", null],
    [
      "an embedded frame",
      { parent: {}, url: "cauce-shell://recovery-key/index.html" },
    ],
    [
      "the app's window",
      { parent: null, url: "http://127.0.0.1:51234/onboarding" },
    ],
    [
      "another shell screen",
      { parent: null, url: "cauce-shell://restore/index.html" },
    ],
  ])("should refuse %s", (_, senderFrame) => {
    expect(isFromShellScreen(senderFrame, "recovery-key")).toBe(false);
  });
});

describe("SHELL_SCREEN_POLICY", () => {
  it("should allow nothing but the screen's own files", () => {
    expect(SHELL_SCREEN_POLICY).toContain("default-src 'none'");
    expect(SHELL_SCREEN_POLICY).not.toMatch(/https?:|\*|unsafe/);
  });
});
