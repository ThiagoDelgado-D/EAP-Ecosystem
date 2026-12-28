import { randomBytes } from "node:crypto";
import { describe, expect, it } from "vitest";
import { FakeKeystore } from "../../keystore/testing.js";
import type { RecoveryKey } from "../../recovery-key/index.js";
import {
  KeystoreNotSavedError,
  KeystoreUnavailableError,
  RecoveryKeyRejectedError,
  UnlockUnavailableError,
} from "./database-key.errors.js";
import { FakeAppKeyUnwrapper } from "./testing/fake-app-key-unwrapper.js";
import { FakeDatabaseKeyStorage } from "./testing/fake-database-key-storage.js";
import { unlockDatabaseKey } from "./unlock-database-key.js";

const aRecoveryKey = (): RecoveryKey => ({
  words: randomBytes(16).toString("hex"),
  secret: new Uint8Array(randomBytes(16)),
});

const theAppsDatabaseKey = () => randomBytes(32).toString("hex");

describe("unlockDatabaseKey", () => {
  it("should give the database key back to the words and keep it in the keystore again", async () => {
    const recoveryKey = aRecoveryKey();
    const databaseKey = theAppsDatabaseKey();
    const storage = new FakeDatabaseKeyStorage(undefined, true);
    const keystore = new FakeKeystore({ backend: "gnome_libsecret" });

    const unlocked = await unlockDatabaseKey(
      {
        unwrapper: new FakeAppKeyUnwrapper({ databaseKey, recoveryKey }),
        keystore,
        storage,
      },
      recoveryKey,
    );

    expect(unlocked).toBe(databaseKey);
    expect(storage.readStoredKey()?.backend).toBe("gnome_libsecret");
    await expect(
      keystore.decrypt(
        storage.readStoredKey()?.encryptedKey ?? new Uint8Array(),
      ),
    ).resolves.toMatchObject({ secret: databaseKey });
  });

  it("should leave everything as it was when the words don't open it", async () => {
    const storage = new FakeDatabaseKeyStorage(undefined, true);

    const unlocked = await unlockDatabaseKey(
      {
        unwrapper: new FakeAppKeyUnwrapper({
          databaseKey: theAppsDatabaseKey(),
          recoveryKey: aRecoveryKey(),
        }),
        keystore: new FakeKeystore(),
        storage,
      },
      aRecoveryKey(),
    );

    expect(unlocked).toBeInstanceOf(RecoveryKeyRejectedError);
    expect(storage.writes).toBe(0);
  });

  it("should not unlock when this computer has no wrapped key for the words", async () => {
    const storage = new FakeDatabaseKeyStorage(undefined, true);

    const unlocked = await unlockDatabaseKey(
      {
        unwrapper: new FakeAppKeyUnwrapper(undefined),
        keystore: new FakeKeystore(),
        storage,
      },
      aRecoveryKey(),
    );

    expect(unlocked).toBeInstanceOf(UnlockUnavailableError);
    expect(storage.writes).toBe(0);
  });

  it("should not keep the key in a keystore that doesn't protect it", async () => {
    const recoveryKey = aRecoveryKey();
    const storage = new FakeDatabaseKeyStorage(undefined, true);

    const unlocked = await unlockDatabaseKey(
      {
        unwrapper: new FakeAppKeyUnwrapper({
          databaseKey: theAppsDatabaseKey(),
          recoveryKey,
        }),
        keystore: new FakeKeystore({ protecting: false }),
        storage,
      },
      recoveryKey,
    );

    expect(unlocked).toBeInstanceOf(KeystoreUnavailableError);
    expect(storage.writes).toBe(0);
  });

  it("should not open the database before the keystore saved its own key again", async () => {
    const recoveryKey = aRecoveryKey();

    const unlocked = await unlockDatabaseKey(
      {
        unwrapper: new FakeAppKeyUnwrapper({
          databaseKey: theAppsDatabaseKey(),
          recoveryKey,
        }),
        keystore: new FakeKeystore({ saving: false }),
        storage: new FakeDatabaseKeyStorage(undefined, true),
      },
      recoveryKey,
    );

    expect(unlocked).toBeInstanceOf(KeystoreNotSavedError);
  });
});
