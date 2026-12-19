import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { BackupFoldersHttp } from './backup-folders-http';
import { backedUp, DATA_FOLDER, daysAgo } from './backup-folders.fixtures';

describe('BackupFoldersHttp', () => {
  test('reads the backup folders from the desktop API', async () => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });
    const folders = { localFolder: backedUp(DATA_FOLDER, daysAgo(0)), secondFolder: null };

    const reading = TestBed.inject(BackupFoldersHttp).folders();
    TestBed.inject(HttpTestingController).expectOne('/api/v1/backups/folders').flush(folders);

    await expect(reading).resolves.toEqual(folders);
  });
});
