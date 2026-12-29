import { basename } from "node:path";
import type { SuggestedBackups } from "desktop-channel";
import { backupsFoundAmong, type BackupCopy } from "./restore/index.js";

export interface SuggestedBackupsPlaces {
  suggestedFolder(): string | undefined;
  copiesIn(folder: string): readonly BackupCopy[] | undefined;
}

const NOTHING_FOUND: SuggestedBackups = { found: false };

export const suggestedBackupsFinder =
  ({ suggestedFolder, copiesIn }: SuggestedBackupsPlaces) =>
  (): SuggestedBackups => {
    const folder = suggestedFolder();
    if (!folder) return NOTHING_FOUND;
    const copies = copiesIn(folder);
    if (!copies) return NOTHING_FOUND;
    const found = backupsFoundAmong(copies);
    if (!found) return NOTHING_FOUND;
    return {
      found: true,
      folderName: basename(folder),
      count: found.count,
      newestTakenAt: found.newestTakenAt,
    };
  };
