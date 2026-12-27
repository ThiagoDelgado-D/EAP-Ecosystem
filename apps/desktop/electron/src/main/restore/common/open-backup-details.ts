import {
  BACKUP_DETAILS_CIPHER,
  backupDetailsAssociatedData,
  BackupDetailsUnreadableError,
  readBackupDetails,
  type BackupDetails,
  type BackupEnvelope,
} from "backup-envelope";
import type { BackupDetailsCrypto } from "./backup-details-crypto.port.js";

export interface OpenBackupDetailsDependencies {
  crypto: BackupDetailsCrypto;
}

export interface OpenBackupDetailsInput {
  envelope: BackupEnvelope;
  databaseKey: string;
}

export const openBackupDetails = (
  { crypto }: OpenBackupDetailsDependencies,
  { envelope, databaseKey }: OpenBackupDetailsInput,
): BackupDetails | BackupDetailsUnreadableError => {
  if (envelope.details.cipher !== BACKUP_DETAILS_CIPHER) {
    return new BackupDetailsUnreadableError();
  }

  const plaintext = crypto.open(
    envelope.details,
    databaseKey,
    backupDetailsAssociatedData(envelope.profileId),
  );
  if (plaintext === undefined) return new BackupDetailsUnreadableError();

  return readBackupDetails(plaintext);
};
