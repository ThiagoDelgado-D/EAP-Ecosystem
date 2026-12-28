import { randomBytes, randomUUID } from "node:crypto";
import {
  existsSync,
  mkdirSync,
  mkdtempSync,
  readdirSync,
  readFileSync,
  rmSync,
  statSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { BACKUP_FILES } from "backup-envelope";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import {
  appDataFiles,
  SET_ASIDE_PREFIX,
  type AppDataLocation,
} from "./app-data-files.js";

describe("appDataFiles", () => {
  let root: string;
  let backup: string;
  let location: AppDataLocation;
  let backupDatabase: Buffer;
  let backupWrappedKey: string;
  let profileOfTheBackup: string;

  beforeEach(() => {
    root = mkdtempSync(join(tmpdir(), "cauce-restore-"));
    const dataFolder = join(root, "Cauce");
    mkdirSync(dataFolder);
    location = {
      dataFolder,
      databasePath: join(dataFolder, "cauce.db"),
      keyFile: join(dataFolder, "database-key.json"),
      wrappedKeyFile: join(dataFolder, "wrapped-database-key.json"),
    };
    backup = join(root, "cauce-backup-chosen");
    mkdirSync(backup);
    backupDatabase = randomBytes(4096);
    profileOfTheBackup = randomUUID();
    backupWrappedKey = JSON.stringify({ salt: randomBytes(8).toString("hex") });
    writeFileSync(join(backup, BACKUP_FILES.database), backupDatabase);
    writeFileSync(join(backup, BACKUP_FILES.wrappedKey), backupWrappedKey);
  });

  afterEach(() => {
    rmSync(root, { recursive: true, force: true });
  });

  const writeCurrentData = (): Record<string, string> => {
    const current: Record<string, string> = {
      "cauce.db": randomBytes(8).toString("hex"),
      "cauce.db-wal": randomBytes(8).toString("hex"),
      "cauce.db-shm": randomBytes(8).toString("hex"),
      "database-key.json": randomBytes(8).toString("hex"),
      "wrapped-database-key.json": randomBytes(8).toString("hex"),
      "local-profile.json": randomBytes(8).toString("hex"),
    };
    for (const [name, contents] of Object.entries(current)) {
      writeFileSync(join(location.dataFolder, name), contents);
    }
    return current;
  };

  const setAsideFolders = (): string[] =>
    readdirSync(location.dataFolder).filter((name) =>
      name.startsWith(SET_ASIDE_PREFIX),
    );

  it("should put the backup in place and keep every file of the current data aside together", () => {
    const current = writeCurrentData();
    const dataFolder = appDataFiles(location);

    expect(dataFolder.stageBackup(backup)).toBe(true);
    expect(dataFolder.setAsideCurrentData(new Date())).toBe(true);
    expect(dataFolder.placeStagedBackup(profileOfTheBackup)).toBe(true);

    expect(readFileSync(location.databasePath)).toEqual(backupDatabase);
    expect(readFileSync(location.wrappedKeyFile, "utf8")).toBe(
      backupWrappedKey,
    );
    expect(existsSync(location.keyFile)).toBe(false);
    expect(
      JSON.parse(
        readFileSync(join(location.dataFolder, "local-profile.json"), "utf8"),
      ),
    ).toEqual({ profileId: profileOfTheBackup });
    const [aside] = setAsideFolders();
    for (const [name, contents] of Object.entries(current)) {
      expect(readFileSync(join(location.dataFolder, aside, name), "utf8")).toBe(
        contents,
      );
    }
    expect(
      readdirSync(location.dataFolder).filter((name) =>
        name.endsWith(".restoring"),
      ),
    ).toEqual([]);
  });

  it("should set nothing aside in a data folder that holds no database yet", () => {
    const dataFolder = appDataFiles(location);

    dataFolder.stageBackup(backup);
    expect(dataFolder.setAsideCurrentData(new Date())).toBe(true);
    dataFolder.placeStagedBackup(profileOfTheBackup);

    expect(setAsideFolders()).toEqual([]);
    expect(readFileSync(location.databasePath)).toEqual(backupDatabase);
  });

  it.skipIf(process.platform === "win32")(
    "should leave the placed database readable only by its owner",
    () => {
      const dataFolder = appDataFiles(location);

      dataFolder.stageBackup(backup);
      dataFolder.setAsideCurrentData(new Date());
      dataFolder.placeStagedBackup(profileOfTheBackup);

      expect(statSync(location.databasePath).mode & 0o777).toBe(0o600);
      expect(statSync(location.wrappedKeyFile).mode & 0o777).toBe(0o600);
    },
  );

  it("should bring the current data back where it was", () => {
    const current = writeCurrentData();
    const dataFolder = appDataFiles(location);

    dataFolder.setAsideCurrentData(new Date());
    expect(dataFolder.bringBackCurrentData()).toBe(true);

    for (const [name, contents] of Object.entries(current)) {
      expect(readFileSync(join(location.dataFolder, name), "utf8")).toBe(
        contents,
      );
    }
    expect(setAsideFolders()).toEqual([]);
  });

  it("should stage nothing from a backup without its database, and leave no staged file once discarded", () => {
    rmSync(join(backup, BACKUP_FILES.database));
    const dataFolder = appDataFiles(location);

    expect(dataFolder.stageBackup(backup)).toBe(false);
    dataFolder.discardStagedBackup();

    expect(readdirSync(location.dataFolder)).toEqual([]);
  });
});
