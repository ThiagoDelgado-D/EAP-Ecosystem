import { OverlayContainer } from '@angular/cdk/overlay';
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
import { EVERYTHING_SUPPORTED, NOTHING_SUPPORTED } from '../host.fixtures';
import { HostShell } from '../host-shell';
import { ProtectDataRingComponent } from './protect-data-ring.component';

describe('ProtectDataRingComponent', () => {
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
    secondFolder: backedUp(CLOUD_FOLDER, daysAgo(1)),
  };

  async function renderWith(
    status: RecoveryKeyStatus,
    folders: BackupFolders,
    facts: HostFacts = EVERYTHING_SUPPORTED,
  ) {
    host.getHostFacts.mockResolvedValue(facts);
    host.getRecoveryKeyStatus.mockResolvedValue(status);
    api.folders.mockResolvedValue(folders);
    const fixture = TestBed.createComponent(ProtectDataRingComponent);
    await fixture.componentInstance.ngOnInit();
    fixture.detectChanges();
    return fixture;
  }

  const textOf = (fixture: { nativeElement: HTMLElement }) =>
    fixture.nativeElement.textContent?.replace(/\s+/g, ' ').trim() ?? '';

  const ringOf = (fixture: { nativeElement: HTMLElement }) =>
    fixture.nativeElement.querySelector<HTMLButtonElement>('button[aria-haspopup="dialog"]');

  const overlayText = () =>
    TestBed.inject(OverlayContainer).getContainerElement().textContent?.replace(/\s+/g, ' ') ?? '';

  const overlayChooseButton = () =>
    TestBed.inject(OverlayContainer)
      .getContainerElement()
      .querySelector<HTMLButtonElement>('button[aria-label="Choose a second backup folder"]');

  beforeEach(() => {
    vi.resetAllMocks();
    TestBed.configureTestingModule({
      providers: [
        { provide: HostShell, useValue: host },
        { provide: BackupFoldersHttp, useValue: api },
      ],
    });
  });

  test('counts the steps left on a fresh profile', async () => {
    const fixture = await renderWith('pending', onlyOnThisComputer);

    expect(textOf(fixture)).toBe('Protect your data 2 steps left');
  });

  test('says a single step is left in the singular', async () => {
    const fixture = await renderWith('confirmed', onlyOnThisComputer);

    expect(textOf(fixture)).toBe('Protect your data 1 step left');
  });

  test('fills the ring with the steps done', async () => {
    const fixture = await renderWith('pending', withCloudFolder);

    const offset = fixture.componentInstance.ringOffset();

    expect(offset).toBeCloseTo(fixture.componentInstance.ringLength / 3);
  });

  test('opens the checklist from any screen and closes it on Escape', async () => {
    const fixture = await renderWith('pending', onlyOnThisComputer);

    ringOf(fixture)?.click();
    fixture.detectChanges();

    expect(ringOf(fixture)?.getAttribute('aria-expanded')).toBe('true');
    expect(overlayText()).toContain('Save your recovery key');
    expect(
      TestBed.inject(OverlayContainer).getContainerElement().querySelector('dialog[open]'),
    ).not.toBeNull();

    fixture.componentInstance.closeOnEscape(new KeyboardEvent('keydown', { key: 'Escape' }));
    fixture.detectChanges();

    expect(ringOf(fixture)?.getAttribute('aria-expanded')).toBe('false');
    expect(overlayText()).not.toContain('Save your recovery key');
  });

  test('goes away with the checklist once every step is done', async () => {
    const fixture = await renderWith('confirmed', withCloudFolder);

    expect(textOf(fixture)).toBe('');
  });

  test("stays out of the way where the host doesn't back up", async () => {
    const fixture = await renderWith('pending', onlyOnThisComputer, NOTHING_SUPPORTED);

    expect(textOf(fixture)).toBe('');
  });

  test('closes the open checklist once its last step is done', async () => {
    const fixture = await renderWith('confirmed', onlyOnThisComputer);
    ringOf(fixture)?.click();
    fixture.detectChanges();
    host.chooseSecondBackupFolder.mockResolvedValue({ chosen: true });
    api.folders.mockResolvedValue(withCloudFolder);

    overlayChooseButton()?.click();
    await fixture.whenStable();
    fixture.detectChanges();

    expect(fixture.componentInstance.open()).toBe(false);
    expect(textOf(fixture)).toBe('');
  });
});
