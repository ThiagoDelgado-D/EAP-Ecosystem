import type { DecryptedSecret, Keystore } from "../../keystore/index.js";
import type { DatabaseKeyCrypto } from "./database-key-crypto.port.js";
import {
  DatabaseKeyMissingError,
  DatabaseKeyUnreadableError,
  KeystoreChangedError,
  KeystoreUnavailableError,
} from "./database-key.errors.js";
import { isDatabaseKey } from "./database-key-format.js";
import type { DatabaseKeyStorage } from "./database-key-storage.port.js";

export interface LoadDatabaseKeyDependencies {
  keystore: Keystore;
  storage: DatabaseKeyStorage;
  crypto: DatabaseKeyCrypto;
}

const UNPROTECTED_BACKENDS = new Set(["basic_text", "unknown"]);

const isProtected = async (keystore: Keystore): Promise<boolean> =>
  !UNPROTECTED_BACKENDS.has(keystore.backend()) &&
  (await keystore.isAvailable());

const decryptKey = async (
  keystore: Keystore,
  encrypted: Uint8Array,
): Promise<DecryptedSecret | undefined> => {
  try {
    return await keystore.decrypt(encrypted);
  } catch {
    return undefined;
  }
};

const storeDatabaseKey = async (
  { keystore, storage }: LoadDatabaseKeyDependencies,
  key: string,
): Promise<void> => {
  const encrypted = await keystore.encrypt(key);
  if (!keystore.protects(encrypted)) throw new KeystoreUnavailableError();

  storage.writeStoredKey({
    backend: keystore.backend(),
    encryptedKey: encrypted,
  });
};

const readDatabaseKey = async (
  dependencies: LoadDatabaseKeyDependencies,
): Promise<string> => {
  const { keystore, storage } = dependencies;
  const stored = storage.readStoredKey();
  if (!stored) throw new DatabaseKeyUnreadableError();

  if (stored.backend !== keystore.backend()) {
    throw new KeystoreChangedError(stored.backend, keystore.backend());
  }

  if (!keystore.protects(stored.encryptedKey)) {
    throw new DatabaseKeyUnreadableError();
  }

  const decrypted = await decryptKey(keystore, stored.encryptedKey);
  if (!decrypted || !isDatabaseKey(decrypted.secret)) {
    throw new DatabaseKeyUnreadableError();
  }

  if (decrypted.shouldReEncrypt) {
    await storeDatabaseKey(dependencies, decrypted.secret);
  }

  return decrypted.secret;
};

const createDatabaseKey = async (
  dependencies: LoadDatabaseKeyDependencies,
): Promise<string> => {
  const key = dependencies.crypto.generateKey();
  await storeDatabaseKey(dependencies, key);
  return key;
};

export const loadDatabaseKey = async (
  dependencies: LoadDatabaseKeyDependencies,
): Promise<string> => {
  const { keystore, storage } = dependencies;
  if (!(await isProtected(keystore))) throw new KeystoreUnavailableError();

  if (storage.hasStoredKey()) return readDatabaseKey(dependencies);

  if (storage.hasDatabase()) throw new DatabaseKeyMissingError();

  return createDatabaseKey(dependencies);
};
