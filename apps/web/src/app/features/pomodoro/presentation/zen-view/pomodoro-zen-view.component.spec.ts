import { TestBed } from '@angular/core/testing';
import { MatDialog, MatDialogRef } from '@angular/material/dialog';
import { PomodoroSessionStore } from '@features/pomodoro/application/pomodoro-session.store';
import { PomodoroOverlayHostService } from '@features/pomodoro/application/pomodoro-overlay-host.service';
import { createPomodoroComponentTestProviders } from '@features/pomodoro/application/mocks/pomodoro-component-test-providers';
import { expectExtendBreakFlash } from '@features/pomodoro/application/mocks/expect-extend-break-flash';
import { expectFailedFinishBreakToStay } from '@features/pomodoro/application/mocks/expect-failed-finish-break';
import { expectBreakRunningOutToReturnToStart } from '@features/pomodoro/application/mocks/expect-break-end-returns-to-start';
import { PomodoroZenViewComponent, POMODORO_ZEN_KEY } from './pomodoro-zen-view.component';

function setup() {
  const navigateByUrl = vi.fn();
  const { providers } = createPomodoroComponentTestProviders(navigateByUrl);

  TestBed.configureTestingModule({ providers });

  const store = TestBed.inject(PomodoroSessionStore);
  const overlayHost = TestBed.inject(PomodoroOverlayHostService);
  const hide = vi.spyOn(overlayHost, 'hide');
  const fixture = TestBed.createComponent(PomodoroZenViewComponent);
  return { component: fixture.componentInstance, fixture, store, hide, navigateByUrl };
}

describe('PomodoroZenViewComponent', () => {
  afterEach(() => {
    vi.useRealTimers();
  });

  test('should show the remaining time once a session starts', async () => {
    const { component, store } = setup();
    await store.start({ plannedMin: 25, target: { kind: 'free' } });

    expect(component.store.remainingLabel()).toBe('25:00');
  });

  test('should delegate pause toggling to the session store', async () => {
    const { component, store } = setup();
    await store.start({ plannedMin: 25, target: { kind: 'free' } });

    component.togglePause();

    expect(store.paused()).toBe(true);
  });

  test('should hide the zen overlay when exiting', () => {
    const { component, hide } = setup();

    component.exit();

    expect(hide).toHaveBeenCalledWith(POMODORO_ZEN_KEY);
  });

  test('should hide the zen overlay when pressing Escape', () => {
    const { fixture, hide } = setup();
    fixture.detectChanges();

    window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));

    expect(hide).toHaveBeenCalledWith(POMODORO_ZEN_KEY);
  });

  test('should leave the zen overlay open when Escape closes a dialog stacked on top, like the switch-material picker', () => {
    const { fixture, hide } = setup();
    fixture.detectChanges();
    const dialog = TestBed.inject(MatDialog);
    vi.spyOn(dialog, 'openDialogs', 'get').mockReturnValue([{} as MatDialogRef<unknown>]);

    window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));

    expect(hide).not.toHaveBeenCalled();
  });

  test('should hide the overlay and navigate to the end screen instead of ending directly', async () => {
    const { component, store, hide, navigateByUrl } = setup();
    await store.start({ plannedMin: 25, target: { kind: 'free' } });

    component.endSession();

    expect(hide).toHaveBeenCalledWith(POMODORO_ZEN_KEY);
    expect(store.activeSession()).not.toBeNull();
    expect(navigateByUrl).toHaveBeenCalledWith('/pomodoro/end');
  });

  test('should show the break countdown once a break starts', async () => {
    const { store } = setup();
    await store.start({ plannedMin: 25, target: { kind: 'free' } });

    await store.startBreak();

    expect(store.phase()).toBe('break');
    expect(store.breakRemainingLabel()).toBe('05:00');
  });

  test('should flag justExtended briefly when the break is extended', async () => {
    const { component, store } = setup();
    await expectExtendBreakFlash(component, store);
  });

  test('should add 5 minutes to the break when extended', async () => {
    const { component, store } = setup();
    await store.start({ plannedMin: 25, target: { kind: 'free' } });
    await store.startBreak();

    await component.extendBreak();

    expect(store.breakRemainingLabel()).toBe('10:00');
  });

  test('should hide the overlay, end the break, and navigate back to start', async () => {
    const { component, store, hide, navigateByUrl } = setup();
    await store.start({ plannedMin: 25, target: { kind: 'free' } });
    await store.startBreak();
    TestBed.tick();

    await component.finishBreak();
    TestBed.tick();

    expect(hide).toHaveBeenCalledWith(POMODORO_ZEN_KEY);
    expect(store.phase()).toBe('focus');
    expect(navigateByUrl).toHaveBeenCalledWith('/pomodoro');
  });

  test('should hide the overlay and navigate back to start when the break runs out', async () => {
    vi.useFakeTimers();
    const { store, hide, navigateByUrl } = setup();

    await expectBreakRunningOutToReturnToStart(store, navigateByUrl);

    expect(hide).toHaveBeenCalledWith(POMODORO_ZEN_KEY);
  });

  test('should keep the overlay open and report why when ending the break fails', async () => {
    const { component, store, hide, navigateByUrl } = setup();

    await expectFailedFinishBreakToStay(component, store, navigateByUrl);

    expect(hide).not.toHaveBeenCalled();
  });
});
