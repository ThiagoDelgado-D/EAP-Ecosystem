import { readFileSync } from "node:fs";
import { writePrivateFile } from "../private-files/index.js";
import { nodeRecoveryKeyCrypto } from "./adapters/node-recovery-key-crypto.js";
import type {
  RecoveryKey,
  WrappedDatabaseKey,
} from "./common/recovery-key.types.js";
import {
  RecoveryKeyMismatchError,
  WrappedKeyUnreadableError,
} from "./common/recovery-key.errors.js";
import { recoveryKeyFrom } from "./common/recovery-key-words.js";
import {
  CIPHER,
  KEY_DERIVATION,
  WRAPPED_KEY_FORMAT,
  wrappedDatabaseKeyFrom,
} from "./common/wrapped-key-format.js";

export type {
  RecoveryKey,
  WrappedDatabaseKey,
} from "./common/recovery-key.types.js";
export {
  RecoveryKeyMismatchError,
  WrappedKeyUnreadableError,
} from "./common/recovery-key.errors.js";
export {
  readRecoveryKey,
  recoveryKeyFrom,
} from "./common/recovery-key-words.js";

export const generateRecoveryKey = (): RecoveryKey =>
  recoveryKeyFrom(nodeRecoveryKeyCrypto.generateSecret());

export const recoveryKeyFingerprint = (recoveryKey: RecoveryKey): string =>
  nodeRecoveryKeyCrypto.fingerprint(recoveryKey.secret);

const associatedData = (profileId: string): string =>
  JSON.stringify({ format: WRAPPED_KEY_FORMAT, profileId });

export const wrapDatabaseKey = (
  databaseKey: string,
  recoveryKey: RecoveryKey,
  profileId: string,
): WrappedDatabaseKey => {
  const sealed = nodeRecoveryKeyCrypto.seal(
    databaseKey,
    recoveryKey.secret,
    associatedData(profileId),
  );

  return {
    format: WRAPPED_KEY_FORMAT,
    keyDerivation: KEY_DERIVATION,
    cipher: CIPHER,
    fingerprint: recoveryKeyFingerprint(recoveryKey),
    salt: sealed.salt,
    nonce: sealed.nonce,
    ciphertext: sealed.ciphertext,
    tag: sealed.tag,
  };
};

export const unwrapDatabaseKey = (
  wrapped: WrappedDatabaseKey,
  recoveryKey: RecoveryKey,
  profileId: string,
): string => {
  if (wrapped.fingerprint !== recoveryKeyFingerprint(recoveryKey)) {
    throw new RecoveryKeyMismatchError();
  }

  const databaseKey = nodeRecoveryKeyCrypto.open(
    wrapped,
    recoveryKey.secret,
    associatedData(profileId),
  );
  if (!databaseKey) throw new WrappedKeyUnreadableError();

  return databaseKey;
};

export const writeWrappedDatabaseKey = (
  file: string,
  wrapped: WrappedDatabaseKey,
): void => writePrivateFile(file, JSON.stringify(wrapped));

export const readWrappedDatabaseKey = (file: string): WrappedDatabaseKey => {
  let contents: unknown;
  try {
    contents = JSON.parse(readFileSync(file, "utf8"));
  } catch {
    throw new WrappedKeyUnreadableError();
  }
  const wrapped = wrappedDatabaseKeyFrom(contents);
  if (wrapped instanceof WrappedKeyUnreadableError) throw wrapped;
  return wrapped;
};
