import { TestBed } from '@angular/core/testing';
import { PomodoroSessionStore } from '@features/pomodoro/application/pomodoro-session.store';
import { expect, vi, type Mock } from 'vitest';

export async function expectBreakRunningOutToReturnToStart(
  store: PomodoroSessionStore,
  navigateByUrl: Mock,
): Promise<void> {
  await store.start({ plannedMin: 25, target: { kind: 'free' } });
  await store.startBreak();
  TestBed.tick();

  vi.advanceTimersByTime(store.breakRemainingSec() * 1000);
  TestBed.tick();

  await vi.waitFor(() => expect(store.phase()).toBe('focus'));
  TestBed.tick();
  expect(navigateByUrl).toHaveBeenCalledWith('/pomodoro');
}
