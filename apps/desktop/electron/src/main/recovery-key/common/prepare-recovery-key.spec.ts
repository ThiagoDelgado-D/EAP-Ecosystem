import { randomBytes, randomUUID } from "node:crypto";
import { describe, expect, it } from "vitest";
import { FakeKeystore } from "../../keystore/testing.js";
import { opensDatabaseKey } from "./opens-database-key.js";
import { prepareRecoveryKey } from "./prepare-recovery-key.js";
import { RecoveryKeyUnprotectedError } from "./recovery-key.errors.js";
import type { RecoveryKeyState } from "./recovery-key.types.js";
import { FakeRecoveryKeyCrypto } from "./testing/fake-recovery-key-crypto.js";
import { FakeRecoveryKeyStorage } from "./testing/fake-recovery-key-storage.js";
import { RECOVERY_KEY_BYTES } from "./recovery-key-words.js";

const newSecret = () => new Uint8Array(randomBytes(RECOVERY_KEY_BYTES));

const newDatabaseKey = () => randomBytes(32).toString("hex");

const pendingKeyOf = (
  state: RecoveryKeyState | RecoveryKeyUnprotectedError,
) => {
  if (state instanceof RecoveryKeyUnprotectedError) throw state;
  if (state.status !== "pending") {
    throw new Error(`expected a pending recovery key, got ${state.status}`);
  }
  return state.recoveryKey;
};

describe("prepareRecoveryKey", () => {
  it("should start a pending recovery key from a new secret that already opens the database key", async () => {
    const secret = newSecret();
    const crypto = new FakeRecoveryKeyCrypto([secret]);
    const storage = new FakeRecoveryKeyStorage();
    const keystore = new FakeKeystore({ backend: "kwallet6" });
    const input = { databaseKey: newDatabaseKey(), profileId: randomUUID() };

    const state = await prepareRecoveryKey(
      { keystore, storage, crypto },
      input,
    );

    const recoveryKey = pendingKeyOf(state);
    expect(recoveryKey.secret).toEqual(secret);
    expect(storage.readPendingKey()?.backend).toBe("kwallet6");
    expect(
      opensDatabaseKey(
        { storage, crypto },
        {
          recoveryKey,
          databaseKey: input.databaseKey,
          profileId: input.profileId,
        },
      ),
    ).toBe(true);
  });

  it("should keep showing the pending recovery key while it still opens the database key", async () => {
    const storage = new FakeRecoveryKeyStorage();
    const keystore = new FakeKeystore();
    const input = { databaseKey: newDatabaseKey(), profileId: randomUUID() };
    const firstLaunch = await prepareRecoveryKey(
      { keystore, storage, crypto: new FakeRecoveryKeyCrypto([newSecret()]) },
      input,
    );

    const nextLaunch = await prepareRecoveryKey(
      { keystore, storage, crypto: new FakeRecoveryKeyCrypto() },
      input,
    );

    expect(nextLaunch).toEqual(firstLaunch);
  });

  it("should ask for nothing once only the wrapped key is left", async () => {
    const crypto = new FakeRecoveryKeyCrypto();
    const storage = new FakeRecoveryKeyStorage({ format: 1 });

    const state = await prepareRecoveryKey(
      { keystore: new FakeKeystore(), storage, crypto },
      { databaseKey: newDatabaseKey(), profileId: randomUUID() },
    );

    expect(state).toEqual({ status: "confirmed" });
  });

  it("should start over when the pending key no longer opens the database key", async () => {
    const storage = new FakeRecoveryKeyStorage();
    const keystore = new FakeKeystore();
    const profileId = randomUUID();
    await prepareRecoveryKey(
      { keystore, storage, crypto: new FakeRecoveryKeyCrypto([newSecret()]) },
      { databaseKey: newDatabaseKey(), profileId },
    );
    const replacementSecret = newSecret();

    const state = await prepareRecoveryKey(
      {
        keystore,
        storage,
        crypto: new FakeRecoveryKeyCrypto([replacementSecret]),
      },
      { databaseKey: newDatabaseKey(), profileId },
    );

    expect(state).toMatchObject({
      status: "pending",
      recoveryKey: { secret: replacementSecret },
    });
  });

  it("should start over when another keystore sealed the pending key", async () => {
    const storage = new FakeRecoveryKeyStorage();
    const input = { databaseKey: newDatabaseKey(), profileId: randomUUID() };
    await prepareRecoveryKey(
      {
        keystore: new FakeKeystore({ backend: "gnome_libsecret" }),
        storage,
        crypto: new FakeRecoveryKeyCrypto([newSecret()]),
      },
      input,
    );

    await prepareRecoveryKey(
      {
        keystore: new FakeKeystore({ backend: "kwallet5" }),
        storage,
        crypto: new FakeRecoveryKeyCrypto([newSecret()]),
      },
      input,
    );

    expect(storage.readPendingKey()?.backend).toBe("kwallet5");
  });

  it("should return the error and write nothing when the keystore doesn't protect the key", async () => {
    const storage = new FakeRecoveryKeyStorage();

    const state = await prepareRecoveryKey(
      {
        keystore: new FakeKeystore({ protecting: false }),
        storage,
        crypto: new FakeRecoveryKeyCrypto([newSecret()]),
      },
      { databaseKey: newDatabaseKey(), profileId: randomUUID() },
    );

    expect(state).toEqual(new RecoveryKeyUnprotectedError());
    expect(storage.hasPendingKey()).toBe(false);
    expect(storage.hasWrappedKey()).toBe(false);
    expect(storage.readProfileId()).toBeUndefined();
  });

  it("should record the profile its wrapped key belongs to", async () => {
    const storage = new FakeRecoveryKeyStorage();
    const profileOfThisComputer = randomUUID();

    await prepareRecoveryKey(
      {
        keystore: new FakeKeystore(),
        storage,
        crypto: new FakeRecoveryKeyCrypto([newSecret()]),
      },
      { databaseKey: newDatabaseKey(), profileId: profileOfThisComputer },
    );

    expect(storage.readProfileId()).toBe(profileOfThisComputer);
  });

  it("should record the profile of a recovery key confirmed before it was kept", async () => {
    const storage = new FakeRecoveryKeyStorage({ format: 1 });
    const profileOfThisComputer = randomUUID();

    await prepareRecoveryKey(
      {
        keystore: new FakeKeystore(),
        storage,
        crypto: new FakeRecoveryKeyCrypto(),
      },
      { databaseKey: newDatabaseKey(), profileId: profileOfThisComputer },
    );

    expect(storage.readProfileId()).toBe(profileOfThisComputer);
  });
});
