import type { RecoveryKey } from "../../recovery-key/index.js";
import type {
  BackupRecoveryKeyMismatchError,
  BackupUnusableError,
} from "./restore.errors.js";

export interface BackupKeyUnwrapper {
  fingerprintOf(wrappedKey: unknown): string | BackupUnusableError;
  unwrap(
    wrappedKey: unknown,
    recoveryKey: RecoveryKey,
    profileId: string,
  ): string | BackupRecoveryKeyMismatchError | BackupUnusableError;
}
