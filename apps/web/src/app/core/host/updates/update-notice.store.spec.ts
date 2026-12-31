import { TestBed } from '@angular/core/testing';
import type { HostFacts, RestartToUpdateOutcome, Unsubscribe, UpdateStatus } from 'desktop-channel';
import { EVERYTHING_SUPPORTED, NOTHING_SUPPORTED } from '../host.fixtures';
import { HostShell } from '../host-shell';
import { UpdateNoticeStore } from './update-notice.store';

describe('UpdateNoticeStore', () => {
  let announce: (status: UpdateStatus) => void;
  const host = {
    getHostFacts: vi.fn<() => Promise<HostFacts>>(),
    getUpdateStatus: vi.fn<() => Promise<UpdateStatus>>(),
    restartToUpdate: vi.fn<() => Promise<RestartToUpdateOutcome>>(),
    onUpdateStatus: vi.fn<(listener: (status: UpdateStatus) => void) => Unsubscribe>(),
  };

  async function loadedWith(status: UpdateStatus, facts: HostFacts = EVERYTHING_SUPPORTED) {
    host.getHostFacts.mockResolvedValue(facts);
    host.getUpdateStatus.mockResolvedValue(status);
    const store = TestBed.inject(UpdateNoticeStore);
    await store.load();
    return store;
  }

  beforeEach(() => {
    vi.resetAllMocks();
    announce = () => undefined;
    host.onUpdateStatus.mockImplementation((listener) => {
      announce = listener;
      return vi.fn();
    });
    TestBed.configureTestingModule({
      providers: [{ provide: HostShell, useValue: host }],
    });
  });

  test('knows a version is ready when the window loads after the download', async () => {
    const store = await loadedWith({ state: 'ready', version: '1.0.6' });

    expect(store.readyVersion()).toBe('1.0.6');
  });

  test('follows what the shell announces after loading', async () => {
    const store = await loadedWith({ state: 'checking' });

    announce({ state: 'ready', version: '1.2.0' });
    expect(store.readyVersion()).toBe('1.2.0');

    announce({ state: 'failed' });
    expect(store.readyVersion()).toBeNull();
  });

  test("never follows updates where the host can't update in place", async () => {
    const store = await loadedWith({ state: 'ready', version: '2.0.0' }, NOTHING_SUPPORTED);

    expect(store.readyVersion()).toBeNull();
    expect(host.onUpdateStatus).not.toHaveBeenCalled();
  });

  test('asks the shell to restart once, however many times it is asked', async () => {
    host.restartToUpdate.mockReturnValue(new Promise(() => undefined));
    const store = await loadedWith({ state: 'ready', version: '1.0.8' });

    void store.relaunch();
    void store.relaunch();

    expect(store.relaunching()).toBe(true);
    expect(host.restartToUpdate).toHaveBeenCalledOnce();
  });

  test('can be asked again when there turned out to be nothing to install', async () => {
    host.restartToUpdate.mockResolvedValue('nothing-to-install');
    const store = await loadedWith({ state: 'ready', version: '1.0.9' });

    await store.relaunch();

    expect(store.relaunching()).toBe(false);
  });
});
