import type { Break, HistorySnapshot, SegmentTarget, Session } from '@features/pomodoro/domain/pomodoro.model';
import { segmentDurationSec, segmentTotals } from '@features/pomodoro/presentation/active/segment-display';

export const TODAY_LOG_KIND = {
  FOCUS: 'focus',
  BREAK: 'break',
} as const;

export type TodayLogKind = (typeof TODAY_LOG_KIND)[keyof typeof TODAY_LOG_KIND];

export const TODAY_LOG_STATUS = {
  COMPLETED: 'completed',
  ENDED_EARLY: 'ended-early',
  IN_PROGRESS: 'in-progress',
} as const;

export type TodayLogStatus = (typeof TODAY_LOG_STATUS)[keyof typeof TODAY_LOG_STATUS];

export interface TodayLogEntry {
  id: string;
  kind: TodayLogKind;
  startedAt: Date;
  plannedMin: number;
  actualMin: number;
  status: TodayLogStatus;
  target: SegmentTarget | null;
}

function elapsedSecSince(startedAt: Date, now: Date): number {
  return Math.max(0, Math.floor((now.getTime() - startedAt.getTime()) / 1000));
}

function toFocusEntry(session: Session, history: HistorySnapshot, now: Date): TodayLogEntry {
  const segments = history.segments.filter((segment) => segment.sessionId === session.id);
  const elapsedSec = elapsedSecSince(session.startedAt, session.completedAt ?? now);
  const focusSec = segments.reduce((total, segment) => total + segmentDurationSec(segment, elapsedSec), 0);
  const actualMin = Math.round(focusSec / 60);
  const mainTarget = segmentTotals(segments, elapsedSec)[0]?.target ?? null;

  return {
    id: session.id,
    kind: TODAY_LOG_KIND.FOCUS,
    startedAt: session.startedAt,
    plannedMin: session.plannedMin,
    actualMin,
    status: focusStatus(session, actualMin),
    target: mainTarget,
  };
}

function focusStatus(session: Session, actualMin: number): TodayLogStatus {
  if (!session.completedAt) return TODAY_LOG_STATUS.IN_PROGRESS;
  if (session.autoCompleted || actualMin >= session.plannedMin) return TODAY_LOG_STATUS.COMPLETED;
  return TODAY_LOG_STATUS.ENDED_EARLY;
}

function toBreakEntry(pause: Break, now: Date): TodayLogEntry {
  const plannedEnd = new Date(pause.startedAt.getTime() + pause.durationSec * 1000);
  const actualEnd = pause.endedAt ?? (now < plannedEnd ? now : plannedEnd);
  const plannedMin = Math.round(pause.durationSec / 60);
  const actualMin = Math.round(elapsedSecSince(pause.startedAt, actualEnd) / 60);

  return {
    id: pause.id,
    kind: TODAY_LOG_KIND.BREAK,
    startedAt: pause.startedAt,
    plannedMin,
    actualMin,
    status: breakStatus(pause, now, plannedEnd, actualMin, plannedMin),
    target: null,
  };
}

function breakStatus(pause: Break, now: Date, plannedEnd: Date, actualMin: number, plannedMin: number): TodayLogStatus {
  if (!pause.endedAt && now < plannedEnd) return TODAY_LOG_STATUS.IN_PROGRESS;
  if (actualMin < plannedMin) return TODAY_LOG_STATUS.ENDED_EARLY;
  return TODAY_LOG_STATUS.COMPLETED;
}

function isSameDay(date: Date, now: Date): boolean {
  return date.toDateString() === now.toDateString();
}

export function buildTodayLog(history: HistorySnapshot, now: Date): TodayLogEntry[] {
  const focusEntries = history.sessions
    .filter((session) => isSameDay(session.startedAt, now))
    .map((session) => toFocusEntry(session, history, now));
  const breakEntries = history.breaks
    .filter((pause) => isSameDay(pause.startedAt, now))
    .map((pause) => toBreakEntry(pause, now));

  return focusEntries.concat(breakEntries).sort((a, b) => b.startedAt.getTime() - a.startedAt.getTime());
}
