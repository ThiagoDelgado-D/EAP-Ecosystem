import { readFileSync } from "node:fs";
import { join } from "node:path";
import { BACKUP_FILES } from "backup-envelope";
import type { BackupFiles } from "../common/backup-files.port.js";

const readTextFile = (file: string): string | undefined => {
  try {
    return readFileSync(file, "utf8");
  } catch {
    return undefined;
  }
};

export const backupFolderFiles: BackupFiles = {
  readEnvelope: (backup) => readTextFile(join(backup, BACKUP_FILES.envelope)),
  readWrappedKey: (backup) =>
    readTextFile(join(backup, BACKUP_FILES.wrappedKey)),
};
