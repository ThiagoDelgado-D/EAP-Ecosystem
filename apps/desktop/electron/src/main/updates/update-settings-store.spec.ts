import {
  mkdtempSync,
  readFileSync,
  rmSync,
  statSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { updateSettingsStore } from "./update-settings-store.js";

describe("updateSettingsStore", () => {
  let dataFolder: string;
  let settingsFile: string;

  beforeEach(() => {
    dataFolder = mkdtempSync(join(tmpdir(), "cauce-update-settings-"));
    settingsFile = join(dataFolder, "update-settings.json");
  });

  afterEach(() => {
    rmSync(dataFolder, { recursive: true, force: true });
  });

  it("checks for updates until the learner turns it off", () => {
    expect(updateSettingsStore(settingsFile).checksEnabled()).toBe(true);
  });

  it("keeps checking when the setting can't be read", () => {
    writeFileSync(settingsFile, "{ not json");

    expect(updateSettingsStore(settingsFile).checksEnabled()).toBe(true);
  });

  it("remembers that the learner turned checks off on this computer", () => {
    updateSettingsStore(settingsFile).keepChecks(false);

    expect(updateSettingsStore(settingsFile).checksEnabled()).toBe(false);
    expect(JSON.parse(readFileSync(settingsFile, "utf8")) as unknown).toEqual({
      checkForUpdates: false,
    });
  });

  it.skipIf(process.platform === "win32")(
    "keeps the setting readable only by its owner",
    () => {
      updateSettingsStore(settingsFile).keepChecks(true);

      expect(statSync(settingsFile).mode & 0o777).toBe(0o600);
    },
  );
});
