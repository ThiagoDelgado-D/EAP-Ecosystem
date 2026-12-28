import type { Keystore } from "../../keystore/index.js";
import { KeystoreUnavailableError } from "./database-key.errors.js";
import type { DatabaseKeyStorage } from "./database-key-storage.port.js";

export interface StoreDatabaseKeyDependencies {
  keystore: Keystore;
  storage: DatabaseKeyStorage;
}

export const storeDatabaseKey = async (
  { keystore, storage }: StoreDatabaseKeyDependencies,
  key: string,
): Promise<void | KeystoreUnavailableError> => {
  const encrypted = await keystore.encrypt(key);
  if (!keystore.protects(encrypted)) return new KeystoreUnavailableError();

  storage.writeStoredKey({
    backend: keystore.backend(),
    encryptedKey: encrypted,
  });
};
