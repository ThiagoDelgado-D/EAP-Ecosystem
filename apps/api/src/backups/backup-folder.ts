import { readdirSync, readFileSync, rmSync } from "node:fs";
import { join } from "node:path";
import {
  BACKUP_FILES,
  BACKUP_NAME_PREFIX,
  BackupEnvelopeUnreadableError,
  IN_PROGRESS_SUFFIX,
  readBackupEnvelope,
} from "backup-envelope";
import { backupsToKeep, type ListedBackup } from "./backup-retention.js";

const listedBackupAt = (path: string): ListedBackup | undefined => {
  let json: string;
  try {
    json = readFileSync(join(path, BACKUP_FILES.envelope), "utf8");
  } catch {
    return undefined;
  }

  const envelope = readBackupEnvelope(json);
  if (envelope instanceof BackupEnvelopeUnreadableError) return undefined;
  return { path, envelope };
};

export const listBackups = (
  folder: string,
  profileId: string,
): ListedBackup[] =>
  readdirSync(folder, { withFileTypes: true })
    .filter(
      (entry) =>
        entry.isDirectory() && entry.name.startsWith(BACKUP_NAME_PREFIX),
    )
    .map((entry) => listedBackupAt(join(folder, entry.name)))
    .filter(
      (backup): backup is ListedBackup =>
        backup?.envelope.profileId === profileId,
    );

export const pruneBackups = (folder: string, profileId: string): string[] => {
  const backups = listBackups(folder, profileId);
  const kept = backupsToKeep(backups);
  const pruned = backups
    .map((backup) => backup.path)
    .filter((path) => !kept.has(path));
  for (const path of pruned) {
    rmSync(path, { recursive: true, force: true });
  }
  return pruned;
};

const isInterruptedBackup = (name: string): boolean =>
  name.startsWith(`.${BACKUP_NAME_PREFIX}`) &&
  name.endsWith(IN_PROGRESS_SUFFIX);

export const clearInterruptedBackups = (folder: string): string[] => {
  const interrupted = readdirSync(folder, { withFileTypes: true })
    .filter((entry) => entry.isDirectory() && isInterruptedBackup(entry.name))
    .map((entry) => join(folder, entry.name));
  for (const path of interrupted) {
    rmSync(path, { recursive: true, force: true });
  }
  return interrupted;
};
