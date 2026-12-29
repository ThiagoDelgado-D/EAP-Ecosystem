import {
  existsSync,
  mkdirSync,
  mkdtempSync,
  rmSync,
  statSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import {
  LOCAL_BACKUP_FOLDER,
  prepareBackupPlaces,
  type BackupPlacesSource,
} from "./backup-places.js";

describe("prepareBackupPlaces", () => {
  let dataFolder: string;
  let source: BackupPlacesSource;

  beforeEach(() => {
    dataFolder = mkdtempSync(join(tmpdir(), "cauce-data-"));
    source = {
      dataFolder,
      wrappedKeyFile: join(dataFolder, "wrapped-database-key.json"),
      appVersion: "1.0.0",
      computerName: "Ana-Laptop",
      secondFolder: null,
    };
  });

  afterEach(() => {
    rmSync(dataFolder, { recursive: true, force: true });
  });

  it("backs up into a folder inside the app's data folder, with no second folder yet", () => {
    expect(prepareBackupPlaces(source)).toEqual({
      localFolder: join(dataFolder, LOCAL_BACKUP_FOLDER),
      secondFolder: null,
      wrappedKeyFile: source.wrappedKeyFile,
      appVersion: source.appVersion,
      computerName: source.computerName,
    });
  });

  it("names no computer when the system gives its name as empty", () => {
    const places = prepareBackupPlaces({ ...source, computerName: "" });

    expect(places.computerName).toBeNull();
  });

  it("also backs up into the second folder kept on this computer", () => {
    const keptCloudFolder = join(dataFolder, "OneDrive", "Cauce");

    const places = prepareBackupPlaces({ ...source, secondFolder: keptCloudFolder });

    expect(places.secondFolder).toBe(keptCloudFolder);
    expect(existsSync(keptCloudFolder)).toBe(false);
  });

  it("creates the backup folder on the first launch", () => {
    const { localFolder } = prepareBackupPlaces(source);

    expect(existsSync(localFolder)).toBe(true);
  });

  it("keeps the backups already in the folder on a later launch", () => {
    const earlierBackup = join(
      dataFolder,
      LOCAL_BACKUP_FOLDER,
      "cauce-backup-earlier",
    );
    mkdirSync(earlierBackup, { recursive: true });
    writeFileSync(join(earlierBackup, "envelope.json"), "{}");

    prepareBackupPlaces(source);

    expect(existsSync(join(earlierBackup, "envelope.json"))).toBe(true);
  });

  it.skipIf(process.platform === "win32")(
    "makes the backup folder readable only by its owner",
    () => {
      const { localFolder } = prepareBackupPlaces(source);

      expect(statSync(localFolder).mode & 0o777).toBe(0o700);
    },
  );
});
