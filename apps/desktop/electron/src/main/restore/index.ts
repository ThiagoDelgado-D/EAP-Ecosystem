import type {
  BackupDetails,
  BackupDetailsUnreadableError,
  BackupEnvelope,
} from "backup-envelope";
import type { RecoveryKey } from "../recovery-key/index.js";
import { backupFolderFiles } from "./adapters/backup-folder-files.js";
import { nodeBackupDetailsCrypto } from "./adapters/node-backup-details-crypto.js";
import { recoveryKeyUnwrapper } from "./adapters/recovery-key-unwrapper.js";
import { openBackupDetails as openBackupDetailsWith } from "./common/open-backup-details.js";
import {
  recoverBackupKey as recoverBackupKeyWith,
  type RecoverBackupKeyError,
  type RecoveredBackup,
} from "./common/recover-backup-key.js";

export {
  BackupRecoveryKeyMismatchError,
  BackupUnusableError,
} from "./common/restore.errors.js";
export type {
  RecoverBackupKeyError,
  RecoveredBackup,
} from "./common/recover-backup-key.js";

export const recoverBackupKey = (
  backup: string,
  recoveryKey: RecoveryKey,
): RecoveredBackup | RecoverBackupKeyError =>
  recoverBackupKeyWith(
    { files: backupFolderFiles, unwrapper: recoveryKeyUnwrapper },
    { backup, recoveryKey },
  );

export const openBackupDetails = (
  envelope: BackupEnvelope,
  databaseKey: string,
): BackupDetails | BackupDetailsUnreadableError =>
  openBackupDetailsWith(
    { crypto: nodeBackupDetailsCrypto },
    { envelope, databaseKey },
  );
