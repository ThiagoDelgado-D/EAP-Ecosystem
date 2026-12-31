import { TestBed } from '@angular/core/testing';
import type { HostFacts, RestartToUpdateOutcome, Unsubscribe, UpdateStatus } from 'desktop-channel';
import { EVERYTHING_SUPPORTED } from '../../host.fixtures';
import { HostShell } from '../../host-shell';
import { RelaunchNoticeComponent } from './relaunch-notice.component';

describe('RelaunchNoticeComponent', () => {
  let announce: (status: UpdateStatus) => void;
  const host = {
    getHostFacts: vi.fn<() => Promise<HostFacts>>(),
    getUpdateStatus: vi.fn<() => Promise<UpdateStatus>>(),
    restartToUpdate: vi.fn<() => Promise<RestartToUpdateOutcome>>(),
    onUpdateStatus: vi.fn<(listener: (status: UpdateStatus) => void) => Unsubscribe>(),
  };

  async function renderWith(status: UpdateStatus) {
    host.getHostFacts.mockResolvedValue(EVERYTHING_SUPPORTED);
    host.getUpdateStatus.mockResolvedValue(status);
    const fixture = TestBed.createComponent(RelaunchNoticeComponent);
    await fixture.componentInstance.ngOnInit();
    fixture.detectChanges();
    return fixture;
  }

  const textOf = (fixture: { nativeElement: HTMLElement }) =>
    fixture.nativeElement.textContent?.replace(/\s+/g, ' ').trim() ?? '';

  const relaunchButton = (fixture: { nativeElement: HTMLElement }) =>
    fixture.nativeElement.querySelector('button') as HTMLButtonElement;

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

  test('names the version that is ready and offers to relaunch', async () => {
    const fixture = await renderWith({ state: 'ready', version: '1.0.6' });

    expect(textOf(fixture)).toBe('Cauce 1.0.6 is ready Relaunch');
  });

  test.each<UpdateStatus>([
    { state: 'idle' },
    { state: 'downloading', version: '1.0.7' },
    { state: 'failed' },
  ])('stays out of the way while nothing is ready ($state)', async (status) => {
    const fixture = await renderWith(status);

    expect(textOf(fixture)).toBe('');
  });

  test('shows up when the shell announces a version is ready', async () => {
    const fixture = await renderWith({ state: 'downloading', version: '1.1.0' });

    announce({ state: 'ready', version: '1.1.0' });
    fixture.detectChanges();

    expect(textOf(fixture)).toContain('Cauce 1.1.0 is ready');
  });

  test('asks the shell to restart into the new version', async () => {
    host.restartToUpdate.mockReturnValue(new Promise(() => undefined));
    const fixture = await renderWith({ state: 'ready', version: '1.0.8' });

    relaunchButton(fixture).click();
    fixture.detectChanges();

    expect(host.restartToUpdate).toHaveBeenCalledOnce();
    expect(relaunchButton(fixture).disabled).toBe(true);
  });
});
