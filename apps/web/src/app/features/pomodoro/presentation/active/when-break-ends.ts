import { effect, untracked } from '@angular/core';
import type { PomodoroSessionStore } from '@features/pomodoro/application/pomodoro-session.store';

export function whenBreakEnds(store: PomodoroSessionStore, onEnded: () => void): void {
  let wasOnBreak = untracked(store.phase) === 'break';
  effect(() => {
    const onBreak = store.phase() === 'break';
    if (wasOnBreak && !onBreak) untracked(onEnded);
    wasOnBreak = onBreak;
  });
}
