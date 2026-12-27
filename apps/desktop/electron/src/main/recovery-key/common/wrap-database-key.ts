import type { RecoveryKeyCrypto } from "./recovery-key-crypto.port.js";
import type { RecoveryKey, WrappedDatabaseKey } from "./recovery-key.types.js";
import {
  CIPHER,
  KEY_DERIVATION,
  WRAPPED_KEY_FORMAT,
  wrappedKeyAssociatedData,
} from "./wrapped-key-format.js";

export interface WrapDatabaseKeyDependencies {
  crypto: RecoveryKeyCrypto;
}

export interface WrapDatabaseKeyInput {
  databaseKey: string;
  recoveryKey: RecoveryKey;
  profileId: string;
}

export const wrapDatabaseKey = (
  { crypto }: WrapDatabaseKeyDependencies,
  { databaseKey, recoveryKey, profileId }: WrapDatabaseKeyInput,
): WrappedDatabaseKey => {
  const sealed = crypto.seal(
    databaseKey,
    recoveryKey.secret,
    wrappedKeyAssociatedData(profileId),
  );

  return {
    format: WRAPPED_KEY_FORMAT,
    keyDerivation: KEY_DERIVATION,
    cipher: CIPHER,
    fingerprint: crypto.fingerprint(recoveryKey.secret),
    salt: sealed.salt,
    nonce: sealed.nonce,
    ciphertext: sealed.ciphertext,
    tag: sealed.tag,
  };
};
