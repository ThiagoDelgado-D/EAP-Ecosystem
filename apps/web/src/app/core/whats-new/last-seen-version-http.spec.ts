import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { LastSeenVersionHttp } from './last-seen-version-http';
import { FIRST_RELEASE, INSTALLED_RELEASE } from './whats-new.fixtures';

const LAST_SEEN_VERSION_URL = '/api/v1/preferences/last-seen-version';

describe('LastSeenVersionHttp', () => {
  let http: LastSeenVersionHttp;
  let api: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });
    http = TestBed.inject(LastSeenVersionHttp);
    api = TestBed.inject(HttpTestingController);
  });

  afterEach(() => api.verify());

  test('reads the last version the learner saw', async () => {
    const reading = http.lastSeenVersion();
    api.expectOne(LAST_SEEN_VERSION_URL).flush({ lastSeenVersion: FIRST_RELEASE.version });

    await expect(reading).resolves.toBe(FIRST_RELEASE.version);
  });

  test('reads no version for a learner who never saw one', async () => {
    const reading = http.lastSeenVersion();
    api.expectOne(LAST_SEEN_VERSION_URL).flush({ lastSeenVersion: null });

    await expect(reading).resolves.toBeNull();
  });

  test('remembers the version the learner just saw', async () => {
    const remembering = http.remember(INSTALLED_RELEASE.version);
    const request = api.expectOne(LAST_SEEN_VERSION_URL);
    request.flush({ lastSeenVersion: INSTALLED_RELEASE.version });

    await remembering;
    expect(request.request.method).toBe('PATCH');
    expect(request.request.body).toEqual({ lastSeenVersion: INSTALLED_RELEASE.version });
  });
});
