import { randomUUID } from "node:crypto";
import { describe, expect, it } from "vitest";
import { listBackupCopies } from "./list-backup-copies.js";
import { RestoreUnavailableError } from "./restore.errors.js";
import {
  FakeBackupFiles,
  type FakeBackup,
} from "./testing/fake-backup-files.js";
import { FakeKnownSchemaMigrations } from "./testing/fake-known-schema-migrations.js";
import {
  aDatabaseKey,
  aRecoveryKey,
  backupMadeWith,
} from "./testing/restore-fixtures.js";

const DAY = 86_400_000;
const daysAgo = (days: number): Date => new Date(Date.now() - days * DAY);

const knownMigration = `Baseline${daysAgo(90).getTime()}`;
const knownMigrations = new FakeKnownSchemaMigrations([knownMigration]);

const backupTakenOn = (
  takenAt: Date,
  profileId: string,
  schemaMigration = knownMigration,
): FakeBackup =>
  backupMadeWith({
    recoveryKey: aRecoveryKey(),
    databaseKey: aDatabaseKey(),
    profileId,
    takenAt,
    schemaMigration,
  });

const folderHolding = (backups: Record<string, FakeBackup>) => {
  const folder = `/home/learner/OneDrive/Cauce-${randomUUID()}`;
  const paths = Object.keys(backups).map((name) => `${folder}/${name}`);
  const byPath = Object.fromEntries(
    Object.entries(backups).map(([name, backup]) => [
      `${folder}/${name}`,
      backup,
    ]),
  );
  return { folder, files: new FakeBackupFiles(byPath, { [folder]: paths }) };
};

describe("listBackupCopies", () => {
  it("should list the copies newest first with what their clear layer says", () => {
    const profileId = randomUUID();
    const yesterday = daysAgo(1);
    const { folder, files } = folderHolding({
      "cauce-backup-last-week": backupTakenOn(daysAgo(7), profileId),
      "cauce-backup-yesterday": backupTakenOn(yesterday, profileId),
    });

    const copies = listBackupCopies({ files, knownMigrations }, { folder });

    expect(copies).toEqual([
      {
        backup: `${folder}/cauce-backup-yesterday`,
        readable: true,
        profileId,
        takenAt: yesterday.toISOString(),
        reason: { type: "daily" },
        schema: "known",
      },
      expect.objectContaining({
        backup: `${folder}/cauce-backup-last-week`,
        readable: true,
      }),
    ]);
  });

  it("should tell a copy made by a newer version of Cauce", () => {
    const newerMigration = `AddStudyGoals${Date.now() + DAY}`;
    const { folder, files } = folderHolding({
      "cauce-backup-from-newer-cauce": backupTakenOn(
        daysAgo(2),
        randomUUID(),
        newerMigration,
      ),
    });

    const copies = listBackupCopies({ files, knownMigrations }, { folder });

    expect(copies).toEqual([expect.objectContaining({ schema: "newer" })]);
  });

  it("should keep each copy's own profile", () => {
    const ownProfile = randomUUID();
    const anotherProfile = randomUUID();
    const { folder, files } = folderHolding({
      "cauce-backup-own": backupTakenOn(daysAgo(3), ownProfile),
      "cauce-backup-another": backupTakenOn(daysAgo(4), anotherProfile),
    });

    const copies = listBackupCopies({ files, knownMigrations }, { folder });

    expect(copies).toEqual([
      expect.objectContaining({ profileId: ownProfile }),
      expect.objectContaining({ profileId: anotherProfile }),
    ]);
  });

  it("should list a copy whose envelope can't be read after the readable ones", () => {
    const { folder, files } = folderHolding({
      "cauce-backup-damaged": { envelope: "{ not json" },
      "cauce-backup-without-envelope": {},
      "cauce-backup-good": backupTakenOn(daysAgo(5), randomUUID()),
    });

    const copies = listBackupCopies({ files, knownMigrations }, { folder });

    expect(copies).toEqual([
      expect.objectContaining({ backup: `${folder}/cauce-backup-good` }),
      { backup: `${folder}/cauce-backup-without-envelope`, readable: false },
      { backup: `${folder}/cauce-backup-damaged`, readable: false },
    ]);
  });

  it("should list nothing for a folder without copies", () => {
    const { folder, files } = folderHolding({});

    expect(listBackupCopies({ files, knownMigrations }, { folder })).toEqual(
      [],
    );
  });

  it("should not list copies when this Cauce doesn't know its own schema", () => {
    const { folder, files } = folderHolding({
      "cauce-backup-yesterday": backupTakenOn(daysAgo(1), randomUUID()),
    });

    expect(
      listBackupCopies(
        { files, knownMigrations: new FakeKnownSchemaMigrations(undefined) },
        { folder },
      ),
    ).toBeInstanceOf(RestoreUnavailableError);
  });
});
