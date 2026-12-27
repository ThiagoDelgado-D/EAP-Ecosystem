import {
  RecoveryKeyMismatchError,
  WrappedKeyUnreadableError,
} from "./recovery-key.errors.js";
import type { RecoveryKeyCrypto } from "./recovery-key-crypto.port.js";
import type { RecoveryKey, WrappedDatabaseKey } from "./recovery-key.types.js";
import { wrappedKeyAssociatedData } from "./wrapped-key-format.js";

export interface UnwrapDatabaseKeyDependencies {
  crypto: RecoveryKeyCrypto;
}

export interface UnwrapDatabaseKeyInput {
  wrapped: WrappedDatabaseKey;
  recoveryKey: RecoveryKey;
  profileId: string;
}

export type UnwrapDatabaseKeyError =
  | RecoveryKeyMismatchError
  | WrappedKeyUnreadableError;

export const unwrapDatabaseKey = (
  { crypto }: UnwrapDatabaseKeyDependencies,
  { wrapped, recoveryKey, profileId }: UnwrapDatabaseKeyInput,
): string | UnwrapDatabaseKeyError => {
  if (wrapped.fingerprint !== crypto.fingerprint(recoveryKey.secret)) {
    return new RecoveryKeyMismatchError();
  }

  const databaseKey = crypto.open(
    wrapped,
    recoveryKey.secret,
    wrappedKeyAssociatedData(profileId),
  );
  if (!databaseKey) return new WrappedKeyUnreadableError();

  return databaseKey;
};
