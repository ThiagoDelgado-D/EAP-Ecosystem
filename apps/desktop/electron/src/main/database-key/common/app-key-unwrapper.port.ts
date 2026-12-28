import type { RecoveryKey } from "../../recovery-key/index.js";
import type {
  RecoveryKeyRejectedError,
  UnlockUnavailableError,
} from "./database-key.errors.js";

export interface AppKeyUnwrapper {
  unwrap(
    recoveryKey: RecoveryKey,
  ): string | RecoveryKeyRejectedError | UnlockUnavailableError;
}
