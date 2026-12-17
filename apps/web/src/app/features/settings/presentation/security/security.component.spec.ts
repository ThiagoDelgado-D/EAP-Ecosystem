import { TestBed } from '@angular/core/testing';
import type { RecoveryKeyStatus } from 'desktop-channel';
import { HostShell } from '@core/host/host-shell';
import { SecurityComponent } from './security.component';

describe('SecurityComponent', () => {
  const host = { getRecoveryKeyStatus: vi.fn<() => Promise<RecoveryKeyStatus>>() };

  async function renderWith(status: RecoveryKeyStatus) {
    host.getRecoveryKeyStatus.mockResolvedValue(status);
    const fixture = TestBed.createComponent(SecurityComponent);
    await fixture.componentInstance.ngOnInit();
    fixture.detectChanges();
    return fixture.nativeElement.textContent as string;
  }

  beforeEach(() => {
    vi.resetAllMocks();
    TestBed.configureTestingModule({ providers: [{ provide: HostShell, useValue: host }] });
  });

  test('shows the recovery key where the host has one', async () => {
    expect(await renderWith('confirmed')).toContain('Recovery key');
  });

  test('keeps the placeholder where there is no recovery key', async () => {
    const text = await renderWith('none');

    expect(text).toContain('Coming soon');
    expect(text).not.toContain('Recovery key');
  });
});
