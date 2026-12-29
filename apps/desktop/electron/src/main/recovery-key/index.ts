import type { Keystore } from "../keystore/index.js";
import {
  recoveryKeyFiles,
  type RecoveryKeyFiles,
} from "./adapters/recovery-key-files.js";
import { nodeRecoveryKeyCrypto } from "./adapters/node-recovery-key-crypto.js";
import { confirmRecoveryKey as confirmRecoveryKeyWith } from "./common/confirm-recovery-key.js";
import { opensDatabaseKey as opensDatabaseKeyWith } from "./common/opens-database-key.js";
import { prepareRecoveryKey as prepareRecoveryKeyWith } from "./common/prepare-recovery-key.js";
import type { RecoveryKeyUnprotectedError } from "./common/recovery-key.errors.js";
import { replaceRecoveryKey as replaceRecoveryKeyWith } from "./common/replace-recovery-key.js";
import {
  unwrapAppDatabaseKey as unwrapAppDatabaseKeyWith,
  type UnwrapAppDatabaseKeyError,
} from "./common/unwrap-app-database-key.js";
import {
  unwrapDatabaseKey as unwrapDatabaseKeyWith,
  type UnwrapDatabaseKeyError,
} from "./common/unwrap-database-key.js";
import type {
  RecoveryKey,
  RecoveryKeyState,
  WrappedDatabaseKey,
} from "./common/recovery-key.types.js";
import { recoveryKeyFrom } from "./common/recovery-key-words.js";

export { readRecoveryKey } from "./common/recovery-key-words.js";
export {
  LocalProfileUnknownError,
  RecoveryKeyMismatchError,
  RecoveryKeyUnprotectedError,
  WrappedKeyUnreadableError,
} from "./common/recovery-key.errors.js";
export { wrappedDatabaseKeyFrom as readWrappedDatabaseKey } from "./common/wrapped-key-format.js";
export {
  LOCAL_PROFILE_FILE,
  type RecoveryKeyFiles,
} from "./adapters/recovery-key-files.js";
export type { UnwrapAppDatabaseKeyError } from "./common/unwrap-app-database-key.js";
export type { UnwrapDatabaseKeyError } from "./common/unwrap-database-key.js";
export type {
  RecoveryKey,
  RecoveryKeyState,
  WrappedDatabaseKey,
} from "./common/recovery-key.types.js";

export const generateRecoveryKey = (): RecoveryKey =>
  recoveryKeyFrom(nodeRecoveryKeyCrypto.generateSecret());

export const opensDatabaseKey = (
  files: RecoveryKeyFiles,
  recoveryKey: RecoveryKey,
  databaseKey: string,
  profileId: string,
): boolean =>
  opensDatabaseKeyWith(
    { storage: recoveryKeyFiles(files), crypto: nodeRecoveryKeyCrypto },
    { recoveryKey, databaseKey, profileId },
  );

export const prepareRecoveryKey = (
  keystore: Keystore,
  files: RecoveryKeyFiles,
  databaseKey: string,
  profileId: string,
): Promise<RecoveryKeyState | RecoveryKeyUnprotectedError> =>
  prepareRecoveryKeyWith(
    {
      keystore,
      storage: recoveryKeyFiles(files),
      crypto: nodeRecoveryKeyCrypto,
    },
    { databaseKey, profileId },
  );

export const confirmRecoveryKey = (files: RecoveryKeyFiles): void =>
  confirmRecoveryKeyWith({ storage: recoveryKeyFiles(files) });

export const replaceRecoveryKey = (
  files: RecoveryKeyFiles,
  databaseKey: string,
  profileId: string,
  recoveryKey: RecoveryKey,
): void =>
  replaceRecoveryKeyWith(
    { storage: recoveryKeyFiles(files), crypto: nodeRecoveryKeyCrypto },
    { databaseKey, profileId, recoveryKey },
  );

export const unwrapDatabaseKey = (
  wrapped: WrappedDatabaseKey,
  recoveryKey: RecoveryKey,
  profileId: string,
): string | UnwrapDatabaseKeyError =>
  unwrapDatabaseKeyWith(
    { crypto: nodeRecoveryKeyCrypto },
    { wrapped, recoveryKey, profileId },
  );

export const unwrapAppDatabaseKey = (
  files: RecoveryKeyFiles,
  recoveryKey: RecoveryKey,
): string | UnwrapAppDatabaseKeyError =>
  unwrapAppDatabaseKeyWith(
    { storage: recoveryKeyFiles(files), crypto: nodeRecoveryKeyCrypto },
    recoveryKey,
  );

export { writeLocalProfile as recordLocalProfile } from "./adapters/recovery-key-files.js";

export const readLocalProfile = (files: RecoveryKeyFiles): string | undefined =>
  recoveryKeyFiles(files).readProfileId();

export { FakeRecoveryKeyCrypto } from "./common/testing/fake-recovery-key-crypto.js";
export { FakeRecoveryKeyStorage } from "./common/testing/fake-recovery-key-storage.js";
