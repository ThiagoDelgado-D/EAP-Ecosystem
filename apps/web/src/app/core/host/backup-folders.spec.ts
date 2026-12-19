import { backupReminderFor, STALE_AFTER_DAYS } from './backup-folders';
import {
  backedUp,
  CLOUD_FOLDER,
  DATA_FOLDER,
  daysAgo,
  missing,
  neverBackedUp,
  UNMOUNTED_DRIVE_FOLDER,
} from './backup-folders.fixtures';

describe('backupReminderFor', () => {
  const now = new Date();

  test('asks for a second folder while backups only live on this computer', () => {
    const folders = { localFolder: backedUp(DATA_FOLDER, daysAgo(0, now)), secondFolder: null };

    expect(backupReminderFor(folders, now)).toEqual({ reason: 'no-second-folder' });
  });

  test('stays quiet with a recent backup in both folders', () => {
    const folders = {
      localFolder: backedUp(DATA_FOLDER, daysAgo(0, now)),
      secondFolder: backedUp(CLOUD_FOLDER, daysAgo(1, now)),
    };

    expect(backupReminderFor(folders, now)).toBeNull();
  });

  test('stays quiet about a second folder just chosen and not backed up yet', () => {
    const folders = {
      localFolder: backedUp(DATA_FOLDER, daysAgo(0, now)),
      secondFolder: neverBackedUp(CLOUD_FOLDER),
    };

    expect(backupReminderFor(folders, now)).toBeNull();
  });

  test('says when the second folder is missing', () => {
    const folders = {
      localFolder: backedUp(DATA_FOLDER, daysAgo(0, now)),
      secondFolder: missing(UNMOUNTED_DRIVE_FOLDER),
    };

    expect(backupReminderFor(folders, now)).toEqual({
      reason: 'second-folder-missing',
      folder: UNMOUNTED_DRIVE_FOLDER,
    });
  });

  test(`says when a folder's last backup is more than ${STALE_AFTER_DAYS} days old`, () => {
    const lastWeek = daysAgo(STALE_AFTER_DAYS + 4, now);
    const folders = {
      localFolder: backedUp(DATA_FOLDER, daysAgo(0, now)),
      secondFolder: backedUp(CLOUD_FOLDER, lastWeek),
    };

    expect(backupReminderFor(folders, now)).toEqual({ reason: 'stale', lastBackupAt: lastWeek });
  });

  test('says an old backup matters more than a missing second folder', () => {
    const lastMonth = daysAgo(30, now);
    const folders = { localFolder: backedUp(DATA_FOLDER, lastMonth), secondFolder: null };

    expect(backupReminderFor(folders, now)).toEqual({ reason: 'stale', lastBackupAt: lastMonth });
  });

  test(`waits until a backup is past ${STALE_AFTER_DAYS} days`, () => {
    const almostStale = daysAgo(STALE_AFTER_DAYS - 0.5, now);
    const folders = {
      localFolder: backedUp(DATA_FOLDER, almostStale),
      secondFolder: backedUp(CLOUD_FOLDER, almostStale),
    };

    expect(backupReminderFor(folders, now)).toBeNull();
  });
});
