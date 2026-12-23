import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { FIRST_RELEASE, INSTALLED_RELEASE } from '@core/whats-new/whats-new.fixtures';
import { PreferencesHttpRepository } from './preferences-http.repository';

const LAST_SEEN_VERSION_URL = '/api/v1/preferences/last-seen-version';

describe('PreferencesHttpRepository', () => {
  let repository: PreferencesHttpRepository;
  let api: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting(), PreferencesHttpRepository],
    });
    repository = TestBed.inject(PreferencesHttpRepository);
    api = TestBed.inject(HttpTestingController);
  });

  afterEach(() => api.verify());

  test('reads the last version the learner saw', async () => {
    const reading = repository.getLastSeenVersion();
    api.expectOne(LAST_SEEN_VERSION_URL).flush({ lastSeenVersion: FIRST_RELEASE.version });

    await expect(reading).resolves.toBe(FIRST_RELEASE.version);
  });

  test('reads no version for a learner who never saw one', async () => {
    const reading = repository.getLastSeenVersion();
    api.expectOne(LAST_SEEN_VERSION_URL).flush({ lastSeenVersion: null });

    await expect(reading).resolves.toBeNull();
  });

  test('remembers the version the learner just saw', async () => {
    const remembering = repository.updateLastSeenVersion(INSTALLED_RELEASE.version);
    const request = api.expectOne(LAST_SEEN_VERSION_URL);
    request.flush({ lastSeenVersion: INSTALLED_RELEASE.version });

    await remembering;
    expect(request.request.method).toBe('PATCH');
    expect(request.request.body).toEqual({ lastSeenVersion: INSTALLED_RELEASE.version });
  });
});
