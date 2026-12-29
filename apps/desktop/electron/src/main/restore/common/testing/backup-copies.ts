import type { BackupSchema } from "../backup-schema.js";
import type {
  ReadableBackupCopy,
  UnreadableBackupCopy,
} from "../list-backup-copies.js";

export const hoursAgo = (hours: number): string => {
  const hour = 60 * 60 * 1000;
  return new Date(Date.now() - hours * hour).toISOString();
};

export const copyTaken = (
  takenAt: string,
  schema: BackupSchema = "known",
): ReadableBackupCopy => ({
  backup: `cauce-backup-${crypto.randomUUID()}`,
  readable: true,
  profileId: crypto.randomUUID(),
  takenAt,
  reason: { type: "daily" },
  schema,
});

export const unreadableCopy = (): UnreadableBackupCopy => ({
  backup: `cauce-backup-${crypto.randomUUID()}`,
  readable: false,
});
