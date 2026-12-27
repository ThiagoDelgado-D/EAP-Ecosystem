import { randomBytes, randomUUID } from "node:crypto";
import { describe, expect, it } from "vitest";
import {
  RecoveryKeyMismatchError,
  WrappedKeyUnreadableError,
} from "./recovery-key.errors.js";
import { FakeRecoveryKeyCrypto } from "./testing/fake-recovery-key-crypto.js";
import { RECOVERY_KEY_BYTES, recoveryKeyFrom } from "./recovery-key-words.js";
import { unwrapDatabaseKey } from "./unwrap-database-key.js";
import { wrapDatabaseKey } from "./wrap-database-key.js";

const newRecoveryKey = () =>
  recoveryKeyFrom(new Uint8Array(randomBytes(RECOVERY_KEY_BYTES)));

describe("unwrapDatabaseKey", () => {
  const crypto = new FakeRecoveryKeyCrypto();

  it("should give back the database key with the same recovery key and profile", () => {
    const recoveryKey = newRecoveryKey();
    const databaseKey = randomBytes(32).toString("hex");
    const profileId = randomUUID();
    const wrapped = wrapDatabaseKey(
      { crypto },
      { databaseKey, recoveryKey, profileId },
    );

    expect(
      unwrapDatabaseKey({ crypto }, { wrapped, recoveryKey, profileId }),
    ).toBe(databaseKey);
  });

  it("should tell another recovery key apart before trying to open the key", () => {
    const profileId = randomUUID();
    const wrapped = wrapDatabaseKey(
      { crypto },
      {
        databaseKey: randomBytes(32).toString("hex"),
        recoveryKey: newRecoveryKey(),
        profileId,
      },
    );

    expect(
      unwrapDatabaseKey(
        { crypto },
        { wrapped, recoveryKey: newRecoveryKey(), profileId },
      ),
    ).toEqual(new RecoveryKeyMismatchError());
  });

  it("should refuse a wrapped key that doesn't open for this profile", () => {
    const recoveryKey = newRecoveryKey();
    const wrapped = wrapDatabaseKey(
      { crypto },
      {
        databaseKey: randomBytes(32).toString("hex"),
        recoveryKey,
        profileId: randomUUID(),
      },
    );

    expect(
      unwrapDatabaseKey(
        { crypto },
        { wrapped, recoveryKey, profileId: randomUUID() },
      ),
    ).toEqual(new WrappedKeyUnreadableError());
  });
});
