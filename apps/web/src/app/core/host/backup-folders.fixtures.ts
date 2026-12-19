import type { BackupFolderState } from './backup-folders';

export const DATA_FOLDER = '/home/learner/.config/Cauce/backups';
export const CLOUD_FOLDER = '/home/learner/OneDrive/Cauce backups';
export const UNMOUNTED_DRIVE_FOLDER = '/media/learner/USB stick/Cauce';

const DAY_MS = 24 * 60 * 60 * 1000;

export const daysAgo = (days: number, now = new Date()): string =>
  new Date(now.getTime() - days * DAY_MS).toISOString();

export const backedUp = (folder: string, lastBackupAt: string): BackupFolderState => ({
  folder,
  state: 'present',
  lastBackupAt,
});

export const neverBackedUp = (folder: string): BackupFolderState => ({
  folder,
  state: 'present',
  lastBackupAt: null,
});

export const missing = (folder: string): BackupFolderState => ({ folder, state: 'missing' });
