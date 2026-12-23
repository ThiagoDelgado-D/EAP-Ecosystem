import { TestBed } from '@angular/core/testing';
import type {
  HostFacts,
  RecoveryKeyOutcome,
  RecoveryKeyStatus,
  SecondBackupFolderChoice,
} from 'desktop-channel';
import type { BackupFolders } from '../backup-folders';
import { BackupFoldersHttp } from '../backup-folders-http';
import { backedUp, CLOUD_FOLDER, DATA_FOLDER, daysAgo } from '../backup-folders.fixtures';
import { EVERYTHING_SUPPORTED } from '../host.fixtures';
import { HostShell } from '../host-shell';
import { ProtectDataChecklistComponent } from './protect-data-checklist.component';

describe('ProtectDataChecklistComponent', () => {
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
  const withCloudFolder: BackupFolders = {
    localFolder: backedUp(DATA_FOLDER, daysAgo(0)),
    secondFolder: backedUp(CLOUD_FOLDER, daysAgo(0)),
  };

  async function renderWith(status: RecoveryKeyStatus, folders: BackupFolders) {
    host.getHostFacts.mockResolvedValue(EVERYTHING_SUPPORTED);
    host.getRecoveryKeyStatus.mockResolvedValue(status);
    api.folders.mockResolvedValue(folders);
    const fixture = TestBed.createComponent(ProtectDataChecklistComponent);
    await fixture.componentInstance.ngOnInit();
    fixture.detectChanges();
    return fixture;
  }

  const textOf = (fixture: { nativeElement: HTMLElement }) =>
    fixture.nativeElement.textContent?.replace(/\s+/g, ' ').trim() ?? '';

  const buttonNamed = (fixture: { nativeElement: HTMLElement }, name: string) =>
    fixture.nativeElement.querySelector<HTMLButtonElement>(`button[aria-label="${name}"]`);

  beforeEach(() => {
    vi.resetAllMocks();
    TestBed.configureTestingModule({
      providers: [
        { provide: HostShell, useValue: host },
        { provide: BackupFoldersHttp, useValue: api },
      ],
    });
  });

  test('shows one of three steps done on a fresh profile, with a link for each one left', async () => {
    const fixture = await renderWith('pending', onlyOnThisComputer);

    expect(textOf(fixture)).toContain('1 / 3');
    const progress = (fixture.nativeElement as HTMLElement).querySelector('progress');
    expect([progress?.value, progress?.max]).toEqual([1, 3]);
    expect(textOf(fixture)).toContain('Encrypted on this computer');
    expect(textOf(fixture)).toContain('Save your recovery key');
    expect(textOf(fixture)).toContain('Add a second backup folder');
    expect(buttonNamed(fixture, 'Show my recovery key')).not.toBeNull();
    expect(buttonNamed(fixture, 'Choose a second backup folder')).not.toBeNull();
  });

  test('ticks off the recovery key once it is saved', async () => {
    const fixture = await renderWith('confirmed', onlyOnThisComputer);

    expect(textOf(fixture)).toContain('2 / 3');
    expect(textOf(fixture)).toContain('Recovery key saved');
    expect(buttonNamed(fixture, 'Show my recovery key')).toBeNull();
  });

  test('ticks off the second folder once one is chosen', async () => {
    const fixture = await renderWith('pending', withCloudFolder);

    expect(textOf(fixture)).toContain('2 / 3');
    expect(textOf(fixture)).toContain('Second backup folder added');
    expect(buttonNamed(fixture, 'Choose a second backup folder')).toBeNull();
  });

  test('goes away once every step is done', async () => {
    const fixture = await renderWith('confirmed', withCloudFolder);

    expect(textOf(fixture)).toBe('');
  });

  test('opens the recovery key window from "Show"', async () => {
    const fixture = await renderWith('pending', onlyOnThisComputer);
    host.showRecoveryKey.mockResolvedValue('confirmed');

    buttonNamed(fixture, 'Show my recovery key')?.click();
    await fixture.whenStable();
    fixture.detectChanges();

    expect(host.showRecoveryKey).toHaveBeenCalledOnce();
    expect(textOf(fixture)).toContain('Recovery key saved');
  });

  test('opens the folder picker from "Choose"', async () => {
    const fixture = await renderWith('pending', onlyOnThisComputer);
    host.chooseSecondBackupFolder.mockResolvedValue({ chosen: true });
    api.folders.mockResolvedValue(withCloudFolder);

    buttonNamed(fixture, 'Choose a second backup folder')?.click();
    await fixture.whenStable();
    fixture.detectChanges();

    expect(host.chooseSecondBackupFolder).toHaveBeenCalledOnce();
    expect(textOf(fixture)).toContain('Second backup folder added');
  });
});
