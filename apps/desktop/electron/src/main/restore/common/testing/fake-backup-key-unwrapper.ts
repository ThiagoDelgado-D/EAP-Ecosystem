import type { RecoveryKey } from "../../../recovery-key/index.js";
import type { BackupKeyUnwrapper } from "../backup-key-unwrapper.port.js";
import {
  BackupRecoveryKeyMismatchError,
  BackupUnusableError,
} from "../restore.errors.js";

interface FakeWrappedKey {
  fingerprint: string;
  profileId: string;
  databaseKey: string;
}

export const fakeFingerprintOf = (recoveryKey: RecoveryKey): string =>
  `fingerprint:${Buffer.from(recoveryKey.secret).toString("hex")}`;

export const fakeWrappedKey = (
  databaseKey: string,
  recoveryKey: RecoveryKey,
  profileId: string,
): string =>
  JSON.stringify({
    fingerprint: fakeFingerprintOf(recoveryKey),
    profileId,
    databaseKey,
  });

const isFakeWrappedKey = (value: unknown): value is FakeWrappedKey =>
  typeof value === "object" &&
  value !== null &&
  typeof (value as FakeWrappedKey).fingerprint === "string" &&
  typeof (value as FakeWrappedKey).profileId === "string" &&
  typeof (value as FakeWrappedKey).databaseKey === "string";

export class FakeBackupKeyUnwrapper implements BackupKeyUnwrapper {
  fingerprintOf(wrappedKey: unknown): string | BackupUnusableError {
    if (!isFakeWrappedKey(wrappedKey)) return new BackupUnusableError();
    return wrappedKey.fingerprint;
  }

  unwrap(
    wrappedKey: unknown,
    recoveryKey: RecoveryKey,
    profileId: string,
  ): string | BackupRecoveryKeyMismatchError | BackupUnusableError {
    if (!isFakeWrappedKey(wrappedKey)) return new BackupUnusableError();
    if (wrappedKey.fingerprint !== fakeFingerprintOf(recoveryKey)) {
      return new BackupRecoveryKeyMismatchError();
    }
    if (wrappedKey.profileId !== profileId) return new BackupUnusableError();
    return wrappedKey.databaseKey;
  }
}
