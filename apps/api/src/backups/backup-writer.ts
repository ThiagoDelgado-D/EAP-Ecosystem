import {
  chmodSync,
  copyFileSync,
  existsSync,
  mkdirSync,
  readFileSync,
  renameSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { join } from "node:path";
import type EncryptedSqlite from "better-sqlite3-multiple-ciphers";
import { copyEncryptedDatabase } from "./backup-copy.js";
import { sealBackupDetails, type BackupDetails } from "./backup-details.js";
import {
  buildBackupEnvelope,
  checksumOf,
  type BackupEnvelope,
  type BackupReason,
} from "./backup-envelope.js";

export interface BackupRequest {
  database: EncryptedSqlite.Database;
  databaseKey: string;
  wrappedKeyFile: string;
  folder: string;
  profileId: string;
  schemaMigration: string;
  reason: BackupReason;
  details: BackupDetails;
  takenAt: Date;
}

export interface WrittenBackup {
  path: string;
  envelope: BackupEnvelope;
}

export class BackupFolderMissingError extends Error {
  constructor(readonly folder: string) {
    super(`Cauce couldn't find the backup folder ${folder}.`);
    this.name = "BackupFolderMissingError";
  }
}

export class WrappedKeyFileUnreadableError extends Error {
  constructor() {
    super("Cauce couldn't read the database key the recovery key protects.");
    this.name = "WrappedKeyFileUnreadableError";
  }
}

export const BACKUP_FILES = {
  database: "database.db",
  wrappedKey: "wrapped-database-key.json",
  envelope: "envelope.json",
};

const PRIVATE_FOLDER = 0o700;
const PRIVATE_FILE = 0o600;

export const BACKUP_NAME_PREFIX = "cauce-backup-";
export const IN_PROGRESS_SUFFIX = ".partial";

export const backupName = (takenAt: Date): string =>
  `${BACKUP_NAME_PREFIX}${takenAt.toISOString().replaceAll(":", "-")}`;

const recoveryKeyFingerprintIn = (wrappedKeyFile: string): string => {
  let wrapped: { fingerprint?: unknown } | null;
  try {
    wrapped = JSON.parse(readFileSync(wrappedKeyFile, "utf8")) as {
      fingerprint?: unknown;
    } | null;
  } catch {
    throw new WrappedKeyFileUnreadableError();
  }
  if (typeof wrapped?.fingerprint !== "string") {
    throw new WrappedKeyFileUnreadableError();
  }
  return wrapped.fingerprint;
};

const fillBackup = async (
  request: BackupRequest,
  inProgress: string,
): Promise<BackupEnvelope> => {
  const recoveryKeyFingerprint = recoveryKeyFingerprintIn(
    request.wrappedKeyFile,
  );
  copyFileSync(
    request.wrappedKeyFile,
    join(inProgress, BACKUP_FILES.wrappedKey),
  );

  const databaseCopy = join(inProgress, BACKUP_FILES.database);
  copyEncryptedDatabase(request.database, databaseCopy, request.databaseKey);
  chmodSync(databaseCopy, PRIVATE_FILE);

  const envelope = buildBackupEnvelope({
    profileId: request.profileId,
    recoveryKeyFingerprint,
    schemaMigration: request.schemaMigration,
    takenAt: request.takenAt,
    reason: request.reason,
    databaseChecksum: await checksumOf(databaseCopy),
    details: sealBackupDetails(
      request.details,
      request.databaseKey,
      request.profileId,
    ),
  });
  writeFileSync(
    join(inProgress, BACKUP_FILES.envelope),
    JSON.stringify(envelope, null, 2),
    { mode: PRIVATE_FILE },
  );
  return envelope;
};

export const writeBackup = async (
  request: BackupRequest,
): Promise<WrittenBackup> => {
  if (!existsSync(request.folder)) {
    throw new BackupFolderMissingError(request.folder);
  }

  const name = backupName(request.takenAt);
  const inProgress = join(request.folder, `.${name}${IN_PROGRESS_SUFFIX}`);
  const path = join(request.folder, name);
  mkdirSync(inProgress, { mode: PRIVATE_FOLDER });

  try {
    const envelope = await fillBackup(request, inProgress);
    renameSync(inProgress, path);
    return { path, envelope };
  } catch (error) {
    rmSync(inProgress, { recursive: true, force: true });
    throw error;
  }
};
