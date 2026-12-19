export type BackupFolderState =
  | { folder: string; state: 'missing' }
  | { folder: string; state: 'present'; lastBackupAt: string | null };

export interface BackupFolders {
  localFolder: BackupFolderState;
  secondFolder: BackupFolderState | null;
}

export type BackupReminder =
  | { reason: 'second-folder-missing'; folder: string }
  | { reason: 'stale'; lastBackupAt: string }
  | { reason: 'no-second-folder' };

export const STALE_AFTER_DAYS = 3;

const DAY_MS = 24 * 60 * 60 * 1000;

const staleBackupOf = (folders: BackupFolderState[], now: Date): string | undefined =>
  folders
    .map((folder) => (folder.state === 'present' ? folder.lastBackupAt : null))
    .filter((lastBackupAt): lastBackupAt is string => lastBackupAt !== null)
    .find((lastBackupAt) => now.getTime() - Date.parse(lastBackupAt) > STALE_AFTER_DAYS * DAY_MS);

export const backupReminderFor = (folders: BackupFolders, now: Date): BackupReminder | null => {
  const { localFolder, secondFolder } = folders;
  if (secondFolder?.state === 'missing') {
    return { reason: 'second-folder-missing', folder: secondFolder.folder };
  }
  const configured = secondFolder ? [localFolder, secondFolder] : [localFolder];
  const lastBackupAt = staleBackupOf(configured, now);
  if (lastBackupAt) return { reason: 'stale', lastBackupAt };
  if (!secondFolder) return { reason: 'no-second-folder' };
  return null;
};
