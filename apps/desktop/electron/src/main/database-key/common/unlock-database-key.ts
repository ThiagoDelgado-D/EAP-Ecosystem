import type { Keystore } from "../../keystore/index.js";
import type { RecoveryKey } from "../../recovery-key/index.js";
import type { AppKeyUnwrapper } from "./app-key-unwrapper.port.js";
import {
  KeystoreNotSavedError,
  type KeystoreUnavailableError,
  type RecoveryKeyRejectedError,
  type UnlockUnavailableError,
} from "./database-key.errors.js";
import type { DatabaseKeyStorage } from "./database-key-storage.port.js";
import { storeDatabaseKey } from "./store-database-key.js";

export interface UnlockDatabaseKeyDependencies {
  unwrapper: AppKeyUnwrapper;
  keystore: Keystore;
  storage: DatabaseKeyStorage;
}

export type UnlockDatabaseKeyError =
  | RecoveryKeyRejectedError
  | UnlockUnavailableError
  | KeystoreUnavailableError
  | KeystoreNotSavedError;

export const unlockDatabaseKey = async (
  { unwrapper, keystore, storage }: UnlockDatabaseKeyDependencies,
  recoveryKey: RecoveryKey,
): Promise<string | UnlockDatabaseKeyError> => {
  const databaseKey = unwrapper.unwrap(recoveryKey);
  if (databaseKey instanceof Error) return databaseKey;

  const stored = await storeDatabaseKey({ keystore, storage }, databaseKey);
  if (stored instanceof Error) return stored;
  if (!(await keystore.waitUntilSaved())) return new KeystoreNotSavedError();

  return databaseKey;
};
