import { randomBytes, randomUUID } from "node:crypto";
import { readBackupEnvelope } from "backup-envelope";
import { describe, expect, it } from "vitest";
import { putBackupInPlace } from "./put-backup-in-place.js";
import type { RecoveredBackup } from "./recover-backup-key.js";
import {
  BackupFromNewerVersionError,
  BackupKeyNotKeptError,
  BackupNotPlacedError,
  BackupUnusableError,
  RestoreUnavailableError,
} from "./restore.errors.js";
import {
  FakeAppDataFolder,
  type AppDataFolderFailures,
} from "./testing/fake-app-data-folder.js";
import { FakeBackupChecksum } from "./testing/fake-backup-checksum.js";
import { FakeKnownSchemaMigrations } from "./testing/fake-known-schema-migrations.js";
import { FakeRecoveredKeyStore } from "./testing/fake-recovered-key-store.js";
import {
  aDatabaseKey,
  aRecoveryKey,
  backupMadeWith,
} from "./testing/restore-fixtures.js";

const knownMigrations = [
  "SqliteBaseline1780400000000",
  "AddResourceTypeCatalog1780500000000",
  "AddLastSeenVersion1780800000000",
];

const backupFolder = (): string => `/backups/cauce-backup-${randomUUID()}`;

const recoveredBackupOn = (schemaMigration: string): RecoveredBackup => {
  const databaseKey = aDatabaseKey();
  const envelope = readBackupEnvelope(
    backupMadeWith({
      recoveryKey: aRecoveryKey(),
      databaseKey,
      profileId: randomUUID(),
    }).envelope as string,
  );
  if (envelope instanceof Error) throw envelope;
  return { envelope: { ...envelope, schemaMigration }, databaseKey };
};

interface Restoring {
  backup?: string;
  recovered?: RecoveredBackup;
  manifestMissing?: boolean;
  checksum?: string;
  databaseUnreadable?: boolean;
  failures?: AppDataFolderFailures;
  keystoreKeeps?: boolean;
}

const restore = async ({
  backup = backupFolder(),
  recovered = recoveredBackupOn("AddLastSeenVersion1780800000000"),
  manifestMissing = false,
  checksum = recovered.envelope.databaseChecksum,
  databaseUnreadable = false,
  failures = {},
  keystoreKeeps = true,
}: Restoring = {}) => {
  const dataFolder = new FakeAppDataFolder(failures);
  const keyStore = new FakeRecoveredKeyStore(keystoreKeeps);
  const result = await putBackupInPlace(
    {
      knownMigrations: new FakeKnownSchemaMigrations(
        manifestMissing ? undefined : knownMigrations,
      ),
      checksum: new FakeBackupChecksum(
        databaseUnreadable ? {} : { [backup]: checksum },
      ),
      dataFolder,
      keyStore,
    },
    { backup, recovered, now: new Date() },
  );
  return { result, dataFolder, keyStore, recovered };
};

describe("putBackupInPlace", () => {
  it("should set the current data aside, place the backup and keep its key, in that order", async () => {
    const backup = backupFolder();

    const { result, dataFolder, keyStore, recovered } = await restore({
      backup,
    });

    expect(result).toBeUndefined();
    expect(dataFolder.steps).toEqual(["staged", "set aside", "placed"]);
    expect(dataFolder.stagedFrom).toBe(backup);
    expect(dataFolder.recordedProfile).toBe(recovered.envelope.profileId);
    expect(keyStore.kept).toEqual([recovered.databaseKey]);
  });

  it("should place a backup from an earlier schema, which the API migrates", async () => {
    const { result } = await restore({
      recovered: recoveredBackupOn("AddResourceTypeCatalog1780500000000"),
    });

    expect(result).toBeUndefined();
  });

  it("should refuse a backup from a newer version without touching the data folder", async () => {
    const { result, dataFolder } = await restore({
      recovered: recoveredBackupOn("AddStudyGoals1790100000000"),
    });

    expect(result).toBeInstanceOf(BackupFromNewerVersionError);
    expect(dataFolder.steps).toEqual([]);
  });

  it("should refuse a backup on a schema it doesn't know", async () => {
    const { result, dataFolder } = await restore({
      recovered: recoveredBackupOn("RenameTopics1780600000000"),
    });

    expect(result).toBeInstanceOf(BackupUnusableError);
    expect(dataFolder.steps).toEqual([]);
  });

  it("should refuse to restore when it can't tell which schemas it knows", async () => {
    const { result, dataFolder } = await restore({ manifestMissing: true });

    expect(result).toBeInstanceOf(RestoreUnavailableError);
    expect(dataFolder.steps).toEqual([]);
  });

  it("should refuse a backup whose database doesn't match its checksum", async () => {
    const { result, dataFolder } = await restore({
      checksum: randomBytes(32).toString("hex"),
    });

    expect(result).toBeInstanceOf(BackupUnusableError);
    expect(dataFolder.steps).toEqual([]);
  });

  it("should refuse a backup whose database it can't read", async () => {
    const { result, dataFolder } = await restore({ databaseUnreadable: true });

    expect(result).toBeInstanceOf(BackupUnusableError);
    expect(dataFolder.steps).toEqual([]);
  });

  it("should discard what it staged when the copy can't be staged", async () => {
    const { result, dataFolder, keyStore } = await restore({
      failures: { staging: true },
    });

    expect(result).toBeInstanceOf(BackupNotPlacedError);
    expect(dataFolder.steps).toEqual(["discarded"]);
    expect(keyStore.kept).toEqual([]);
  });

  it("should discard the staged copy when the current data can't be set aside", async () => {
    const { result, dataFolder } = await restore({
      failures: { settingAside: true },
    });

    expect(result).toBeInstanceOf(BackupNotPlacedError);
    expect(dataFolder.steps).toEqual(["staged", "discarded"]);
  });

  it("should bring the current data back when the staged copy can't be placed", async () => {
    const { result, dataFolder, keyStore } = await restore({
      failures: { placing: true },
    });

    expect(result).toBeInstanceOf(BackupNotPlacedError);
    expect(dataFolder.steps).toEqual([
      "staged",
      "set aside",
      "brought back",
      "discarded",
    ]);
    expect(keyStore.kept).toEqual([]);
  });

  it("should say the backup is in place when the keystore doesn't keep its key", async () => {
    const { result, dataFolder } = await restore({ keystoreKeeps: false });

    expect(result).toBeInstanceOf(BackupKeyNotKeptError);
    expect(dataFolder.steps).toEqual(["staged", "set aside", "placed"]);
  });
});
