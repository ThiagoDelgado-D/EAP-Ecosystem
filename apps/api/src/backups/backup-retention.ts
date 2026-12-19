import type { BackupEnvelope } from "./backup-envelope.js";

export interface ListedBackup {
  path: string;
  envelope: BackupEnvelope;
}

export const RETENTION = { daily: 7, weekly: 4, monthly: 3 };

type PeriodOf = (takenAt: Date) => string;

export const dayOf: PeriodOf = (takenAt) =>
  `${takenAt.getFullYear()}-${takenAt.getMonth()}-${takenAt.getDate()}`;

const daysSinceMonday = (weekday: number): number => (weekday + 6) % 7;

const weekOf: PeriodOf = (takenAt) => {
  const monday = new Date(
    takenAt.getFullYear(),
    takenAt.getMonth(),
    takenAt.getDate() - daysSinceMonday(takenAt.getDay()),
  );
  return dayOf(monday);
};

const monthOf: PeriodOf = (takenAt) =>
  `${takenAt.getFullYear()}-${takenAt.getMonth()}`;

const takenAtOf = (backup: ListedBackup): Date =>
  new Date(backup.envelope.takenAt);

const newestPerPeriod = (
  newestFirst: ListedBackup[],
  periodOf: PeriodOf,
  periods: number,
): ListedBackup[] => {
  const seenPeriods = new Set<string>();
  const kept: ListedBackup[] = [];
  for (const backup of newestFirst) {
    if (seenPeriods.size === periods) break;
    const period = periodOf(takenAtOf(backup));
    if (seenPeriods.has(period)) continue;
    seenPeriods.add(period);
    kept.push(backup);
  }
  return kept;
};

export const backupsToKeep = (backups: ListedBackup[]): Set<string> => {
  const newestFirst = [...backups].sort(
    (newer, older) => takenAtOf(older).getTime() - takenAtOf(newer).getTime(),
  );
  const lastBeforeMigrating = newestFirst.find(
    (backup) => backup.envelope.reason.type === "before-migrating",
  );

  const kept = [
    ...newestPerPeriod(newestFirst, dayOf, RETENTION.daily),
    ...newestPerPeriod(newestFirst, weekOf, RETENTION.weekly),
    ...newestPerPeriod(newestFirst, monthOf, RETENTION.monthly),
    ...(lastBeforeMigrating ? [lastBeforeMigrating] : []),
  ];
  return new Set(kept.map((backup) => backup.path));
};
