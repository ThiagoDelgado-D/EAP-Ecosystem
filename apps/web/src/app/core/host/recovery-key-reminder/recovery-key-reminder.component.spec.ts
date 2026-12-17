import { TestBed } from '@angular/core/testing';
import type { RecoveryKeyOutcome, RecoveryKeyStatus } from 'desktop-channel';
import { HostShell } from '../host-shell';
import { RecoveryKeyReminderComponent } from './recovery-key-reminder.component';

describe('RecoveryKeyReminderComponent', () => {
  const host = {
    getRecoveryKeyStatus: vi.fn<() => Promise<RecoveryKeyStatus>>(),
    showRecoveryKey: vi.fn<() => Promise<RecoveryKeyOutcome>>(),
  };

  async function renderWith(status: RecoveryKeyStatus) {
    host.getRecoveryKeyStatus.mockResolvedValue(status);
    const fixture = TestBed.createComponent(RecoveryKeyReminderComponent);
    await fixture.componentInstance.ngOnInit();
    fixture.detectChanges();
    return fixture;
  }

  beforeEach(() => {
    vi.resetAllMocks();
    TestBed.configureTestingModule({ providers: [{ provide: HostShell, useValue: host }] });
  });

  test("reminds the learner while the recovery key isn't confirmed", async () => {
    const fixture = await renderWith('pending');

    expect(fixture.nativeElement.textContent).toContain("Your recovery key isn't saved yet");
  });

  test.each<RecoveryKeyStatus>(['confirmed', 'none'])(
    'stays out of the way when the key is %s',
    async (status) => {
      const fixture = await renderWith(status);

      expect(fixture.nativeElement.textContent.trim()).toBe('');
    },
  );

  test('goes away once the learner confirms the key', async () => {
    const fixture = await renderWith('pending');
    host.showRecoveryKey.mockResolvedValue('confirmed');

    await fixture.componentInstance.show();

    expect(fixture.componentInstance.pending()).toBe(false);
  });

  test.each<RecoveryKeyOutcome>(['later', 'closed'])(
    'stays when the window ends as %s',
    async (outcome) => {
      const fixture = await renderWith('pending');
      host.showRecoveryKey.mockResolvedValue(outcome);

      await fixture.componentInstance.show();

      expect(fixture.componentInstance.pending()).toBe(true);
      expect(fixture.componentInstance.showing()).toBe(false);
    },
  );
});
