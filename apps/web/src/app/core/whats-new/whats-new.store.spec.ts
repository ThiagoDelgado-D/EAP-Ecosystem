import { TestBed } from '@angular/core/testing';
import { MatDialog } from '@angular/material/dialog';
import type { HostFacts } from 'desktop-channel';
import { Subject } from 'rxjs';
import { EVERYTHING_SUPPORTED, NOTHING_SUPPORTED } from '@core/host/host.fixtures';
import { HostShell } from '@core/host/host-shell';
import {
  mockPreferencesRepository,
  type MockedPreferencesRepository,
} from '@features/settings/application/mocks/mock-preferences.repository';
import { PreferencesRepository } from '@features/settings/domain/preferences.repository';
import {
  FIRST_RELEASE,
  INSTALLED_RELEASE,
  PUBLISHED_NOTES,
  SKIPPED_RELEASE,
} from './whats-new.fixtures';
import { PUBLISHED_RELEASE_NOTES, WhatsNewStore } from './whats-new.store';

const installed = (appVersion: string | null): HostFacts => ({
  ...EVERYTHING_SUPPORTED,
  appVersion,
});

describe('WhatsNewStore', () => {
  const host = { getHostFacts: vi.fn<() => Promise<HostFacts>>() };
  const dialog = { open: vi.fn() };
  let closing: Subject<void>;
  let preferences: MockedPreferencesRepository;

  function setup(lastSeenVersion: string | null, facts: HostFacts) {
    preferences = mockPreferencesRepository({ lastSeenVersion });
    host.getHostFacts.mockResolvedValue(facts);
    TestBed.configureTestingModule({
      providers: [
        { provide: HostShell, useValue: host },
        { provide: PreferencesRepository, useValue: preferences },
        { provide: MatDialog, useValue: dialog },
        { provide: PUBLISHED_RELEASE_NOTES, useValue: PUBLISHED_NOTES },
      ],
    });
    return TestBed.inject(WhatsNewStore);
  }

  const shownData = () => dialog.open.mock.calls[0]![1].data;

  const closeDialog = () => {
    closing.next();
    closing.complete();
  };

  beforeEach(() => {
    vi.resetAllMocks();
    closing = new Subject<void>();
    dialog.open.mockReturnValue({ afterClosed: () => closing });
  });

  test('shows nothing and never asks the API in a browser', async () => {
    const store = setup(FIRST_RELEASE.version, NOTHING_SUPPORTED);
    const reading = vi.spyOn(preferences, 'getLastSeenVersion');

    await store.showAfterUpdate();

    expect(dialog.open).not.toHaveBeenCalled();
    expect(reading).not.toHaveBeenCalled();
  });

  test('remembers the installed version without showing anything on a first install', async () => {
    const store = setup(null, installed(INSTALLED_RELEASE.version));

    await store.showAfterUpdate();

    expect(dialog.open).not.toHaveBeenCalled();
    expect(preferences.lastSeenVersion).toBe(INSTALLED_RELEASE.version);
  });

  test('shows every release since the last one seen, newest first, after an update', async () => {
    const store = setup(FIRST_RELEASE.version, installed(INSTALLED_RELEASE.version));

    const showing = store.showAfterUpdate();
    await vi.waitFor(() => expect(dialog.open).toHaveBeenCalledOnce());
    closeDialog();
    await showing;

    expect(shownData()).toEqual({
      installedVersion: INSTALLED_RELEASE.version,
      notes: [INSTALLED_RELEASE, SKIPPED_RELEASE],
      afterUpdate: true,
    });
  });

  test('counts the notes as seen only once the dialog is closed', async () => {
    const store = setup(FIRST_RELEASE.version, installed(INSTALLED_RELEASE.version));

    const showing = store.showAfterUpdate();
    await vi.waitFor(() => expect(dialog.open).toHaveBeenCalledOnce());

    expect(preferences.lastSeenVersion).toBe(FIRST_RELEASE.version);
    closeDialog();
    await showing;
    expect(preferences.lastSeenVersion).toBe(INSTALLED_RELEASE.version);
  });

  test('remembers an update without notes without showing anything', async () => {
    const releaseWithoutNotes = '1.0.3';
    const store = setup(INSTALLED_RELEASE.version, installed(releaseWithoutNotes));

    await store.showAfterUpdate();

    expect(dialog.open).not.toHaveBeenCalled();
    expect(preferences.lastSeenVersion).toBe(releaseWithoutNotes);
  });

  test('stays quiet when the installed release was already seen', async () => {
    const store = setup(INSTALLED_RELEASE.version, installed(INSTALLED_RELEASE.version));
    const remembering = vi.spyOn(preferences, 'updateLastSeenVersion');

    await store.showAfterUpdate();

    expect(dialog.open).not.toHaveBeenCalled();
    expect(remembering).not.toHaveBeenCalled();
  });

  test('keeps the newer version seen after going back to an older release', async () => {
    const store = setup(INSTALLED_RELEASE.version, installed(FIRST_RELEASE.version));

    await store.showAfterUpdate();

    expect(dialog.open).not.toHaveBeenCalled();
    expect(preferences.lastSeenVersion).toBe(INSTALLED_RELEASE.version);
  });

  test('checks once per launch, however many times it is asked', async () => {
    const store = setup(FIRST_RELEASE.version, installed(INSTALLED_RELEASE.version));

    const showing = Promise.all([store.showAfterUpdate(), store.showAfterUpdate()]);
    await vi.waitFor(() => expect(dialog.open).toHaveBeenCalled());
    closeDialog();
    await showing;

    expect(dialog.open).toHaveBeenCalledOnce();
  });

  test('opens every release up to the installed one when asked from Settings', async () => {
    const store = setup(INSTALLED_RELEASE.version, installed(INSTALLED_RELEASE.version));
    await store.load();

    const showing = store.showInstalled();
    closeDialog();
    await showing;

    expect(shownData()).toEqual({
      installedVersion: INSTALLED_RELEASE.version,
      notes: [INSTALLED_RELEASE, SKIPPED_RELEASE, FIRST_RELEASE],
      afterUpdate: false,
    });
  });

  test('has no notes to show in a browser', async () => {
    const store = setup(null, NOTHING_SUPPORTED);
    await store.load();

    await store.showInstalled();

    expect(store.installedNotes()).toEqual([]);
    expect(dialog.open).not.toHaveBeenCalled();
  });

  test('stays quiet when the last seen version cannot be read', async () => {
    const store = setup(FIRST_RELEASE.version, installed(INSTALLED_RELEASE.version));
    vi.spyOn(preferences, 'getLastSeenVersion').mockRejectedValue(new Error('offline'));

    await expect(store.showAfterUpdate()).resolves.toBeUndefined();

    expect(dialog.open).not.toHaveBeenCalled();
  });
});
