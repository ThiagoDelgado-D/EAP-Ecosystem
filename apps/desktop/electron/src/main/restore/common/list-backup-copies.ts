import {
  BackupEnvelopeUnreadableError,
  readBackupEnvelope,
  type BackupEnvelope,
  type BackupReason,
} from "backup-envelope";
import type { BackupFiles } from "./backup-files.port.js";
import { backupSchemaOf, type BackupSchema } from "./backup-schema.js";
import type { KnownSchemaMigrations } from "./known-schema-migrations.port.js";
import { RestoreUnavailableError } from "./restore.errors.js";

export interface ReadableBackupCopy {
  backup: string;
  readable: true;
  profileId: string;
  takenAt: string;
  reason: BackupReason;
  schema: BackupSchema;
}

export interface UnreadableBackupCopy {
  backup: string;
  readable: false;
}

export type BackupCopy = ReadableBackupCopy | UnreadableBackupCopy;

export interface ListBackupCopiesDependencies {
  files: BackupFiles;
  knownMigrations: KnownSchemaMigrations;
}

export interface ListBackupCopiesInput {
  folder: string;
}

const envelopeOf = (
  files: BackupFiles,
  backup: string,
): BackupEnvelope | undefined => {
  const envelopeText = files.readEnvelope(backup);
  if (envelopeText === undefined) return undefined;

  const envelope = readBackupEnvelope(envelopeText);
  if (envelope instanceof BackupEnvelopeUnreadableError) return undefined;
  return envelope;
};

const copyOf = (
  files: BackupFiles,
  knownMigrations: readonly string[],
  backup: string,
): BackupCopy => {
  const envelope = envelopeOf(files, backup);
  if (!envelope) return { backup, readable: false };

  return {
    backup,
    readable: true,
    profileId: envelope.profileId,
    takenAt: envelope.takenAt,
    reason: envelope.reason,
    schema: backupSchemaOf(envelope.schemaMigration, knownMigrations),
  };
};

const isReadable = (copy: BackupCopy): copy is ReadableBackupCopy =>
  copy.readable;

const isUnreadable = (copy: BackupCopy): copy is UnreadableBackupCopy =>
  !copy.readable;

const newestFirst = (
  one: ReadableBackupCopy,
  other: ReadableBackupCopy,
): number => other.takenAt.localeCompare(one.takenAt);

export const listBackupCopies = (
  { files, knownMigrations }: ListBackupCopiesDependencies,
  { folder }: ListBackupCopiesInput,
): readonly BackupCopy[] | RestoreUnavailableError => {
  const known = knownMigrations.read();
  if (known === undefined) return new RestoreUnavailableError();

  const backups = files.backupsIn(folder);
  const copies = backups.map((backup) => copyOf(files, known, backup));

  const readableCopies = copies.filter(isReadable).sort(newestFirst);
  const unreadableCopies = copies.filter(isUnreadable).reverse();
  return [...readableCopies, ...unreadableCopies];
};
