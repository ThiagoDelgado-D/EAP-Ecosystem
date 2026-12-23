import { TestBed } from '@angular/core/testing';
import type {
  HostFacts,
  RecoveryKeyOutcome,
  RecoveryKeyStatus,
  SecondBackupFolderChoice,
} from 'desktop-channel';
import type { BackupFolders } from './backup-folders';
import { BackupFoldersHttp } from './backup-folders-http';
import {
  backedUp,
  CLOUD_FOLDER,
  DATA_FOLDER,
  daysAgo,
  neverBackedUp,
} from './backup-folders.fixtures';
import { DataProtectionStore } from './data-protection.store';
import { EVERYTHING_SUPPORTED, NOTHING_SUPPORTED } from './host.fixtures';
import { HostShell } from './host-shell';

describe('DataProtectionStore', () => {
  const host = {
    getHostFacts: vi.fn<() => Promise<HostFacts>>(),
    getRecoveryKeyStatus: vi.fn<() => Promise<RecoveryKeyStatus>>(),
    showRecoveryKey: vi.fn<() => Promise<RecoveryKeyOutcome>>(),
    chooseSecondBackupFolder: vi.fn<() => Promise<SecondBackupFolderChoice>>(),
  };
  const api = { folders: vi.fn<() => Promise<BackupFolders>>() };
  const onlyOnThisComputer: BackupFolders = {
    localFolder: backedUp(DATA_FOLDER, daysAgo(0)),
    secondFolder: null,
  };
  let store: DataProtectionStore;

  async function loadWith(status: RecoveryKeyStatus, facts: HostFacts = EVERYTHING_SUPPORTED) {
    host.getHostFacts.mockResolvedValue(facts);
    host.getRecoveryKeyStatus.mockResolvedValue(status);
    api.folders.mockResolvedValue(onlyOnThisComputer);
    await store.load();
  }

  beforeEach(() => {
    vi.resetAllMocks();
    TestBed.configureTestingModule({
      providers: [
        { provide: HostShell, useValue: host },
        { provide: BackupFoldersHttp, useValue: api },
      ],
    });
    store = TestBed.inject(DataProtectionStore);
  });

  test('lists what is left on a fresh desktop profile', async () => {
    await loadWith('pending');

    expect(store.checklist()).toMatchObject({ done: 1, total: 3, left: 2 });
  });

  test("stays empty where the host doesn't back up", async () => {
    await loadWith('pending', NOTHING_SUPPORTED);

    expect(store.checklist()).toBeNull();
  });

  test('ticks the recovery key once the learner confirms it', async () => {
    await loadWith('pending');
    host.showRecoveryKey.mockResolvedValue('confirmed');

    await store.showRecoveryKey();

    expect(store.checklist()?.steps.recoveryKeySaved).toBe(true);
    expect(store.showingRecoveryKey()).toBe(false);
  });

  test.each<RecoveryKeyOutcome>(['later', 'closed'])(
    'keeps the recovery key pending when its window ends as %s',
    async (outcome) => {
      await loadWith('pending');
      host.showRecoveryKey.mockResolvedValue(outcome);

      await store.showRecoveryKey();

      expect(store.checklist()?.steps.recoveryKeySaved).toBe(false);
    },
  );

  test('opens a single recovery key window however many times the learner clicks', async () => {
    await loadWith('pending');
    host.showRecoveryKey.mockReturnValue(new Promise(() => undefined));

    void store.showRecoveryKey();
    await store.showRecoveryKey();

    expect(host.showRecoveryKey).toHaveBeenCalledOnce();
  });

  test('ticks the second folder once the learner chooses one', async () => {
    await loadWith('pending');
    host.chooseSecondBackupFolder.mockResolvedValue({ chosen: true });
    api.folders.mockResolvedValue({
      localFolder: backedUp(DATA_FOLDER, daysAgo(0)),
      secondFolder: neverBackedUp(CLOUD_FOLDER),
    });

    await store.chooseSecondFolder();

    expect(store.checklist()).toMatchObject({ done: 2, left: 1 });
  });
});
