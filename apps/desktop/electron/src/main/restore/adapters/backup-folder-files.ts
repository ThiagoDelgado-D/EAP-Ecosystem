import { readdirSync, readFileSync, type Dirent } from "node:fs";
import { join } from "node:path";
import {
  BACKUP_FILES,
  BACKUP_NAME_PREFIX,
  IN_PROGRESS_SUFFIX,
} from "backup-envelope";
import type { BackupFiles } from "../common/backup-files.port.js";

const readTextFile = (file: string): string | undefined => {
  try {
    return readFileSync(file, "utf8");
  } catch {
    return undefined;
  }
};

const entriesOf = (folder: string): Dirent[] | undefined => {
  try {
    return readdirSync(folder, { withFileTypes: true });
  } catch {
    return undefined;
  }
};

const isFinishedBackup = (entry: Dirent): boolean => {
  if (!entry.isDirectory()) return false;
  if (!entry.name.startsWith(BACKUP_NAME_PREFIX)) return false;
  return !entry.name.endsWith(IN_PROGRESS_SUFFIX);
};

const byName = (first: string, second: string): number =>
  first.localeCompare(second);

const backupsIn = (folder: string): readonly string[] => {
  const entries = entriesOf(folder);
  if (!entries) return [];

  const finishedBackups = entries.filter(isFinishedBackup);
  const namesInOrder = finishedBackups.map((entry) => entry.name).sort(byName);
  return namesInOrder.map((name) => join(folder, name));
};

export const backupFolderFiles: BackupFiles = {
  backupsIn,
  readEnvelope: (backup) => readTextFile(join(backup, BACKUP_FILES.envelope)),
  readWrappedKey: (backup) =>
    readTextFile(join(backup, BACKUP_FILES.wrappedKey)),
};
