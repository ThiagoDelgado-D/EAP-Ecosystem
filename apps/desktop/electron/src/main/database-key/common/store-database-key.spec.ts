import { randomBytes } from "node:crypto";
import { describe, expect, it } from "vitest";
import { FakeKeystore } from "../../keystore/testing.js";
import { KeystoreUnavailableError } from "./database-key.errors.js";
import { storeDatabaseKey } from "./store-database-key.js";
import { FakeDatabaseKeyStorage } from "./testing/fake-database-key-storage.js";

const recoveredDatabaseKey = () => randomBytes(32).toString("hex");

describe("storeDatabaseKey", () => {
  it("should store a key it was handed sealed by the keystore it names", async () => {
    const databaseKey = recoveredDatabaseKey();
    const storage = new FakeDatabaseKeyStorage();
    const keystore = new FakeKeystore({ backend: "windows_dpapi" });

    await storeDatabaseKey({ keystore, storage }, databaseKey);

    expect(storage.readStoredKey()?.backend).toBe("windows_dpapi");
    await expect(
      keystore.decrypt(
        storage.readStoredKey()?.encryptedKey ?? new Uint8Array(),
      ),
    ).resolves.toMatchObject({ secret: databaseKey });
  });

  it("should store nothing when the keystore doesn't protect what it seals", async () => {
    const storage = new FakeDatabaseKeyStorage();

    const stored = await storeDatabaseKey(
      { keystore: new FakeKeystore({ protecting: false }), storage },
      recoveredDatabaseKey(),
    );

    expect(stored).toBeInstanceOf(KeystoreUnavailableError);
    expect(storage.hasStoredKey()).toBe(false);
  });
});
