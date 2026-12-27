import {
  readWrappedDatabaseKey,
  RecoveryKeyMismatchError,
  unwrapDatabaseKey,
  WrappedKeyUnreadableError,
} from "../../recovery-key/index.js";
import type { BackupKeyUnwrapper } from "../common/backup-key-unwrapper.port.js";
import {
  BackupRecoveryKeyMismatchError,
  BackupUnusableError,
} from "../common/restore.errors.js";

export const recoveryKeyUnwrapper: BackupKeyUnwrapper = {
  fingerprintOf: (wrappedKey) => {
    const wrapped = readWrappedDatabaseKey(wrappedKey);
    if (wrapped instanceof WrappedKeyUnreadableError) {
      return new BackupUnusableError();
    }
    return wrapped.fingerprint;
  },
  unwrap: (wrappedKey, recoveryKey, profileId) => {
    const wrapped = readWrappedDatabaseKey(wrappedKey);
    if (wrapped instanceof WrappedKeyUnreadableError) {
      return new BackupUnusableError();
    }

    const databaseKey = unwrapDatabaseKey(wrapped, recoveryKey, profileId);
    if (databaseKey instanceof RecoveryKeyMismatchError) {
      return new BackupRecoveryKeyMismatchError();
    }
    if (databaseKey instanceof WrappedKeyUnreadableError) {
      return new BackupUnusableError();
    }
    return databaseKey;
  },
};
