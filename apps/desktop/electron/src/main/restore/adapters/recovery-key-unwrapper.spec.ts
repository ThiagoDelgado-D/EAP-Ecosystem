import { randomBytes, randomUUID } from "node:crypto";
import { mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import {
  generateRecoveryKey,
  replaceRecoveryKey,
  type RecoveryKey,
} from "../../recovery-key/index.js";
import {
  BackupRecoveryKeyMismatchError,
  BackupUnusableError,
} from "../common/restore.errors.js";
import { recoveryKeyUnwrapper } from "./recovery-key-unwrapper.js";

describe("recoveryKeyUnwrapper", () => {
  let folder: string;

  beforeEach(() => {
    folder = mkdtempSync(join(tmpdir(), "cauce-restore-"));
  });

  afterEach(() => {
    rmSync(folder, { recursive: true, force: true });
  });

  const wrappedKeyFor = (
    databaseKey: string,
    recoveryKey: RecoveryKey,
    profileId: string,
  ): unknown => {
    const wrappedKeyFile = join(folder, "wrapped-database-key.json");
    replaceRecoveryKey(
      { wrappedKeyFile, pendingKeyFile: join(folder, "pending.json") },
      databaseKey,
      profileId,
      recoveryKey,
    );
    return JSON.parse(readFileSync(wrappedKeyFile, "utf8"));
  };

  it("should unwrap a backup's database key with the words it was made with", () => {
    const recoveryKey = generateRecoveryKey();
    const databaseKey = randomBytes(32).toString("hex");
    const profileId = randomUUID();
    const wrappedKey = wrappedKeyFor(databaseKey, recoveryKey, profileId);

    expect(
      recoveryKeyUnwrapper.unwrap(wrappedKey, recoveryKey, profileId),
    ).toBe(databaseKey);
  });

  it("should read the fingerprint the wrapped key was made under", () => {
    const wrappedKey = wrappedKeyFor(
      randomBytes(32).toString("hex"),
      generateRecoveryKey(),
      randomUUID(),
    );

    expect(recoveryKeyUnwrapper.fingerprintOf(wrappedKey)).toBe(
      (wrappedKey as { fingerprint: string }).fingerprint,
    );
  });

  it("should tell words from another recovery key apart", () => {
    const profileId = randomUUID();
    const wrappedKey = wrappedKeyFor(
      randomBytes(32).toString("hex"),
      generateRecoveryKey(),
      profileId,
    );

    expect(
      recoveryKeyUnwrapper.unwrap(wrappedKey, generateRecoveryKey(), profileId),
    ).toBeInstanceOf(BackupRecoveryKeyMismatchError);
  });

  it("should refuse a wrapped key made for another profile as unusable", () => {
    const recoveryKey = generateRecoveryKey();
    const wrappedKey = wrappedKeyFor(
      randomBytes(32).toString("hex"),
      recoveryKey,
      randomUUID(),
    );

    expect(
      recoveryKeyUnwrapper.unwrap(wrappedKey, recoveryKey, randomUUID()),
    ).toBeInstanceOf(BackupUnusableError);
  });

  it("should refuse something that isn't a wrapped key as unusable", () => {
    const notAWrappedKey = { format: 1, salt: "only a salt" };

    expect(recoveryKeyUnwrapper.fingerprintOf(notAWrappedKey)).toBeInstanceOf(
      BackupUnusableError,
    );
    expect(
      recoveryKeyUnwrapper.unwrap(
        notAWrappedKey,
        generateRecoveryKey(),
        randomUUID(),
      ),
    ).toBeInstanceOf(BackupUnusableError);
  });
});
