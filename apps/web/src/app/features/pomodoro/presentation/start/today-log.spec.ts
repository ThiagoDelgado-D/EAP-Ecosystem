import {
  buildBreak,
  buildFreeSegment,
  buildResourceSegment,
  buildSession,
  emptyHistory,
} from '@features/pomodoro/application/mocks/pomodoro-history.fixtures';
import { SEGMENT_TARGET_KIND } from '@features/pomodoro/domain/pomodoro.model';
import { TODAY_LOG_KIND, TODAY_LOG_STATUS, buildTodayLog } from './today-log';

function todayAt(hours: number, minutes = 0): Date {
  const date = new Date();
  date.setHours(hours, minutes, 0, 0);
  return date;
}

function minutesAfter(reference: Date, minutes: number): Date {
  return new Date(reference.getTime() + minutes * 60_000);
}

const now = todayAt(15);

describe('buildTodayLog', () => {
  test('should interleave today’s focus blocks and breaks, newest first', () => {
    const morningBlock = buildSession(todayAt(9));
    const morningBreak = buildBreak(todayAt(9, 30), 300);
    const afternoonBlock = buildSession(todayAt(10));
    const yesterdayBlock = buildSession(minutesAfter(todayAt(9), -24 * 60));
    const history = emptyHistory();
    history.sessions.push(morningBlock, afternoonBlock, yesterdayBlock);
    history.breaks.push(morningBreak);

    const log = buildTodayLog(history, now);

    expect(log.map((entry) => entry.id)).toEqual([afternoonBlock.id, morningBreak.id, morningBlock.id]);
    expect(log.map((entry) => entry.kind)).toEqual([TODAY_LOG_KIND.FOCUS, TODAY_LOG_KIND.BREAK, TODAY_LOG_KIND.FOCUS]);
  });

  test('should mark a block completed when its focus time reaches the planned minutes', () => {
    const fullBlock = buildSession(todayAt(9), 25);
    const history = emptyHistory();
    history.sessions.push(fullBlock);
    history.segments.push(buildFreeSegment(fullBlock.id, 0, 25 * 60));

    const [entry] = buildTodayLog(history, now);

    expect(entry.status).toBe(TODAY_LOG_STATUS.COMPLETED);
    expect(entry.actualMin).toBe(25);
    expect(entry.plannedMin).toBe(25);
  });

  test('should mark a block ended early when it closed before the planned minutes', () => {
    const shortBlock = buildSession(todayAt(9), 50);
    shortBlock.completedAt = minutesAfter(shortBlock.startedAt, 20);
    const history = emptyHistory();
    history.sessions.push(shortBlock);
    history.segments.push(buildFreeSegment(shortBlock.id, 0, 20 * 60));

    const [entry] = buildTodayLog(history, now);

    expect(entry.status).toBe(TODAY_LOG_STATUS.ENDED_EARLY);
    expect(entry.actualMin).toBe(20);
  });

  test('should count the open segment of a running block up to now', () => {
    const runningBlock = buildSession(minutesAfter(now, -12), 25);
    runningBlock.completedAt = undefined;
    const history = emptyHistory();
    history.sessions.push(runningBlock);
    history.segments.push(buildFreeSegment(runningBlock.id, 0));

    const [entry] = buildTodayLog(history, now);

    expect(entry.status).toBe(TODAY_LOG_STATUS.IN_PROGRESS);
    expect(entry.actualMin).toBe(12);
  });

  test('should name a block after the material it spent the most time on', () => {
    const mixedBlock = buildSession(todayAt(9), 30);
    const mainResourceId = crypto.randomUUID();
    const history = emptyHistory();
    history.sessions.push(mixedBlock);
    history.segments.push(
      buildFreeSegment(mixedBlock.id, 0, 5 * 60),
      buildResourceSegment(mixedBlock.id, mainResourceId, 5 * 60, 30 * 60),
    );

    const [entry] = buildTodayLog(history, now);

    expect(entry.target).toEqual({ kind: SEGMENT_TARGET_KIND.RESOURCE, resourceId: mainResourceId });
  });

  test('should show a break as in progress until its planned end', () => {
    const runningBreak = buildBreak(minutesAfter(now, -3), 600);
    runningBreak.endedAt = undefined;
    const history = emptyHistory();
    history.breaks.push(runningBreak);

    const [entry] = buildTodayLog(history, now);

    expect(entry.status).toBe(TODAY_LOG_STATUS.IN_PROGRESS);
    expect(entry.actualMin).toBe(3);
  });

  test('should treat a break that was never closed as finished at its planned end', () => {
    const forgottenBreak = buildBreak(todayAt(11), 600);
    forgottenBreak.endedAt = undefined;
    const history = emptyHistory();
    history.breaks.push(forgottenBreak);

    const [entry] = buildTodayLog(history, now);

    expect(entry.status).toBe(TODAY_LOG_STATUS.COMPLETED);
    expect(entry.actualMin).toBe(10);
  });

  test('should mark a break ended early when it was closed before its planned end', () => {
    const cutBreak = buildBreak(todayAt(11), 600);
    cutBreak.endedAt = minutesAfter(cutBreak.startedAt, 4);
    const history = emptyHistory();
    history.breaks.push(cutBreak);

    const [entry] = buildTodayLog(history, now);

    expect(entry.status).toBe(TODAY_LOG_STATUS.ENDED_EARLY);
    expect(entry.actualMin).toBe(4);
    expect(entry.plannedMin).toBe(10);
  });
});
