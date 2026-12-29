import { randomBytes } from "node:crypto";
import { describe, expect, it } from "vitest";
import { FakeKeystore } from "../../keystore/index.js";
import {
  DatabaseKeyMissingError,
  DatabaseKeyUnreadableError,
  KeystoreChangedError,
  KeystoreNotSavedError,
} from "./database-key.errors.js";
import { loadDatabaseKey } from "./load-database-key.js";
import { FakeDatabaseKeyCrypto } from "./testing/fake-database-key-crypto.js";
import { FakeDatabaseKeyStorage } from "./testing/fake-database-key-storage.js";

const generatedDatabaseKey = () => randomBytes(32).toString("hex");

describe("loadDatabaseKey", () => {
  it("should store a newly generated key sealed by the keystore it names", async () => {
    const newKey = generatedDatabaseKey();
    const storage = new FakeDatabaseKeyStorage();
    const keystore = new FakeKeystore({ backend: "kwallet6" });

    const key = await loadDatabaseKey({
      keystore,
      storage,
      crypto: new FakeDatabaseKeyCrypto(newKey),
    });

    expect(key).toBe(newKey);
    expect(storage.readStoredKey()?.backend).toBe("kwallet6");
    await expect(
      keystore.decrypt(
        storage.readStoredKey()?.encryptedKey ?? new Uint8Array(),
      ),
    ).resolves.toMatchObject({ secret: newKey });
  });

  it("should not hand out a new key before the keystore saved its own", async () => {
    const outcome = await loadDatabaseKey({
      keystore: new FakeKeystore({ saving: false }),
      storage: new FakeDatabaseKeyStorage(),
      crypto: new FakeDatabaseKeyCrypto(generatedDatabaseKey()),
    });

    expect(outcome).toBeInstanceOf(KeystoreNotSavedError);
  });

  it("should not wait for the keystore to save when the key was stored on an earlier launch", async () => {
    const earlierKey = generatedDatabaseKey();
    const keystore = new FakeKeystore({ saving: false });
    const storage = new FakeDatabaseKeyStorage({
      backend: keystore.backend(),
      encryptedKey: await keystore.encrypt(earlierKey),
    });

    const key = await loadDatabaseKey({
      keystore,
      storage,
      crypto: new FakeDatabaseKeyCrypto(generatedDatabaseKey()),
    });

    expect(key).toBe(earlierKey);
  });

  it("should read a stored key without writing it again when the keystore didn't rotate", async () => {
    const earlierKey = generatedDatabaseKey();
    const keystore = new FakeKeystore();
    const storage = new FakeDatabaseKeyStorage({
      backend: keystore.backend(),
      encryptedKey: await keystore.encrypt(earlierKey),
    });

    const key = await loadDatabaseKey({
      keystore,
      storage,
      crypto: new FakeDatabaseKeyCrypto(generatedDatabaseKey()),
    });

    expect(key).toBe(earlierKey);
    expect(storage.writes).toBe(0);
  });

  it("should start over with a new key when an abrupt close lost the keystore's key before any database", async () => {
    const newKey = generatedDatabaseKey();
    const storage = new FakeDatabaseKeyStorage({
      backend: "gnome_libsecret",
      encryptedKey: randomBytes(48),
    });

    const key = await loadDatabaseKey({
      keystore: new FakeKeystore(),
      storage,
      crypto: new FakeDatabaseKeyCrypto(newKey),
    });

    expect(key).toBe(newKey);
    expect(storage.writes).toBe(1);
  });

  it("should not replace an unreadable key once a database depends on it", async () => {
    const storage = new FakeDatabaseKeyStorage(
      { backend: "kwallet6", encryptedKey: randomBytes(32) },
      true,
    );

    const outcome = await loadDatabaseKey({
      keystore: new FakeKeystore({ backend: "kwallet6" }),
      storage,
      crypto: new FakeDatabaseKeyCrypto(generatedDatabaseKey()),
    });

    expect(outcome).toBeInstanceOf(DatabaseKeyUnreadableError);
    expect(storage.writes).toBe(0);
  });

  it("should not create a key next to a database whose key is gone", async () => {
    const storage = new FakeDatabaseKeyStorage(undefined, true);

    const outcome = await loadDatabaseKey({
      keystore: new FakeKeystore(),
      storage,
      crypto: new FakeDatabaseKeyCrypto(generatedDatabaseKey()),
    });

    expect(outcome).toBeInstanceOf(DatabaseKeyMissingError);
    expect(storage.writes).toBe(0);
  });

  it("should name both keystores when another one sealed the stored key", async () => {
    const otherDesktopKeystore = new FakeKeystore({ backend: "kwallet6" });
    const storage = new FakeDatabaseKeyStorage({
      backend: otherDesktopKeystore.backend(),
      encryptedKey: await otherDesktopKeystore.encrypt(generatedDatabaseKey()),
    });

    const outcome = await loadDatabaseKey({
      keystore: new FakeKeystore({ backend: "gnome_libsecret" }),
      storage,
      crypto: new FakeDatabaseKeyCrypto(generatedDatabaseKey()),
    });

    expect(outcome).toBeInstanceOf(KeystoreChangedError);
    expect(outcome).toMatchObject({
      savedBackend: "kwallet6",
      currentBackend: "gnome_libsecret",
      message: expect.stringMatching(/kwallet6.*gnome_libsecret/),
    });
  });
});
