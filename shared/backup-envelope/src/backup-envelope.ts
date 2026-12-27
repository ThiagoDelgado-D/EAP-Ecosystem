export type BackupReason =
  | { type: "daily" }
  | { type: "before-migrating"; fromSchema: string; toSchema: string }
  | { type: "new-recovery-key" }
  | { type: "by-hand" };

export interface SealedBackupDetails {
  cipher: string;
  nonce: string;
  ciphertext: string;
  tag: string;
}

export interface BackupEnvelope {
  format: number;
  profileId: string;
  recoveryKeyFingerprint: string;
  schemaMigration: string;
  takenAt: string;
  reason: BackupReason;
  databaseChecksum: string;
  details: SealedBackupDetails;
}

export interface BackupEnvelopeFacts {
  profileId: string;
  recoveryKeyFingerprint: string;
  schemaMigration: string;
  takenAt: Date;
  reason: BackupReason;
  databaseChecksum: string;
  details: SealedBackupDetails;
}

export const BACKUP_ENVELOPE_FORMAT = 1;

export class BackupEnvelopeUnreadableError extends Error {
  constructor() {
    super("Cauce couldn't read what this backup says about itself.");
    this.name = "BackupEnvelopeUnreadableError";
  }
}
