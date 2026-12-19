import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import {
  readSecondBackupFolder,
  suggestedCloudFolder,
} from "./second-backup-folder.js";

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

  describe("suggestedCloudFolder", () => {
    it("suggests the OneDrive folder Windows points to", () => {
      const oneDrive = join(dataFolder, "OneDrive - Personal");
      mkdirSync(oneDrive);

      expect(suggestedCloudFolder({ OneDrive: oneDrive }, dataFolder)).toBe(
        oneDrive,
      );
    });

    it("suggests a Google Drive folder in the home folder", () => {
      const googleDrive = join(dataFolder, "Google Drive");
      mkdirSync(googleDrive);

      expect(suggestedCloudFolder({}, dataFolder)).toBe(googleDrive);
    });

    it("suggests nothing when no cloud folder is there", () => {
      const missingOneDrive = join(dataFolder, "OneDrive - Work");

      expect(
        suggestedCloudFolder({ OneDrive: missingOneDrive }, dataFolder),
      ).toBeUndefined();
    });
  });
});
