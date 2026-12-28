import type { RecoveryKeyCrypto } from "./recovery-key-crypto.port.js";
import type { RecoveryKeyStorage } from "./recovery-key-storage.port.js";
import type { RecoveryKey } from "./recovery-key.types.js";
import { wrapDatabaseKey } from "./wrap-database-key.js";

export interface ReplaceRecoveryKeyDependencies {
  storage: RecoveryKeyStorage;
  crypto: RecoveryKeyCrypto;
}

export interface ReplaceRecoveryKeyInput {
  databaseKey: string;
  profileId: string;
  recoveryKey: RecoveryKey;
}

export const replaceRecoveryKey = (
  { storage, crypto }: ReplaceRecoveryKeyDependencies,
  { databaseKey, profileId, recoveryKey }: ReplaceRecoveryKeyInput,
): void => {
  storage.writeWrappedKey(
    wrapDatabaseKey({ crypto }, { databaseKey, recoveryKey, profileId }),
  );
  storage.writeProfileId(profileId);
  storage.removePendingKey();
};
