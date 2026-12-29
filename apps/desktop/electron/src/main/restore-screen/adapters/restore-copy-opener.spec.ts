import { createCipheriv, hkdfSync, randomBytes, randomUUID } from "node:crypto";
import {
  mkdirSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import {
  BACKUP_DETAILS_CIPHER,
  BACKUP_DETAILS_KEY_LABEL,
  BACKUP_FILES,
  backupDetailsAssociatedData,
  backupName,
  buildBackupEnvelope,
  type BackupDetails,
  type SealedBackupDetails,
} from "backup-envelope";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import {
  generateRecoveryKey,
  replaceRecoveryKey,
  type RecoveryKey,
} from "../../recovery-key/index.js";
import { restoreCopyOpener } from "./restore-copy-opener.js";

const sealDetails = (
  details: BackupDetails,
  databaseKey: string,
  profileId: string,
): SealedBackupDetails => {
  const key = Buffer.from(
    hkdfSync(
      "sha256",
      Buffer.from(databaseKey, "hex"),
      Buffer.alloc(0),
      BACKUP_DETAILS_KEY_LABEL,
      32,
    ),
  );
  const nonce = randomBytes(12);
  const cipher = createCipheriv(BACKUP_DETAILS_CIPHER, key, nonce);
  cipher.setAAD(Buffer.from(backupDetailsAssociatedData(profileId)));
  const ciphertext = Buffer.concat([
    cipher.update(JSON.stringify(details)),
    cipher.final(),
  ]);
  return {
    cipher: BACKUP_DETAILS_CIPHER,
    nonce: nonce.toString("base64"),
    ciphertext: ciphertext.toString("base64"),
    tag: cipher.getAuthTag().toString("base64"),
  };
};

describe("restoreCopyOpener", () => {
  const details: BackupDetails = {
    appVersion: "1.0.0",
    operatingSystem: "win32",
    computerName: "Lucía's desktop",
    resources: 58,
    focusSessions: 204,
    learningPaths: 4,
    lastActivityAt: new Date().toISOString(),
  };
  let folder: string;
  let copy: string;
  let recoveryKey: RecoveryKey;
  let databaseKey: string;
  let profileId: string;

  const writeEnvelope = (sealed: SealedBackupDetails) => {
    const wrappedKeyFile = join(copy, BACKUP_FILES.wrappedKey);
    const { fingerprint } = JSON.parse(readFileSync(wrappedKeyFile, "utf8"));
    const envelope = buildBackupEnvelope({
      profileId,
      recoveryKeyFingerprint: fingerprint,
      schemaMigration: "Baseline1765000000000",
      takenAt: new Date(),
      reason: { type: "by-hand" },
      databaseChecksum: randomBytes(32).toString("hex"),
      details: sealed,
    });
    writeFileSync(join(copy, BACKUP_FILES.envelope), JSON.stringify(envelope));
  };

  beforeEach(() => {
    folder = mkdtempSync(join(tmpdir(), "cauce-copies-"));
    copy = join(folder, backupName(new Date()));
    mkdirSync(copy);
    recoveryKey = generateRecoveryKey();
    databaseKey = randomBytes(32).toString("hex");
    profileId = randomUUID();
    replaceRecoveryKey(
      {
        wrappedKeyFile: join(copy, BACKUP_FILES.wrappedKey),
        pendingKeyFile: join(folder, "pending-recovery-key.json"),
      },
      databaseKey,
      profileId,
      recoveryKey,
    );
    writeEnvelope(sealDetails(details, databaseKey, profileId));
  });

  afterEach(() => {
    rmSync(folder, { recursive: true, force: true });
  });

  it("should open the copy's details and keep its recovered key", () => {
    const opening = restoreCopyOpener.open(copy, recoveryKey);

    expect(opening).toEqual({
      opened: true,
      details,
      recovered: expect.objectContaining({ databaseKey }),
    });
  });

  it("should say other words don't open the copy", () => {
    expect(restoreCopyOpener.open(copy, generateRecoveryKey())).toEqual({
      opened: false,
      problem: "words-rejected",
    });
  });

  it("should call a copy damaged when its details don't open with its own key", () => {
    const anotherDatabaseKey = randomBytes(32).toString("hex");
    writeEnvelope(sealDetails(details, anotherDatabaseKey, profileId));

    expect(restoreCopyOpener.open(copy, recoveryKey)).toEqual({
      opened: false,
      problem: "copy-damaged",
    });
  });

  it("should call a copy without its envelope damaged", () => {
    rmSync(join(copy, BACKUP_FILES.envelope));

    expect(restoreCopyOpener.open(copy, recoveryKey)).toEqual({
      opened: false,
      problem: "copy-damaged",
    });
  });
});
