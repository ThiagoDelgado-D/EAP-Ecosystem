export const BACKUP_FILES = {
  database: "database.db",
  wrappedKey: "wrapped-database-key.json",
  envelope: "envelope.json",
};

export const BACKUP_NAME_PREFIX = "cauce-backup-";
export const IN_PROGRESS_SUFFIX = ".partial";

export const backupName = (takenAt: Date): string =>
  `${BACKUP_NAME_PREFIX}${takenAt.toISOString().replaceAll(":", "-")}`;
