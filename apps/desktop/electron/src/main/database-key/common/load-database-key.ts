import type { DecryptedSecret, Keystore } from "../../keystore/index.js";
import type { DatabaseKeyCrypto } from "./database-key-crypto.port.js";
import {
  DatabaseKeyMissingError,
  DatabaseKeyUnreadableError,
  KeystoreChangedError,
  KeystoreNotSavedError,
  KeystoreUnavailableError,
  type DatabaseKeyError,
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
): Promise<void | KeystoreUnavailableError> => {
  const encrypted = await keystore.encrypt(key);
  if (!keystore.protects(encrypted)) return new KeystoreUnavailableError();

  storage.writeStoredKey({
    backend: keystore.backend(),
    encryptedKey: encrypted,
  });
};

const readDatabaseKey = async (
  dependencies: LoadDatabaseKeyDependencies,
): Promise<string | DatabaseKeyError> => {
  const { keystore, storage } = dependencies;
  const stored = storage.readStoredKey();
  if (!stored) return new DatabaseKeyUnreadableError();

  if (stored.backend !== keystore.backend()) {
    return new KeystoreChangedError(stored.backend, keystore.backend());
  }

  if (!keystore.protects(stored.encryptedKey)) {
    return new DatabaseKeyUnreadableError();
  }

  const decrypted = await decryptKey(keystore, stored.encryptedKey);
  if (!decrypted || !isDatabaseKey(decrypted.secret)) {
    return new DatabaseKeyUnreadableError();
  }

  if (decrypted.shouldReEncrypt) {
    const reEncrypted = await storeDatabaseKey(dependencies, decrypted.secret);
    if (reEncrypted instanceof KeystoreUnavailableError) return reEncrypted;
  }

  return decrypted.secret;
};

const createDatabaseKey = async (
  dependencies: LoadDatabaseKeyDependencies,
): Promise<string | KeystoreUnavailableError | KeystoreNotSavedError> => {
  const key = dependencies.crypto.generateKey();
  const stored = await storeDatabaseKey(dependencies, key);
  if (stored instanceof KeystoreUnavailableError) return stored;
  if (!(await dependencies.keystore.waitUntilSaved())) {
    return new KeystoreNotSavedError();
  }
  return key;
};

const readOrStartOver = async (
  dependencies: LoadDatabaseKeyDependencies,
): Promise<string | DatabaseKeyError> => {
  const key = await readDatabaseKey(dependencies);
  if (!(key instanceof DatabaseKeyUnreadableError)) return key;
  if (dependencies.storage.hasDatabase()) return key;

  return createDatabaseKey(dependencies);
};

export const loadDatabaseKey = async (
  dependencies: LoadDatabaseKeyDependencies,
): Promise<string | DatabaseKeyError> => {
  const { keystore, storage } = dependencies;
  if (!(await isProtected(keystore))) return new KeystoreUnavailableError();

  if (storage.hasStoredKey()) return readOrStartOver(dependencies);

  if (storage.hasDatabase()) return new DatabaseKeyMissingError();

  return createDatabaseKey(dependencies);
};
