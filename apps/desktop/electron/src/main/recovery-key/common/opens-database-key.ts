import type { RecoveryKeyCrypto } from "./recovery-key-crypto.port.js";
import type { RecoveryKeyStorage } from "./recovery-key-storage.port.js";
import type { RecoveryKey } from "./recovery-key.types.js";
import { unwrapDatabaseKey } from "./unwrap-database-key.js";
import { wrappedDatabaseKeyFrom } from "./wrapped-key-format.js";

export interface OpensDatabaseKeyDependencies {
  storage: RecoveryKeyStorage;
  crypto: RecoveryKeyCrypto;
}

export interface OpensDatabaseKeyInput {
  recoveryKey: RecoveryKey;
  databaseKey: string;
  profileId: string;
}

export const opensDatabaseKey = (
  { storage, crypto }: OpensDatabaseKeyDependencies,
  { recoveryKey, databaseKey, profileId }: OpensDatabaseKeyInput,
): boolean => {
  const wrapped = wrappedDatabaseKeyFrom(storage.readWrappedKey());
  if (wrapped instanceof Error) return false;

  const opened = unwrapDatabaseKey(
    { crypto },
    { wrapped, recoveryKey, profileId },
  );
  return opened === databaseKey;
};
