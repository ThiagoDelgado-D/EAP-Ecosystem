import { randomBytes, randomUUID } from "node:crypto";
import { describe, expect, it } from "vitest";
import { opensDatabaseKey } from "./opens-database-key.js";
import { replaceRecoveryKey } from "./replace-recovery-key.js";
import { FakeRecoveryKeyCrypto } from "./testing/fake-recovery-key-crypto.js";
import { FakeRecoveryKeyStorage } from "./testing/fake-recovery-key-storage.js";
import { RECOVERY_KEY_BYTES, recoveryKeyFrom } from "./recovery-key-words.js";
import { wrapDatabaseKey } from "./wrap-database-key.js";

const newRecoveryKey = () =>
  recoveryKeyFrom(new Uint8Array(randomBytes(RECOVERY_KEY_BYTES)));

describe("replaceRecoveryKey", () => {
  const crypto = new FakeRecoveryKeyCrypto();

  it("should let only the new words open the database key", () => {
    const databaseKey = randomBytes(32).toString("hex");
    const profileId = randomUUID();
    const currentRecoveryKey = newRecoveryKey();
    const newWords = newRecoveryKey();
    const storage = new FakeRecoveryKeyStorage(
      wrapDatabaseKey(
        { crypto },
        { databaseKey, recoveryKey: currentRecoveryKey, profileId },
      ),
    );

    replaceRecoveryKey(
      { storage, crypto },
      { databaseKey, profileId, recoveryKey: newWords },
    );

    const opens = (recoveryKey: typeof newWords) =>
      opensDatabaseKey(
        { storage, crypto },
        { recoveryKey, databaseKey, profileId },
      );
    expect(opens(newWords)).toBe(true);
    expect(opens(currentRecoveryKey)).toBe(false);
  });

  it("should drop a pending key that was never confirmed", () => {
    const storage = new FakeRecoveryKeyStorage(undefined, {
      backend: "kwallet6",
      encryptedSecret: new Uint8Array(randomBytes(40)),
    });

    replaceRecoveryKey(
      { storage, crypto },
      {
        databaseKey: randomBytes(32).toString("hex"),
        profileId: randomUUID(),
        recoveryKey: newRecoveryKey(),
      },
    );

    expect(storage.hasPendingKey()).toBe(false);
  });

  it("should record the profile the new wrapped key belongs to", () => {
    const storage = new FakeRecoveryKeyStorage();
    const profileOfThisComputer = randomUUID();

    replaceRecoveryKey(
      { storage, crypto },
      {
        databaseKey: randomBytes(32).toString("hex"),
        profileId: profileOfThisComputer,
        recoveryKey: newRecoveryKey(),
      },
    );

    expect(storage.readProfileId()).toBe(profileOfThisComputer);
  });
});
