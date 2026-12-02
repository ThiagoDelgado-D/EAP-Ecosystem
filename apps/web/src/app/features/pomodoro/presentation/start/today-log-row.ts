import type { LearningResource } from '@features/learning-resource/domain/learning-resource.model';
import type { PickerPathGroup } from '@features/pomodoro/application/pomodoro-picker.model';
import { SEGMENT_TARGET_KIND, type SegmentTarget } from '@features/pomodoro/domain/pomodoro.model';
import { describeTargetLabel } from './target-description';
import { TODAY_LOG_KIND, TODAY_LOG_STATUS, type TodayLogEntry, type TodayLogKind, type TodayLogStatus } from './today-log';

export interface TodayLogRow {
  id: string;
  kind: TodayLogKind;
  title: string;
  subtitle: string;
  status: TodayLogStatus;
  statusLabel: string;
  resourceId: string | null;
}

const STATUS_LABEL: Record<TodayLogStatus, string> = {
  [TODAY_LOG_STATUS.COMPLETED]: 'completed',
  [TODAY_LOG_STATUS.ENDED_EARLY]: 'ended early',
  [TODAY_LOG_STATUS.IN_PROGRESS]: 'in progress',
};

function clockTime(date: Date): string {
  return date.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' });
}

function startedAgo(startedAt: Date, now: Date): string {
  const minutes = Math.floor((now.getTime() - startedAt.getTime()) / 60_000);
  if (minutes < 1) return 'started just now';
  return `started ${minutes}m ago`;
}

function linkedResourceId(target: SegmentTarget | null): string | null {
  if (!target || target.kind === SEGMENT_TARGET_KIND.FREE) return null;
  return target.resourceId ?? null;
}

function entryTitle(entry: TodayLogEntry, groups: PickerPathGroup[], library: LearningResource[]): string {
  if (entry.kind === TODAY_LOG_KIND.BREAK) return 'Break';
  return describeTargetLabel(entry.target ?? { kind: SEGMENT_TARGET_KIND.FREE }, groups, library).title;
}

function entrySubtitle(entry: TodayLogEntry, now: Date): string {
  const time = clockTime(entry.startedAt);
  if (entry.status === TODAY_LOG_STATUS.IN_PROGRESS) return `${time} · in progress · ${startedAgo(entry.startedAt, now)}`;
  return `${time} · ${entry.actualMin}m of ${entry.plannedMin}m`;
}

export function toTodayLogRow(
  entry: TodayLogEntry,
  groups: PickerPathGroup[],
  library: LearningResource[],
  now: Date = new Date(),
): TodayLogRow {
  return {
    id: entry.id,
    kind: entry.kind,
    title: entryTitle(entry, groups, library),
    subtitle: entrySubtitle(entry, now),
    status: entry.status,
    statusLabel: STATUS_LABEL[entry.status],
    resourceId: linkedResourceId(entry.target),
  };
}
