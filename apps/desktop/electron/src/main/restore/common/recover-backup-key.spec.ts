import { randomUUID } from "node:crypto";
import { readBackupEnvelope } from "backup-envelope";
import { describe, expect, it } from "vitest";
import { recoverBackupKey } from "./recover-backup-key.js";
import {
  BackupRecoveryKeyMismatchError,
  BackupUnusableError,
} from "./restore.errors.js";
import { FakeBackupFiles } from "./testing/fake-backup-files.js";
import { FakeBackupKeyUnwrapper } from "./testing/fake-backup-key-unwrapper.js";
import {
  aDatabaseKey,
  aRecoveryKey,
  backupMadeWith,
} from "./testing/restore-fixtures.js";

const unwrapper = new FakeBackupKeyUnwrapper();
const backupFolder = (): string => `/backups/cauce-backup-${randomUUID()}`;

describe("recoverBackupKey", () => {
  it("should recover the database key of a backup made with these words", () => {
    const recoveryKey = aRecoveryKey();
    const databaseKey = aDatabaseKey();
    const backup = backupFolder();
    const madeWithTheseWords = backupMadeWith({
      recoveryKey,
      databaseKey,
      profileId: randomUUID(),
    });
    const files = new FakeBackupFiles({ [backup]: madeWithTheseWords });

    expect(
      recoverBackupKey({ files, unwrapper }, { backup, recoveryKey }),
    ).toEqual({
      envelope: readBackupEnvelope(madeWithTheseWords.envelope as string),
      databaseKey,
    });
  });

  it("should refuse words from another recovery key", () => {
    const backup = backupFolder();
    const files = new FakeBackupFiles({
      [backup]: backupMadeWith({
        recoveryKey: aRecoveryKey(),
        databaseKey: aDatabaseKey(),
        profileId: randomUUID(),
      }),
    });

    expect(
      recoverBackupKey(
        { files, unwrapper },
        { backup, recoveryKey: aRecoveryKey() },
      ),
    ).toBeInstanceOf(BackupRecoveryKeyMismatchError);
  });

  it("should refuse a backup whose wrapped key belongs to another profile", () => {
    const recoveryKey = aRecoveryKey();
    const backup = backupFolder();
    const files = new FakeBackupFiles({
      [backup]: backupMadeWith({
        recoveryKey,
        databaseKey: aDatabaseKey(),
        profileId: randomUUID(),
        wrappedKeyProfileId: randomUUID(),
      }),
    });

    expect(
      recoverBackupKey({ files, unwrapper }, { backup, recoveryKey }),
    ).toBeInstanceOf(BackupUnusableError);
  });

  it("should refuse a backup whose envelope and wrapped key name different recovery keys", () => {
    const recoveryKey = aRecoveryKey();
    const backup = backupFolder();
    const files = new FakeBackupFiles({
      [backup]: backupMadeWith({
        recoveryKey,
        databaseKey: aDatabaseKey(),
        profileId: randomUUID(),
        wrappedKeyRecoveryKey: aRecoveryKey(),
      }),
    });

    expect(
      recoverBackupKey({ files, unwrapper }, { backup, recoveryKey }),
    ).toBeInstanceOf(BackupUnusableError);
  });

  it("should refuse a folder without an envelope", () => {
    const recoveryKey = aRecoveryKey();
    const backup = backupFolder();
    const { wrappedKey } = backupMadeWith({
      recoveryKey,
      databaseKey: aDatabaseKey(),
      profileId: randomUUID(),
    });
    const files = new FakeBackupFiles({ [backup]: { wrappedKey } });

    expect(
      recoverBackupKey({ files, unwrapper }, { backup, recoveryKey }),
    ).toBeInstanceOf(BackupUnusableError);
  });

  it("should refuse an envelope it can't read", () => {
    const recoveryKey = aRecoveryKey();
    const backup = backupFolder();
    const { wrappedKey } = backupMadeWith({
      recoveryKey,
      databaseKey: aDatabaseKey(),
      profileId: randomUUID(),
    });
    const files = new FakeBackupFiles({
      [backup]: { envelope: '{ "format": 1', wrappedKey },
    });

    expect(
      recoverBackupKey({ files, unwrapper }, { backup, recoveryKey }),
    ).toBeInstanceOf(BackupUnusableError);
  });

  it("should refuse a folder without its wrapped key file", () => {
    const recoveryKey = aRecoveryKey();
    const backup = backupFolder();
    const { envelope } = backupMadeWith({
      recoveryKey,
      databaseKey: aDatabaseKey(),
      profileId: randomUUID(),
    });
    const files = new FakeBackupFiles({ [backup]: { envelope } });

    expect(
      recoverBackupKey({ files, unwrapper }, { backup, recoveryKey }),
    ).toBeInstanceOf(BackupUnusableError);
  });

  it("should refuse a wrapped key file that isn't JSON", () => {
    const recoveryKey = aRecoveryKey();
    const backup = backupFolder();
    const { envelope } = backupMadeWith({
      recoveryKey,
      databaseKey: aDatabaseKey(),
      profileId: randomUUID(),
    });
    const files = new FakeBackupFiles({
      [backup]: { envelope, wrappedKey: "not json" },
    });

    expect(
      recoverBackupKey({ files, unwrapper }, { backup, recoveryKey }),
    ).toBeInstanceOf(BackupUnusableError);
  });
});
