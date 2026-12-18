import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { readBackupEnvelope } from "./backup-envelope.js";
import type { ListedBackup } from "./backup-retention.js";
import { BACKUP_FILES, BACKUP_NAME_PREFIX } from "./backup-writer.js";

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
