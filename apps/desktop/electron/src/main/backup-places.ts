import { mkdirSync } from "node:fs";
import { join } from "node:path";
import type { BackupPlaces } from "desktop-channel";

export interface BackupPlacesSource {
  dataFolder: string;
  wrappedKeyFile: string;
  appVersion: string;
  computerName: string;
  secondFolder: string | null;
}

export const LOCAL_BACKUP_FOLDER = "backups";

export const prepareBackupPlaces = ({
  dataFolder,
  wrappedKeyFile,
  appVersion,
  computerName,
  secondFolder,
}: BackupPlacesSource): BackupPlaces => {
  const localFolder = join(dataFolder, LOCAL_BACKUP_FOLDER);
  mkdirSync(localFolder, { recursive: true, mode: 0o700 });
  return {
    localFolder,
    secondFolder,
    wrappedKeyFile,
    appVersion,
    computerName: computerName || null,
  };
};
