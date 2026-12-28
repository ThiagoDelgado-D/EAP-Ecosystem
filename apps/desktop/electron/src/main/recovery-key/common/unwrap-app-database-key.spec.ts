import { randomBytes, randomUUID } from "node:crypto";
import { describe, expect, it } from "vitest";
import {
  LocalProfileUnknownError,
  RecoveryKeyMismatchError,
  WrappedKeyUnreadableError,
} from "./recovery-key.errors.js";
import { RECOVERY_KEY_BYTES, recoveryKeyFrom } from "./recovery-key-words.js";
import { FakeRecoveryKeyCrypto } from "./testing/fake-recovery-key-crypto.js";
import { FakeRecoveryKeyStorage } from "./testing/fake-recovery-key-storage.js";
import { unwrapAppDatabaseKey } from "./unwrap-app-database-key.js";
import { wrapDatabaseKey } from "./wrap-database-key.js";

const newRecoveryKey = () =>
  recoveryKeyFrom(new Uint8Array(randomBytes(RECOVERY_KEY_BYTES)));

describe("unwrapAppDatabaseKey", () => {
  const crypto = new FakeRecoveryKeyCrypto();

  const storageWith = (databaseKey: string, profileId?: string) => {
    const recoveryKey = newRecoveryKey();
    const storage = new FakeRecoveryKeyStorage(
      wrapDatabaseKey(
        { crypto },
        { databaseKey, recoveryKey, profileId: profileId ?? randomUUID() },
      ),
      undefined,
      profileId,
    );
    return { storage, recoveryKey };
  };

  it("should give back the app's database key to the words that protect it", () => {
    const databaseKey = randomBytes(32).toString("hex");
    const { storage, recoveryKey } = storageWith(databaseKey, randomUUID());

    expect(unwrapAppDatabaseKey({ storage, crypto }, recoveryKey)).toBe(
      databaseKey,
    );
  });

  it("should refuse other words", () => {
    const { storage } = storageWith(
      randomBytes(32).toString("hex"),
      randomUUID(),
    );

    expect(
      unwrapAppDatabaseKey({ storage, crypto }, newRecoveryKey()),
    ).toBeInstanceOf(RecoveryKeyMismatchError);
  });

  it("should not guess the profile when this computer never recorded one", () => {
    const { storage, recoveryKey } = storageWith(
      randomBytes(32).toString("hex"),
    );

    expect(
      unwrapAppDatabaseKey({ storage, crypto }, recoveryKey),
    ).toBeInstanceOf(LocalProfileUnknownError);
  });

  it("should refuse when there's no wrapped key to unwrap", () => {
    expect(
      unwrapAppDatabaseKey(
        { storage: new FakeRecoveryKeyStorage(), crypto },
        newRecoveryKey(),
      ),
    ).toBeInstanceOf(WrappedKeyUnreadableError);
  });
});
