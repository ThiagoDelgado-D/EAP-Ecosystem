import { createHash } from "node:crypto";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { announcedSha512, fileMatchesSha512 } from "./update-integrity.js";

const sha512Of = (content: string): string =>
  createHash("sha512").update(content).digest("base64");

describe("announcedSha512", () => {
  const windowsInstaller = {
    url: "Cauce-Setup-1.0.1.exe",
    sha512: sha512Of("windows installer"),
  };
  const portableBuild = {
    url: "Cauce-Portable-1.0.1.exe",
    sha512: sha512Of("portable build"),
  };

  it("takes the hash of the file that was downloaded", () => {
    expect(
      announcedSha512(
        [portableBuild, windowsInstaller],
        "/cache/Cauce-Setup-1.0.1.exe",
      ),
    ).toBe(windowsInstaller.sha512);
  });

  it("matches a file the release names by its full address", () => {
    const appImage = {
      url: "https://github.com/ThiagoDelgado-D/EAP-Ecosystem/releases/download/v1.0.1/Cauce-1.0.1.AppImage",
      sha512: sha512Of("appimage"),
    };

    expect(
      announcedSha512([appImage, portableBuild], "/cache/Cauce-1.0.1.AppImage"),
    ).toBe(appImage.sha512);
  });

  it("takes the only file a release announces, whatever the download was named", () => {
    expect(announcedSha512([windowsInstaller], "/cache/installer.exe")).toBe(
      windowsInstaller.sha512,
    );
  });

  it("has no hash when it can't tell which of several files was downloaded", () => {
    expect(
      announcedSha512(
        [portableBuild, windowsInstaller],
        "/cache/installer.exe",
      ),
    ).toBe("");
  });
});

describe("fileMatchesSha512", () => {
  let downloads: string;
  let installer: string;
  let installerSha512: string;

  beforeEach(() => {
    downloads = mkdtempSync(join(tmpdir(), "cauce-downloads-"));
    installer = join(downloads, "Cauce-Setup-1.0.2.exe");
    writeFileSync(installer, "installer of Cauce 1.0.2");
    installerSha512 = sha512Of("installer of Cauce 1.0.2");
  });

  afterEach(() => {
    rmSync(downloads, { recursive: true, force: true });
  });

  it("accepts a download whose hash is the one the release announced", () => {
    expect(fileMatchesSha512(installer, installerSha512)).toBe(true);
  });

  it("rejects a download that changed after the release announced it", () => {
    writeFileSync(installer, "an installer someone replaced");

    expect(fileMatchesSha512(installer, installerSha512)).toBe(false);
  });

  it("rejects a download that is no longer there", () => {
    rmSync(installer);

    expect(fileMatchesSha512(installer, installerSha512)).toBe(false);
  });

  it("rejects a download when the release announced no hash for it", () => {
    expect(fileMatchesSha512(installer, "")).toBe(false);
  });
});
