import type { BackupCopy, ReadableBackupCopy } from "./list-backup-copies.js";

export interface BackupsFound {
  count: number;
  newestTakenAt: string;
}

const isReadable = (copy: BackupCopy): copy is ReadableBackupCopy =>
  copy.readable;

const newerOf = (
  newest: ReadableBackupCopy,
  copy: ReadableBackupCopy,
): ReadableBackupCopy => (copy.takenAt > newest.takenAt ? copy : newest);

export const backupsFoundAmong = (
  copies: readonly BackupCopy[],
): BackupsFound | undefined => {
  const readable = copies.filter(isReadable);
  const [first, ...rest] = readable;
  if (!first) return undefined;
  return {
    count: readable.length,
    newestTakenAt: rest.reduce((newest, copy) => newerOf(newest, copy), first)
      .takenAt,
  };
};
