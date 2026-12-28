import {
  LocalProfileUnknownError,
  WrappedKeyUnreadableError,
} from "./recovery-key.errors.js";
import type { RecoveryKeyCrypto } from "./recovery-key-crypto.port.js";
import type { RecoveryKeyStorage } from "./recovery-key-storage.port.js";
import type { RecoveryKey } from "./recovery-key.types.js";
import {
  unwrapDatabaseKey,
  type UnwrapDatabaseKeyError,
} from "./unwrap-database-key.js";
import { wrappedDatabaseKeyFrom } from "./wrapped-key-format.js";

export interface UnwrapAppDatabaseKeyDependencies {
  storage: RecoveryKeyStorage;
  crypto: RecoveryKeyCrypto;
}

export type UnwrapAppDatabaseKeyError =
  UnwrapDatabaseKeyError | LocalProfileUnknownError;

export const unwrapAppDatabaseKey = (
  { storage, crypto }: UnwrapAppDatabaseKeyDependencies,
  recoveryKey: RecoveryKey,
): string | UnwrapAppDatabaseKeyError => {
  const wrapped = wrappedDatabaseKeyFrom(storage.readWrappedKey());
  if (wrapped instanceof WrappedKeyUnreadableError) return wrapped;

  const profileId = storage.readProfileId();
  if (profileId === undefined) return new LocalProfileUnknownError();

  return unwrapDatabaseKey({ crypto }, { wrapped, recoveryKey, profileId });
};
