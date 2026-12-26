import type { ShellSecrets } from "desktop-channel";
import type { Keystore } from "../keystore/index.js";
import { nodeDatabaseKeyCrypto } from "./adapters/node-database-key-crypto.js";
import {
  storedKeyFile,
  type DatabaseKeyLocation,
} from "./adapters/stored-key-file.js";
import { deriveShellSecrets as deriveShellSecretsWith } from "./common/derive-shell-secrets.js";
import { loadDatabaseKey } from "./common/load-database-key.js";

export {
  DatabaseKeyMissingError,
  DatabaseKeyUnreadableError,
  KeystoreChangedError,
  KeystoreTimeoutError,
  KeystoreUnavailableError,
  type DatabaseKeyError,
} from "./common/database-key.errors.js";
export { isDatabaseKey } from "./common/database-key-format.js";
export type { DatabaseKeyLocation } from "./adapters/stored-key-file.js";

export const readOrCreateDatabaseKey = (
  keystore: Keystore,
  location: DatabaseKeyLocation,
): Promise<string> =>
  loadDatabaseKey({
    keystore,
    storage: storedKeyFile(location),
    crypto: nodeDatabaseKeyCrypto,
  });

export const deriveShellSecrets = (databaseKey: string): ShellSecrets =>
  deriveShellSecretsWith({ crypto: nodeDatabaseKeyCrypto }, databaseKey);
