import {
  RecoveryKeyMismatchError,
  unwrapAppDatabaseKey,
  type RecoveryKeyFiles,
} from "../../recovery-key/index.js";
import type { AppKeyUnwrapper } from "../common/app-key-unwrapper.port.js";
import {
  RecoveryKeyRejectedError,
  UnlockUnavailableError,
} from "../common/database-key.errors.js";

export const recoveryKeyAppUnwrapper = (
  files: RecoveryKeyFiles,
): AppKeyUnwrapper => ({
  unwrap: (recoveryKey) => {
    const databaseKey = unwrapAppDatabaseKey(files, recoveryKey);
    if (databaseKey instanceof RecoveryKeyMismatchError) {
      return new RecoveryKeyRejectedError();
    }
    if (databaseKey instanceof Error) return new UnlockUnavailableError();
    return databaseKey;
  },
});
