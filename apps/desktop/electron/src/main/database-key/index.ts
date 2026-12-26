import type { ShellSecrets } from "desktop-channel";
import { nodeDatabaseKeyCrypto } from "./adapters/node-database-key-crypto.js";
import { deriveShellSecrets as deriveShellSecretsWith } from "./common/derive-shell-secrets.js";

export {
  DatabaseKeyMissingError,
  DatabaseKeyUnreadableError,
  KeystoreChangedError,
  KeystoreTimeoutError,
  KeystoreUnavailableError,
  type DatabaseKeyError,
} from "./common/database-key.errors.js";
export { isDatabaseKey } from "./common/database-key-format.js";

export const deriveShellSecrets = (databaseKey: string): ShellSecrets =>
  deriveShellSecretsWith({ crypto: nodeDatabaseKeyCrypto }, databaseKey);
