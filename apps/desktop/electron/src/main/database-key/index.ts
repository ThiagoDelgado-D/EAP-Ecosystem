import type { ShellSecrets } from "desktop-channel";
import type { Keystore } from "../keystore/index.js";
import type { RecoveryKey, RecoveryKeyFiles } from "../recovery-key/index.js";
import {
  KEYSTORE_TIMEOUT_MS,
  withinKeystoreDeadline,
} from "./adapters/keystore-deadline.js";
import { nodeDatabaseKeyCrypto } from "./adapters/node-database-key-crypto.js";
import { recoveryKeyAppUnwrapper } from "./adapters/recovery-key-app-unwrapper.js";
import {
  storedKeyFile,
  type DatabaseKeyLocation,
} from "./adapters/stored-key-file.js";
import { deriveShellSecrets as deriveShellSecretsWith } from "./common/derive-shell-secrets.js";
import type {
  DatabaseKeyError,
  KeystoreTimeoutError,
  KeystoreUnavailableError,
} from "./common/database-key.errors.js";
import { loadDatabaseKey as loadDatabaseKeyWith } from "./common/load-database-key.js";
import { storeDatabaseKey as storeDatabaseKeyWith } from "./common/store-database-key.js";
import {
  unlockDatabaseKey as unlockDatabaseKeyWith,
  type UnlockDatabaseKeyError,
} from "./common/unlock-database-key.js";

export {
  DatabaseKeyMissingError,
  DatabaseKeyUnreadableError,
  KeystoreChangedError,
  KeystoreNotSavedError,
  KeystoreTimeoutError,
  KeystoreUnavailableError,
  RecoveryKeyRejectedError,
  UnlockUnavailableError,
  type DatabaseKeyError,
} from "./common/database-key.errors.js";
export type { UnlockDatabaseKeyError } from "./common/unlock-database-key.js";
export { isDatabaseKey } from "./common/database-key-format.js";
export type { DatabaseKeyLocation } from "./adapters/stored-key-file.js";
export { KEYSTORE_TIMEOUT_MS } from "./adapters/keystore-deadline.js";

export const loadDatabaseKey = (
  keystore: Keystore,
  location: DatabaseKeyLocation,
  timeoutMs = KEYSTORE_TIMEOUT_MS,
): Promise<string | DatabaseKeyError> =>
  withinKeystoreDeadline(
    loadDatabaseKeyWith({
      keystore,
      storage: storedKeyFile(location),
      crypto: nodeDatabaseKeyCrypto,
    }),
    timeoutMs,
  );

export const deriveShellSecrets = (databaseKey: string): ShellSecrets =>
  deriveShellSecretsWith({ crypto: nodeDatabaseKeyCrypto }, databaseKey);

export const storeDatabaseKey = (
  keystore: Keystore,
  location: DatabaseKeyLocation,
  databaseKey: string,
  timeoutMs = KEYSTORE_TIMEOUT_MS,
): Promise<void | KeystoreUnavailableError | KeystoreTimeoutError> =>
  withinKeystoreDeadline(
    storeDatabaseKeyWith(
      { keystore, storage: storedKeyFile(location) },
      databaseKey,
    ),
    timeoutMs,
  );

export const unlockDatabaseKey = (
  keystore: Keystore,
  location: DatabaseKeyLocation,
  recoveryKeyFiles: RecoveryKeyFiles,
  recoveryKey: RecoveryKey,
  timeoutMs = KEYSTORE_TIMEOUT_MS,
): Promise<string | UnlockDatabaseKeyError | KeystoreTimeoutError> =>
  withinKeystoreDeadline(
    unlockDatabaseKeyWith(
      {
        unwrapper: recoveryKeyAppUnwrapper(recoveryKeyFiles),
        keystore,
        storage: storedKeyFile(location),
      },
      recoveryKey,
    ),
    timeoutMs,
  );

export { FakeDatabaseKeyCrypto } from "./common/testing/fake-database-key-crypto.js";
export { FakeDatabaseKeyStorage } from "./common/testing/fake-database-key-storage.js";
