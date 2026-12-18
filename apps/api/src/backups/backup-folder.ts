import { readdirSync, readFileSync, rmSync } from "node:fs";
import { join } from "node:path";
import { readBackupEnvelope } from "./backup-envelope.js";
import { backupsToKeep, type ListedBackup } from "./backup-retention.js";
import {
  BACKUP_FILES,
  BACKUP_NAME_PREFIX,
  IN_PROGRESS_SUFFIX,
} from "./backup-writer.js";

const listedBackupAt = (path: string): ListedBackup | undefined => {
  try {
    const envelope = readBackupEnvelope(
      readFileSync(join(path, BACKUP_FILES.envelope), "utf8"),
    );
    return { path, envelope };
  } catch {
    return undefined;
  }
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
