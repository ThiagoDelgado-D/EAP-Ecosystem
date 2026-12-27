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

export const buildBackupEnvelope = (
  facts: BackupEnvelopeFacts,
): BackupEnvelope => ({
  format: BACKUP_ENVELOPE_FORMAT,
  profileId: facts.profileId,
  recoveryKeyFingerprint: facts.recoveryKeyFingerprint,
  schemaMigration: facts.schemaMigration,
  takenAt: facts.takenAt.toISOString(),
  reason: facts.reason,
  databaseChecksum: facts.databaseChecksum,
  details: facts.details,
});

const CHECKSUM_PATTERN = /^[0-9a-f]{64}$/;
const REASON_TYPES = new Set([
  "daily",
  "before-migrating",
  "new-recovery-key",
  "by-hand",
]);

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null;

const isText = (value: unknown): value is string =>
  typeof value === "string" && value.length > 0;

const isReason = (value: unknown): value is BackupReason => {
  if (!isRecord(value) || !REASON_TYPES.has(value.type as string)) {
    return false;
  }
  if (value.type !== "before-migrating") return true;
  return isText(value.fromSchema) && isText(value.toSchema);
};

const isSealedDetails = (value: unknown): value is SealedBackupDetails =>
  isRecord(value) &&
  isText(value.cipher) &&
  isText(value.nonce) &&
  isText(value.ciphertext) &&
  isText(value.tag);

export const readBackupEnvelope = (
  json: string,
): BackupEnvelope | BackupEnvelopeUnreadableError => {
  let value: unknown;
  try {
    value = JSON.parse(json);
  } catch {
    return new BackupEnvelopeUnreadableError();
  }

  const isEnvelope =
    isRecord(value) &&
    value.format === BACKUP_ENVELOPE_FORMAT &&
    isText(value.profileId) &&
    isText(value.recoveryKeyFingerprint) &&
    isText(value.schemaMigration) &&
    isText(value.takenAt) &&
    !Number.isNaN(Date.parse(value.takenAt)) &&
    isReason(value.reason) &&
    typeof value.databaseChecksum === "string" &&
    CHECKSUM_PATTERN.test(value.databaseChecksum) &&
    isSealedDetails(value.details);
  if (!isEnvelope) return new BackupEnvelopeUnreadableError();

  return value as unknown as BackupEnvelope;
};
