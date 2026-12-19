import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import type { HostFacts, SecondBackupFolderChoice } from 'desktop-channel';
import type { BackupFolders } from '../backup-folders';
import { BackupFoldersHttp } from '../backup-folders-http';
import {
  backedUp,
  CLOUD_FOLDER,
  DATA_FOLDER,
  daysAgo,
  missing,
  UNMOUNTED_DRIVE_FOLDER,
} from '../backup-folders.fixtures';
import { EVERYTHING_SUPPORTED, NOTHING_SUPPORTED } from '../host.fixtures';
import { HostShell } from '../host-shell';
import { BackupReminderComponent } from './backup-reminder.component';

describe('BackupReminderComponent', () => {
  const host = {
    getHostFacts: vi.fn<() => Promise<HostFacts>>(),
    chooseSecondBackupFolder: vi.fn<() => Promise<SecondBackupFolderChoice>>(),
  };
  const api = { folders: vi.fn<() => Promise<BackupFolders>>() };

  async function renderWith(folders: BackupFolders, facts: HostFacts = EVERYTHING_SUPPORTED) {
    host.getHostFacts.mockResolvedValue(facts);
    api.folders.mockResolvedValue(folders);
    const fixture = TestBed.createComponent(BackupReminderComponent);
    await fixture.componentInstance.ngOnInit();
    fixture.detectChanges();
    return fixture;
  }

  const textOf = (fixture: { nativeElement: HTMLElement }) =>
    fixture.nativeElement.textContent?.trim() ?? '';

  beforeEach(() => {
    vi.resetAllMocks();
    TestBed.configureTestingModule({
      providers: [
        provideRouter([]),
        { provide: HostShell, useValue: host },
        { provide: BackupFoldersHttp, useValue: api },
      ],
    });
  });

  test('asks for a second folder while backups only live on this computer', async () => {
    const fixture = await renderWith({
      localFolder: backedUp(DATA_FOLDER, daysAgo(0)),
      secondFolder: null,
    });

    expect(textOf(fixture)).toContain('Your backups only live on this computer');
    expect(textOf(fixture)).toContain('Choose a folder');
  });

  test("says the second folder isn't there", async () => {
    const fixture = await renderWith({
      localFolder: backedUp(DATA_FOLDER, daysAgo(0)),
      secondFolder: missing(UNMOUNTED_DRIVE_FOLDER),
    });

    expect(textOf(fixture)).toContain("Your second backup folder isn't there");
    expect(textOf(fixture)).toContain('Choose another folder');
  });

  test('points to Settings when the last backup is days old', async () => {
    const fixture = await renderWith({
      localFolder: backedUp(DATA_FOLDER, daysAgo(10)),
      secondFolder: backedUp(CLOUD_FOLDER, daysAgo(10)),
    });

    expect(textOf(fixture)).toContain('Your last backup is from');
    const link: HTMLAnchorElement = fixture.nativeElement.querySelector('a');
    expect(link.getAttribute('href')).toBe('/settings');
  });

  test('stays out of the way with recent backups in both folders', async () => {
    const fixture = await renderWith({
      localFolder: backedUp(DATA_FOLDER, daysAgo(0)),
      secondFolder: backedUp(CLOUD_FOLDER, daysAgo(0)),
    });

    expect(textOf(fixture)).toBe('');
  });

  test("stays out of the way where the host doesn't back up", async () => {
    const fixture = await renderWith(
      { localFolder: backedUp(DATA_FOLDER, daysAgo(30)), secondFolder: null },
      NOTHING_SUPPORTED,
    );

    expect(textOf(fixture)).toBe('');
  });

  test('goes away once the learner chooses a second folder', async () => {
    const fixture = await renderWith({
      localFolder: backedUp(DATA_FOLDER, daysAgo(0)),
      secondFolder: null,
    });
    host.chooseSecondBackupFolder.mockResolvedValue({ chosen: true });
    api.folders.mockResolvedValue({
      localFolder: backedUp(DATA_FOLDER, daysAgo(0)),
      secondFolder: backedUp(CLOUD_FOLDER, daysAgo(0)),
    });

    await fixture.componentInstance.choose();
    fixture.detectChanges();

    expect(textOf(fixture)).toBe('');
  });

  test('goes away for now when the learner dismisses it', async () => {
    const fixture = await renderWith({
      localFolder: backedUp(DATA_FOLDER, daysAgo(0)),
      secondFolder: null,
    });

    fixture.componentInstance.dismiss();
    fixture.detectChanges();

    expect(textOf(fixture)).toBe('');
  });
});
