import type { LearningResource } from '@features/learning-resource/domain/learning-resource.model';
import { SEGMENT_TARGET_KIND } from '@features/pomodoro/domain/pomodoro.model';
import { TODAY_LOG_KIND, TODAY_LOG_STATUS, type TodayLogEntry } from './today-log';
import { toTodayLogRow } from './today-log-row';

const now = new Date();
now.setHours(15, 0, 0, 0);

function minutesBefore(minutes: number): Date {
  return new Date(now.getTime() - minutes * 60_000);
}

function buildEntry(kind: TodayLogEntry['kind'], status: TodayLogEntry['status']): TodayLogEntry {
  return {
    id: crypto.randomUUID(),
    kind,
    startedAt: minutesBefore(40),
    plannedMin: 25,
    actualMin: 18,
    status,
    target: null,
  };
}

describe('toTodayLogRow', () => {
  test('should title a block after its resource and link to it', () => {
    const studiedResource = { id: crypto.randomUUID(), title: 'Offline-first data layer' } as LearningResource;
    const resourceBlock = buildEntry(TODAY_LOG_KIND.FOCUS, TODAY_LOG_STATUS.COMPLETED);
    resourceBlock.target = { kind: SEGMENT_TARGET_KIND.RESOURCE, resourceId: studiedResource.id };

    const row = toTodayLogRow(resourceBlock, [], [studiedResource], now);

    expect(row.title).toBe(studiedResource.title);
    expect(row.resourceId).toBe(studiedResource.id);
  });

  test('should title a block without material as free focus with no link', () => {
    const freeBlock = buildEntry(TODAY_LOG_KIND.FOCUS, TODAY_LOG_STATUS.COMPLETED);

    const row = toTodayLogRow(freeBlock, [], [], now);

    expect(row.title).toBe('Free focus');
    expect(row.resourceId).toBeNull();
  });

  test('should title a break as a break', () => {
    const pause = buildEntry(TODAY_LOG_KIND.BREAK, TODAY_LOG_STATUS.COMPLETED);

    expect(toTodayLogRow(pause, [], [], now).title).toBe('Break');
  });

  test('should show actual against planned minutes once an entry has ended', () => {
    const shortBlock = buildEntry(TODAY_LOG_KIND.FOCUS, TODAY_LOG_STATUS.ENDED_EARLY);

    const row = toTodayLogRow(shortBlock, [], [], now);

    expect(row.subtitle).toContain(`${shortBlock.actualMin}m of ${shortBlock.plannedMin}m`);
    expect(row.statusLabel).toBe('ended early');
  });

  test('should show how long ago a running entry started', () => {
    const runningBlock = buildEntry(TODAY_LOG_KIND.FOCUS, TODAY_LOG_STATUS.IN_PROGRESS);

    const row = toTodayLogRow(runningBlock, [], [], now);

    expect(row.subtitle).toContain('in progress · started 40m ago');
  });
});
