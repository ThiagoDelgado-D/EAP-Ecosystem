import { TestBed } from '@angular/core/testing';
import type { HostFacts, SecondBackupFolderChoice } from 'desktop-channel';
import type { BackupFolders } from './backup-folders';
import { BackupFoldersHttp } from './backup-folders-http';
import { BackupFoldersStore } from './backup-folders.store';
import {
  backedUp,
  CLOUD_FOLDER,
  DATA_FOLDER,
  daysAgo,
  missing,
  neverBackedUp,
} from './backup-folders.fixtures';
import { EVERYTHING_SUPPORTED, NOTHING_SUPPORTED } from './host.fixtures';
import { HostShell } from './host-shell';

describe('BackupFoldersStore', () => {
  const host = {
    getHostFacts: vi.fn<() => Promise<HostFacts>>(),
    chooseSecondBackupFolder: vi.fn<() => Promise<SecondBackupFolderChoice>>(),
  };
  const api = { folders: vi.fn<() => Promise<BackupFolders>>() };
  const onlyOnThisComputer: BackupFolders = {
    localFolder: backedUp(DATA_FOLDER, daysAgo(0)),
    secondFolder: null,
  };
  const withCloudFolder: BackupFolders = {
    localFolder: backedUp(DATA_FOLDER, daysAgo(0)),
    secondFolder: neverBackedUp(CLOUD_FOLDER),
  };
  let store: BackupFoldersStore;

  beforeEach(() => {
    vi.resetAllMocks();
    TestBed.configureTestingModule({
      providers: [
        { provide: HostShell, useValue: host },
        { provide: BackupFoldersHttp, useValue: api },
      ],
    });
    store = TestBed.inject(BackupFoldersStore);
  });

  async function loadOnDesktop(folders: BackupFolders) {
    host.getHostFacts.mockResolvedValue(EVERYTHING_SUPPORTED);
    api.folders.mockResolvedValue(folders);
    await store.load();
  }

  test('reads the folders once, however many screens load them', async () => {
    host.getHostFacts.mockResolvedValue(EVERYTHING_SUPPORTED);
    api.folders.mockResolvedValue(onlyOnThisComputer);

    await Promise.all([store.load(), store.load()]);

    expect(store.supported()).toBe(true);
    expect(store.folders()).toEqual(onlyOnThisComputer);
    expect(api.folders).toHaveBeenCalledOnce();
  });

  test('reads the folders once when Settings is the first screen to ask for them', async () => {
    host.getHostFacts.mockResolvedValue(EVERYTHING_SUPPORTED);
    api.folders.mockResolvedValue(onlyOnThisComputer);

    await store.loadCurrent();

    expect(store.folders()).toEqual(onlyOnThisComputer);
    expect(api.folders).toHaveBeenCalledOnce();
  });

  test('reads the folders again when Settings opens after they were first read', async () => {
    await loadOnDesktop(withCloudFolder);
    const cloudFolderGone: BackupFolders = {
      ...withCloudFolder,
      secondFolder: missing(CLOUD_FOLDER),
    };
    api.folders.mockResolvedValue(cloudFolderGone);

    await store.loadCurrent();

    expect(store.folders()).toEqual(cloudFolderGone);
    expect(host.getHostFacts).toHaveBeenCalledOnce();
  });

  test("never asks the API where the host doesn't back up", async () => {
    host.getHostFacts.mockResolvedValue(NOTHING_SUPPORTED);

    await store.load();

    expect(store.supported()).toBe(false);
    expect(store.folders()).toBeNull();
    expect(store.reminder()).toBeNull();
    expect(api.folders).not.toHaveBeenCalled();
  });

  test('reads the folders again once the learner chooses a second one', async () => {
    await loadOnDesktop(onlyOnThisComputer);
    host.chooseSecondBackupFolder.mockResolvedValue({ chosen: true });
    api.folders.mockResolvedValue(withCloudFolder);

    const choice = await store.chooseSecondFolder();

    expect(choice).toEqual({ chosen: true });
    expect(store.folders()).toEqual(withCloudFolder);
    expect(store.reminder()).toBeNull();
  });

  test.each<SecondBackupFolderChoice>([
    { chosen: false, reason: 'cancelled' },
    { chosen: false, reason: 'unavailable' },
    { chosen: false, reason: 'not-saved' },
  ])('keeps the folders as they were when the choice ends $reason', async (choice) => {
    await loadOnDesktop(onlyOnThisComputer);
    host.chooseSecondBackupFolder.mockResolvedValue(choice);

    await expect(store.chooseSecondFolder()).resolves.toEqual(choice);

    expect(api.folders).toHaveBeenCalledOnce();
    expect(store.folders()).toEqual(onlyOnThisComputer);
  });

  test('opens a single folder picker however many times the learner clicks', async () => {
    await loadOnDesktop(onlyOnThisComputer);
    host.chooseSecondBackupFolder.mockReturnValue(new Promise(() => undefined));

    void store.chooseSecondFolder();
    const secondClick = await store.chooseSecondFolder();

    expect(store.choosing()).toBe(true);
    expect(secondClick).toEqual({ chosen: false, reason: 'cancelled' });
    expect(host.chooseSecondBackupFolder).toHaveBeenCalledOnce();
  });

  test('lets the learner choose again once the picker closes', async () => {
    await loadOnDesktop(onlyOnThisComputer);
    host.chooseSecondBackupFolder.mockResolvedValue({ chosen: false, reason: 'cancelled' });

    await store.chooseSecondFolder();

    expect(store.choosing()).toBe(false);
  });

  test("says when the folders can't be read, and reads them again on refresh", async () => {
    host.getHostFacts.mockResolvedValue(EVERYTHING_SUPPORTED);
    api.folders.mockRejectedValueOnce(new Error('The API is not answering'));

    await store.load();
    expect(store.unreadable()).toBe(true);

    api.folders.mockResolvedValue(onlyOnThisComputer);
    await store.refresh();

    expect(store.unreadable()).toBe(false);
    expect(store.folders()).toEqual(onlyOnThisComputer);
  });
});
