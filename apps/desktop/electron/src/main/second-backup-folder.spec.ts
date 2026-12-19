import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { readSecondBackupFolder } from "./second-backup-folder.js";

describe("second backup folder", () => {
  let dataFolder: string;
  let settingsFile: string;

  beforeEach(() => {
    dataFolder = mkdtempSync(join(tmpdir(), "cauce-data-"));
    settingsFile = join(dataFolder, "backup-settings.json");
  });

  afterEach(() => {
    rmSync(dataFolder, { recursive: true, force: true });
  });

  describe("readSecondBackupFolder", () => {
    it("has no second folder before the learner chose one", () => {
      expect(readSecondBackupFolder(settingsFile)).toBeNull();
    });

    it("has no second folder when the setting can't be read", () => {
      writeFileSync(settingsFile, "{ not json");

      expect(readSecondBackupFolder(settingsFile)).toBeNull();
    });
  });
});
