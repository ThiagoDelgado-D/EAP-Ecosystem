import {
  BackupEnvelopeUnreadableError,
  readBackupEnvelope,
  type BackupEnvelope,
} from "backup-envelope";
import type { RecoveryKey } from "../../recovery-key/index.js";
import type { BackupFiles } from "./backup-files.port.js";
import type { BackupKeyUnwrapper } from "./backup-key-unwrapper.port.js";
import {
  BackupUnusableError,
  type BackupRecoveryKeyMismatchError,
} from "./restore.errors.js";

export interface RecoverBackupKeyDependencies {
  files: BackupFiles;
  unwrapper: BackupKeyUnwrapper;
}

export interface RecoverBackupKeyInput {
  backup: string;
  recoveryKey: RecoveryKey;
}

export interface RecoveredBackup {
  envelope: BackupEnvelope;
  databaseKey: string;
}

export type RecoverBackupKeyError =
  BackupRecoveryKeyMismatchError | BackupUnusableError;

const jsonIn = (text: string): unknown => {
  try {
    return JSON.parse(text);
  } catch {
    return undefined;
  }
};

export const recoverBackupKey = (
  { files, unwrapper }: RecoverBackupKeyDependencies,
  { backup, recoveryKey }: RecoverBackupKeyInput,
): RecoveredBackup | RecoverBackupKeyError => {
  const envelopeText = files.readEnvelope(backup);
  if (envelopeText === undefined) return new BackupUnusableError();
  const envelope = readBackupEnvelope(envelopeText);
  if (envelope instanceof BackupEnvelopeUnreadableError) {
    return new BackupUnusableError();
  }

  const wrappedKeyText = files.readWrappedKey(backup);
  if (wrappedKeyText === undefined) return new BackupUnusableError();
  const wrappedKey = jsonIn(wrappedKeyText);

  const fingerprint = unwrapper.fingerprintOf(wrappedKey);
  if (fingerprint instanceof BackupUnusableError) return fingerprint;
  if (fingerprint !== envelope.recoveryKeyFingerprint) {
    return new BackupUnusableError();
  }

  const databaseKey = unwrapper.unwrap(
    wrappedKey,
    recoveryKey,
    envelope.profileId,
  );
  if (databaseKey instanceof Error) return databaseKey;

  return { envelope, databaseKey };
};
