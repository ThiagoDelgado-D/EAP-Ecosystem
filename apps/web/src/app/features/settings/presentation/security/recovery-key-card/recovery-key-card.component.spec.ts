import { TestBed } from '@angular/core/testing';
import type { RecoveryKeyOutcome, RecoveryKeyStatus } from 'desktop-channel';
import { HostShell } from '@core/host/host-shell';
import { RecoveryKeyStatusStore } from '@core/host/recovery-key-status.store';
import { RecoveryKeyCardComponent } from './recovery-key-card.component';

describe('RecoveryKeyCardComponent', () => {
  const host = {
    showRecoveryKey: vi.fn<() => Promise<RecoveryKeyOutcome>>(),
    testRecoveryKey: vi.fn<() => Promise<RecoveryKeyOutcome>>(),
    replaceRecoveryKey: vi.fn<() => Promise<RecoveryKeyOutcome>>(),
  };

  function render(status: Exclude<RecoveryKeyStatus, 'none'>) {
    TestBed.inject(RecoveryKeyStatusStore).status.set(status);
    const fixture = TestBed.createComponent(RecoveryKeyCardComponent);
    fixture.detectChanges();
    return fixture;
  }

  beforeEach(() => {
    vi.resetAllMocks();
    TestBed.configureTestingModule({ providers: [{ provide: HostShell, useValue: host }] });
  });

  test('offers only to show a key that was never confirmed', () => {
    const text = render('pending').nativeElement.textContent;

    expect(text).toContain('Not saved yet');
    expect(text).toContain('Show my recovery key');
    expect(text).not.toContain('Test my recovery key');
  });

  test('offers to test or replace a confirmed key', () => {
    const text = render('confirmed').nativeElement.textContent;

    expect(text).toContain('Saved');
    expect(text).toContain('Test my recovery key');
    expect(text).toContain('Create a new one');
  });

  test('turns confirmed once the pending key is confirmed in the shell', async () => {
    const fixture = render('pending');
    host.showRecoveryKey.mockResolvedValue('confirmed');

    await fixture.componentInstance.show();

    expect(fixture.componentInstance.status()).toBe('confirmed');
    expect(fixture.componentInstance.done()).toBe('Your recovery key is saved.');
  });

  test('says the key works when the test passes', async () => {
    const fixture = render('confirmed');
    host.testRecoveryKey.mockResolvedValue('confirmed');

    await fixture.componentInstance.test();

    expect(fixture.componentInstance.done()).toBe('Your recovery key works.');
  });

  test('says the new key is saved once it replaces the old one', async () => {
    const fixture = render('confirmed');
    host.replaceRecoveryKey.mockResolvedValue('confirmed');

    await fixture.componentInstance.replace();

    expect(fixture.componentInstance.done()).toContain('Your new recovery key is saved.');
  });

  test.each<[string, 'show' | 'test' | 'replace', RecoveryKeyOutcome]>([
    ['a pending key left for later', 'show', 'later'],
    ['a test whose window was closed', 'test', 'closed'],
    ['a replacement that was cancelled', 'replace', 'closed'],
  ])('says nothing after %s', async (_, action, outcome) => {
    const fixture = render(action === 'show' ? 'pending' : 'confirmed');
    host.showRecoveryKey.mockResolvedValue(outcome);
    host.testRecoveryKey.mockResolvedValue(outcome);
    host.replaceRecoveryKey.mockResolvedValue(outcome);

    await fixture.componentInstance[action]();

    expect(fixture.componentInstance.done()).toBeNull();
    expect(fixture.componentInstance.busy()).toBe(false);
  });

  test("is busy while the shell's window is open", async () => {
    const fixture = render('confirmed');
    host.testRecoveryKey.mockReturnValue(new Promise(() => undefined));

    void fixture.componentInstance.test();

    expect(fixture.componentInstance.busy()).toBe(true);
  });

  test('follows a key confirmed from the reminder', () => {
    const fixture = render('pending');

    TestBed.inject(RecoveryKeyStatusStore).status.set('confirmed');
    fixture.detectChanges();

    expect(fixture.nativeElement.textContent).toContain('Test my recovery key');
  });
});
