import { mkdirSync } from "node:fs";
import { join } from "node:path";
import type { BackupPlaces } from "desktop-channel";

export interface BackupPlacesSource {
  dataFolder: string;
  wrappedKeyFile: string;
  appVersion: string;
}

export const LOCAL_BACKUP_FOLDER = "backups";

export const prepareBackupPlaces = ({
  dataFolder,
  wrappedKeyFile,
  appVersion,
}: BackupPlacesSource): BackupPlaces => {
  const localFolder = join(dataFolder, LOCAL_BACKUP_FOLDER);
  mkdirSync(localFolder, { recursive: true, mode: 0o700 });
  return {
    localFolder,
    secondFolder: null,
    wrappedKeyFile,
    appVersion,
    computerName: null,
  };
};
