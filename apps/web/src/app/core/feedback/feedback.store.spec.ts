import { TestBed } from '@angular/core/testing';
import type { HostFacts } from 'desktop-channel';
import { HostShell } from '@core/host/host-shell';
import { EVERYTHING_SUPPORTED, NOTHING_SUPPORTED } from '@core/host/host.fixtures';
import { FEEDBACK_ADDRESS, feedbackDetails, feedbackEmail } from './feedback';
import { FeedbackStore } from './feedback.store';

describe('FeedbackStore', () => {
  const host = { getHostFacts: vi.fn<() => Promise<HostFacts>>() };
  let store: FeedbackStore;

  beforeEach(() => {
    vi.resetAllMocks();
    TestBed.configureTestingModule({ providers: [{ provide: HostShell, useValue: host }] });
    store = TestBed.inject(FeedbackStore);
  });

  test('has no email to offer before it loads', () => {
    expect(store.email()).toBeNull();
    expect(store.details()).toBeNull();
  });

  test('asks the host once, however many screens load it', async () => {
    host.getHostFacts.mockResolvedValue(EVERYTHING_SUPPORTED);

    await Promise.all([store.load(), store.load()]);

    expect(host.getHostFacts).toHaveBeenCalledOnce();
  });

  test('writes the email with what the host knows', async () => {
    host.getHostFacts.mockResolvedValue(EVERYTHING_SUPPORTED);

    await store.load();

    expect(store.email()).toBe(feedbackEmail(EVERYTHING_SUPPORTED));
  });

  test('puts the address above the details to copy', async () => {
    host.getHostFacts.mockResolvedValue(NOTHING_SUPPORTED);

    await store.load();

    expect(store.details()).toBe(`To: ${FEEDBACK_ADDRESS}\n${feedbackDetails(NOTHING_SUPPORTED)}`);
  });
});
