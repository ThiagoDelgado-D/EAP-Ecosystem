import { TestBed } from '@angular/core/testing';
import type { HostFacts } from 'desktop-channel';
import type { BackupFolders } from '@core/host/backup-folders';
import { BackupFoldersHttp } from '@core/host/backup-folders-http';
import {
  backedUp,
  DATA_FOLDER,
  daysAgo,
  missing,
  UNMOUNTED_DRIVE_FOLDER,
} from '@core/host/backup-folders.fixtures';
import { EVERYTHING_SUPPORTED, NOTHING_SUPPORTED } from '@core/host/host.fixtures';
import { HostShell } from '@core/host/host-shell';
import { ImportExportComponent } from './import-export.component';

describe('ImportExportComponent', () => {
  const host = { getHostFacts: vi.fn<() => Promise<HostFacts>>() };
  const api = { folders: vi.fn<() => Promise<BackupFolders>>() };

  async function renderWhereHostSupports(facts: HostFacts) {
    host.getHostFacts.mockResolvedValue(facts);
    api.folders.mockResolvedValue({
      localFolder: backedUp(DATA_FOLDER, daysAgo(0)),
      secondFolder: null,
    });
    const fixture = TestBed.createComponent(ImportExportComponent);
    await fixture.componentInstance.ngOnInit();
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

  test('shows the backup folders on the desktop', async () => {
    const fixture = await renderWhereHostSupports(EVERYTHING_SUPPORTED);

    expect(fixture.nativeElement.querySelector('app-backup-folders-card')).not.toBeNull();
  });

  test('shows a drive unmounted since Settings last opened as missing', async () => {
    await renderWhereHostSupports(EVERYTHING_SUPPORTED);
    api.folders.mockResolvedValue({
      localFolder: backedUp(DATA_FOLDER, daysAgo(0)),
      secondFolder: missing(UNMOUNTED_DRIVE_FOLDER),
    });

    const reopened = TestBed.createComponent(ImportExportComponent);
    await reopened.componentInstance.ngOnInit();
    reopened.detectChanges();

    expect(reopened.nativeElement.textContent).toContain("Cauce can't find it");
  });

  test("leaves backups out where the host doesn't back up", async () => {
    const fixture = await renderWhereHostSupports(NOTHING_SUPPORTED);

    expect(fixture.nativeElement.querySelector('app-backup-folders-card')).toBeNull();
    expect(fixture.nativeElement.textContent).toContain('Coming soon');
    expect(api.folders).not.toHaveBeenCalled();
  });
});
