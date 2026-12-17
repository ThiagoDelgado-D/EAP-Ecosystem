import { TestBed } from '@angular/core/testing';
import type { RecoveryKeyOutcome, RecoveryKeyStatus } from 'desktop-channel';
import { HostShell } from './host-shell';
import { RecoveryKeyStatusStore } from './recovery-key-status.store';

describe('RecoveryKeyStatusStore', () => {
  const host = {
    getRecoveryKeyStatus: vi.fn<() => Promise<RecoveryKeyStatus>>(),
    showRecoveryKey: vi.fn<() => Promise<RecoveryKeyOutcome>>(),
    testRecoveryKey: vi.fn<() => Promise<RecoveryKeyOutcome>>(),
    replaceRecoveryKey: vi.fn<() => Promise<RecoveryKeyOutcome>>(),
  };
  let store: RecoveryKeyStatusStore;

  beforeEach(() => {
    vi.resetAllMocks();
    TestBed.configureTestingModule({ providers: [{ provide: HostShell, useValue: host }] });
    store = TestBed.inject(RecoveryKeyStatusStore);
  });

  test('asks the host for the status once, however many screens load it', async () => {
    host.getRecoveryKeyStatus.mockResolvedValue('pending');

    await Promise.all([store.load(), store.load()]);

    expect(store.status()).toBe('pending');
    expect(host.getRecoveryKeyStatus).toHaveBeenCalledOnce();
  });

  test.each<['show' | 'test' | 'replace', keyof typeof host]>([
    ['show', 'showRecoveryKey'],
    ['test', 'testRecoveryKey'],
    ['replace', 'replaceRecoveryKey'],
  ])('turns confirmed once %s ends confirmed', async (action, operation) => {
    host.getRecoveryKeyStatus.mockResolvedValue('pending');
    await store.load();
    (host[operation] as ReturnType<typeof vi.fn>).mockResolvedValue('confirmed');

    const outcome = await store[action]();

    expect(outcome).toBe('confirmed');
    expect(store.status()).toBe('confirmed');
  });

  test.each<RecoveryKeyOutcome>(['later', 'closed'])(
    'keeps a pending key pending when showing it ends %s',
    async (outcome) => {
      host.getRecoveryKeyStatus.mockResolvedValue('pending');
      await store.load();
      host.showRecoveryKey.mockResolvedValue(outcome);

      await store.show();

      expect(store.status()).toBe('pending');
    },
  );
});
