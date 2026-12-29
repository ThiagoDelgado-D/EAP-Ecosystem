import { randomBytes } from "node:crypto";
import {
  mkdirSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { BACKUP_FILES, backupName, buildBackupEnvelope } from "backup-envelope";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import {
  generateRecoveryKey,
  replaceRecoveryKey,
  type RecoveryKey,
} from "../../recovery-key/index.js";
import {
  BackupRecoveryKeyMismatchError,
  listBackupCopies,
  openBackupDetails,
  recoverBackupKey,
} from "../index.js";
import { sealedByTheApiOnMain } from "./testing/details-sealed-by-the-api.js";

const { databaseKey, profileId, details, sealed } = sealedByTheApiOnMain;

describe("a backup on disk", () => {
  let folder: string;
  let backup: string;
  let recoveryKey: RecoveryKey;

  beforeEach(() => {
    folder = mkdtempSync(join(tmpdir(), "cauce-restore-"));
    backup = join(folder, backupName(new Date()));
    mkdirSync(backup);
    recoveryKey = generateRecoveryKey();

    const wrappedKeyFile = join(backup, BACKUP_FILES.wrappedKey);
    replaceRecoveryKey(
      {
        wrappedKeyFile,
        pendingKeyFile: join(folder, "pending-recovery-key.json"),
      },
      databaseKey,
      profileId,
      recoveryKey,
    );
    const { fingerprint } = JSON.parse(readFileSync(wrappedKeyFile, "utf8"));
    const envelope = buildBackupEnvelope({
      profileId,
      recoveryKeyFingerprint: fingerprint,
      schemaMigration: "1765000000000-Baseline",
      takenAt: new Date(),
      reason: { type: "daily" },
      databaseChecksum: randomBytes(32).toString("hex"),
      details: sealed,
    });
    writeFileSync(
      join(backup, BACKUP_FILES.envelope),
      JSON.stringify(envelope),
    );
  });

  afterEach(() => {
    rmSync(folder, { recursive: true, force: true });
  });

  it("should give back its database key and its details to the words it was made with", () => {
    const recovered = recoverBackupKey(backup, recoveryKey);
    if (recovered instanceof Error) throw recovered;

    expect(recovered.databaseKey).toBe(databaseKey);
    expect(
      openBackupDetails(recovered.envelope, recovered.databaseKey),
    ).toEqual(details);
  });

  it("should give nothing back to another recovery key", () => {
    expect(recoverBackupKey(backup, generateRecoveryKey())).toBeInstanceOf(
      BackupRecoveryKeyMismatchError,
    );
  });

  it("should be listed from its folder with what its clear layer says", () => {
    const schemaMigrations = join(folder, "schema-migrations.json");
    writeFileSync(schemaMigrations, JSON.stringify(["1765000000000-Baseline"]));

    expect(listBackupCopies(schemaMigrations, folder)).toEqual([
      expect.objectContaining({
        backup,
        readable: true,
        profileId,
        schema: "known",
      }),
    ]);
  });
});
