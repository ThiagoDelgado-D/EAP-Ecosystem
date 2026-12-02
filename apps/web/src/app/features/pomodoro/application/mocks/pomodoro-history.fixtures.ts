import {
  SEGMENT_TARGET_KIND,
  type Break,
  type HistorySnapshot,
  type Segment,
  type Session,
} from '@features/pomodoro/domain/pomodoro.model';

export function buildSession(startedAt: Date, plannedMin = 25): Session {
  return {
    id: crypto.randomUUID(),
    userId: 'user-1',
    startedAt,
    completedAt: new Date(startedAt.getTime() + plannedMin * 60_000),
    plannedMin,
  };
}

export function buildBreak(startedAt: Date, durationSec: number): Break {
  return {
    id: crypto.randomUUID(),
    userId: 'user-1',
    startedAt,
    durationSec,
    endedAt: new Date(startedAt.getTime() + durationSec * 1000),
  };
}

export function buildFreeSegment(sessionId: string, startSec: number, endSec?: number): Segment {
  return { id: crypto.randomUUID(), sessionId, startSec, endSec, targetKind: SEGMENT_TARGET_KIND.FREE };
}

export function buildResourceSegment(
  sessionId: string,
  resourceId: string,
  startSec: number,
  endSec?: number,
): Segment {
  return {
    id: crypto.randomUUID(),
    sessionId,
    startSec,
    endSec,
    targetKind: SEGMENT_TARGET_KIND.RESOURCE,
    resourceId,
  };
}

export function emptyHistory(): HistorySnapshot {
  return { sessions: [], segments: [], breaks: [] };
}
