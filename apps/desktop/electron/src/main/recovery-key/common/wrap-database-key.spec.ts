import { randomBytes, randomUUID } from "node:crypto";
import { describe, expect, it } from "vitest";
import { FakeRecoveryKeyCrypto } from "./testing/fake-recovery-key-crypto.js";
import { RECOVERY_KEY_BYTES, recoveryKeyFrom } from "./recovery-key-words.js";
import { wrapDatabaseKey } from "./wrap-database-key.js";

const newRecoveryKey = () =>
  recoveryKeyFrom(new Uint8Array(randomBytes(RECOVERY_KEY_BYTES)));

describe("wrapDatabaseKey", () => {
  it("should name the format and algorithms and record the recovery key's fingerprint", () => {
    const crypto = new FakeRecoveryKeyCrypto();
    const recoveryKey = newRecoveryKey();

    const wrapped = wrapDatabaseKey(
      { crypto },
      {
        databaseKey: randomBytes(32).toString("hex"),
        recoveryKey,
        profileId: randomUUID(),
      },
    );

    expect(wrapped).toMatchObject({
      format: 1,
      keyDerivation: "hkdf-sha256",
      cipher: "aes-256-gcm",
      fingerprint: crypto.fingerprint(recoveryKey.secret),
    });
  });

  it("should seal the database key bound to the profile it belongs to", () => {
    const crypto = new FakeRecoveryKeyCrypto();
    const recoveryKey = newRecoveryKey();
    const databaseKey = randomBytes(32).toString("hex");
    const profileId = randomUUID();

    const wrapped = wrapDatabaseKey(
      { crypto },
      { databaseKey, recoveryKey, profileId },
    );

    expect(
      crypto.open(
        wrapped,
        recoveryKey.secret,
        JSON.stringify({ format: 1, profileId }),
      ),
    ).toBe(databaseKey);
  });
});
