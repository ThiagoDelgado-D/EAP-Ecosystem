import { randomBytes, randomUUID } from "node:crypto";
import { describe, expect, it } from "vitest";
import { opensDatabaseKey } from "./opens-database-key.js";
import { FakeRecoveryKeyCrypto } from "./testing/fake-recovery-key-crypto.js";
import { FakeRecoveryKeyStorage } from "./testing/fake-recovery-key-storage.js";
import { RECOVERY_KEY_BYTES, recoveryKeyFrom } from "./recovery-key-words.js";
import { wrapDatabaseKey } from "./wrap-database-key.js";

const newRecoveryKey = () =>
  recoveryKeyFrom(new Uint8Array(randomBytes(RECOVERY_KEY_BYTES)));

const newDatabaseKey = () => randomBytes(32).toString("hex");

describe("opensDatabaseKey", () => {
  const crypto = new FakeRecoveryKeyCrypto();

  it("should say yes when the stored wrapped key opens to this database key", () => {
    const recoveryKey = newRecoveryKey();
    const databaseKey = newDatabaseKey();
    const profileId = randomUUID();
    const storage = new FakeRecoveryKeyStorage(
      wrapDatabaseKey({ crypto }, { databaseKey, recoveryKey, profileId }),
    );

    expect(
      opensDatabaseKey(
        { storage, crypto },
        { recoveryKey, databaseKey, profileId },
      ),
    ).toBe(true);
  });

  it("should say no when it opens to another database key", () => {
    const recoveryKey = newRecoveryKey();
    const profileId = randomUUID();
    const storage = new FakeRecoveryKeyStorage(
      wrapDatabaseKey(
        { crypto },
        { databaseKey: newDatabaseKey(), recoveryKey, profileId },
      ),
    );

    expect(
      opensDatabaseKey(
        { storage, crypto },
        { recoveryKey, databaseKey: newDatabaseKey(), profileId },
      ),
    ).toBe(false);
  });

  it.each([
    ["no wrapped key is stored", undefined],
    ["the stored wrapped key is damaged", { format: 1, cipher: "aes-256-gcm" }],
  ])("should say no when %s", (_, stored) => {
    const storage = new FakeRecoveryKeyStorage(stored);

    expect(
      opensDatabaseKey(
        { storage, crypto },
        {
          recoveryKey: newRecoveryKey(),
          databaseKey: newDatabaseKey(),
          profileId: randomUUID(),
        },
      ),
    ).toBe(false);
  });
});
