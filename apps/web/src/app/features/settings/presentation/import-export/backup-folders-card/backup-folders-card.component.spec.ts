import { TestBed } from '@angular/core/testing';
import type { HostFacts, SecondBackupFolderChoice } from 'desktop-channel';
import type { BackupFolders } from '@core/host/backup-folders';
import { BackupFoldersHttp } from '@core/host/backup-folders-http';
import { BackupFoldersStore } from '@core/host/backup-folders.store';
import {
  backedUp,
  CLOUD_FOLDER,
  DATA_FOLDER,
  daysAgo,
  missing,
  neverBackedUp,
  UNMOUNTED_DRIVE_FOLDER,
} from '@core/host/backup-folders.fixtures';
import { EVERYTHING_SUPPORTED } from '@core/host/host.fixtures';
import { HostShell } from '@core/host/host-shell';
import { BackupFoldersCardComponent, CHOICE_MESSAGES } from './backup-folders-card.component';

describe('BackupFoldersCardComponent', () => {
  const host = {
    getHostFacts: vi.fn<() => Promise<HostFacts>>(),
    chooseSecondBackupFolder: vi.fn<() => Promise<SecondBackupFolderChoice>>(),
  };
  const api = { folders: vi.fn<() => Promise<BackupFolders>>() };
  const onlyOnThisComputer: BackupFolders = {
    localFolder: backedUp(DATA_FOLDER, daysAgo(0)),
    secondFolder: null,
  };

  async function renderWith(folders: BackupFolders) {
    host.getHostFacts.mockResolvedValue(EVERYTHING_SUPPORTED);
    api.folders.mockResolvedValue(folders);
    await TestBed.inject(BackupFoldersStore).load();
    const fixture = TestBed.createComponent(BackupFoldersCardComponent);
    fixture.detectChanges();
    return fixture;
  }

  beforeEach(() => {
    vi.resetAllMocks();
    TestBed.configureTestingModule({
      providers: [
        { provide: HostShell, useValue: host },
        { provide: BackupFoldersHttp, useValue: api },
      ],
    });
  });

  test('shows where the data folder is and when it was last backed up', async () => {
    const text = (await renderWith(onlyOnThisComputer)).nativeElement.textContent;

    expect(text).toContain(DATA_FOLDER);
    expect(text).toContain('Last verified backup');
    expect(text).toContain('None yet');
    expect(text).toContain('Choose a second folder');
  });

  test('offers to change a second folder already chosen', async () => {
    const text = (
      await renderWith({
        localFolder: backedUp(DATA_FOLDER, daysAgo(0)),
        secondFolder: backedUp(CLOUD_FOLDER, daysAgo(1)),
      })
    ).nativeElement.textContent;

    expect(text).toContain(CLOUD_FOLDER);
    expect(text).toContain('Change second folder');
  });

  test('says a second folder just chosen has no backup yet', async () => {
    const text = (
      await renderWith({
        localFolder: backedUp(DATA_FOLDER, daysAgo(0)),
        secondFolder: neverBackedUp(CLOUD_FOLDER),
      })
    ).nativeElement.textContent;

    expect(text).toContain('No backup here yet');
  });

  test("says the second folder isn't there", async () => {
    const text = (
      await renderWith({
        localFolder: backedUp(DATA_FOLDER, daysAgo(0)),
        secondFolder: missing(UNMOUNTED_DRIVE_FOLDER),
      })
    ).nativeElement.textContent;

    expect(text).toContain('Not found');
    expect(text).toContain("Cauce can't find it");
  });

  test('says backups also go to the folder the learner adds', async () => {
    const fixture = await renderWith(onlyOnThisComputer);
    host.chooseSecondBackupFolder.mockResolvedValue({ chosen: true });
    api.folders.mockResolvedValue({
      localFolder: backedUp(DATA_FOLDER, daysAgo(0)),
      secondFolder: neverBackedUp(CLOUD_FOLDER),
    });

    await fixture.componentInstance.choose();
    fixture.detectChanges();

    expect(fixture.componentInstance.done()).toBe(CHOICE_MESSAGES.added);
    expect(fixture.nativeElement.textContent).toContain(CLOUD_FOLDER);
  });

  test('says backups go to the new folder once the learner changes it', async () => {
    const fixture = await renderWith({
      localFolder: backedUp(DATA_FOLDER, daysAgo(0)),
      secondFolder: missing(UNMOUNTED_DRIVE_FOLDER),
    });
    host.chooseSecondBackupFolder.mockResolvedValue({ chosen: true });
    api.folders.mockResolvedValue({
      localFolder: backedUp(DATA_FOLDER, daysAgo(0)),
      secondFolder: neverBackedUp(CLOUD_FOLDER),
    });

    await fixture.componentInstance.choose();

    expect(fixture.componentInstance.done()).toBe(CHOICE_MESSAGES.changed);
  });

  test('says backups keep going to a folder chosen again', async () => {
    const alreadyChosen: BackupFolders = {
      localFolder: backedUp(DATA_FOLDER, daysAgo(0)),
      secondFolder: backedUp(CLOUD_FOLDER, daysAgo(1)),
    };
    const fixture = await renderWith(alreadyChosen);
    host.chooseSecondBackupFolder.mockResolvedValue({ chosen: true });
    api.folders.mockResolvedValue(alreadyChosen);

    await fixture.componentInstance.choose();

    expect(fixture.componentInstance.done()).toBe(CHOICE_MESSAGES.kept);
  });

  test('says nothing when the learner cancels', async () => {
    const fixture = await renderWith(onlyOnThisComputer);
    host.chooseSecondBackupFolder.mockResolvedValue({ chosen: false, reason: 'cancelled' });

    await fixture.componentInstance.choose();

    expect(fixture.componentInstance.done()).toBeNull();
  });

  test("says when the shell couldn't open the folder dialog", async () => {
    const fixture = await renderWith(onlyOnThisComputer);
    host.chooseSecondBackupFolder.mockResolvedValue({ chosen: false, reason: 'unavailable' });

    await fixture.componentInstance.choose();

    expect(fixture.componentInstance.done()).toBe(CHOICE_MESSAGES.unavailable);
  });

  test("says when the shell couldn't save the folder the learner confirmed", async () => {
    const fixture = await renderWith(onlyOnThisComputer);
    host.chooseSecondBackupFolder.mockResolvedValue({ chosen: false, reason: 'not-saved' });

    await fixture.componentInstance.choose();

    expect(fixture.componentInstance.done()).toBe(CHOICE_MESSAGES.notSaved);
  });

  test('disables the button while the folder picker is open', async () => {
    const fixture = await renderWith(onlyOnThisComputer);
    host.chooseSecondBackupFolder.mockReturnValue(new Promise(() => undefined));

    void fixture.componentInstance.choose();
    fixture.detectChanges();

    const button: HTMLButtonElement = fixture.nativeElement.querySelector('button');
    expect(button.disabled).toBe(true);
  });

  test("offers to try again when the folders can't be read", async () => {
    host.getHostFacts.mockResolvedValue(EVERYTHING_SUPPORTED);
    api.folders.mockRejectedValueOnce(new Error('The API is not answering'));
    await TestBed.inject(BackupFoldersStore).load();
    const fixture = TestBed.createComponent(BackupFoldersCardComponent);
    fixture.detectChanges();
    expect(fixture.nativeElement.textContent).toContain("Cauce couldn't read the state");

    api.folders.mockResolvedValue(onlyOnThisComputer);
    await fixture.componentInstance.retry();
    fixture.detectChanges();

    expect(fixture.nativeElement.textContent).toContain(DATA_FOLDER);
  });
});
