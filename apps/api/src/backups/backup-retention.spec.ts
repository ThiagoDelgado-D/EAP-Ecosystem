import { sqliteMigrations } from "../database/migrations/sqlite/index.js";
import { backupsToKeep, type ListedBackup } from "./backup-retention.js";
import {
  backupTakenOn,
  dailyBackupsBetween,
  LATE_EVENING,
  MORNING,
  onDay,
} from "./testing/backup-fixtures.js";

const [baselineMigration, catalogMigration, optionalNamesMigration] =
  sqliteMigrations;

const keptDays = (backups: ListedBackup[]): string[] => {
  const kept = backupsToKeep(backups);
  return backups
    .filter((backup) => kept.has(backup.path))
    .map((backup) => {
      const takenAt = new Date(backup.envelope.takenAt);
      return `${takenAt.getMonth() + 1}/${takenAt.getDate()}`;
    });
};

describe("backupsToKeep", () => {
  it("keeps nothing when there are no backups", () => {
    expect(backupsToKeep([])).toEqual(new Set());
  });

  it("keeps 7 days, 4 weeks and 3 months out of a quarter of daily backups", () => {
    const quarter = dailyBackupsBetween(onDay(2027, 1, 1), onDay(2027, 3, 31));

    expect(keptDays(quarter)).toEqual([
      "1/31",
      "2/28",
      "3/14",
      "3/21",
      "3/25",
      "3/26",
      "3/27",
      "3/28",
      "3/29",
      "3/30",
      "3/31",
    ]);
  });

  it("counts only days that have a backup, so a gap keeps 7 daily copies", () => {
    const beforeTwoWeeksAway = dailyBackupsBetween(
      onDay(2027, 6, 1),
      onDay(2027, 6, 10),
    );
    const backAfterTwoWeeks = backupTakenOn(onDay(2027, 6, 25));

    expect(keptDays([...beforeTwoWeeksAway, backAfterTwoWeeks])).toEqual([
      "6/5",
      "6/6",
      "6/7",
      "6/8",
      "6/9",
      "6/10",
      "6/25",
    ]);
  });

  it("keeps the newer of two backups taken the same day", () => {
    const morning = backupTakenOn(onDay(2027, 2, 3, MORNING));
    const evening = backupTakenOn(onDay(2027, 2, 3, LATE_EVENING));

    expect(backupsToKeep([morning, evening])).toEqual(new Set([evening.path]));
  });

  it("treats Sunday and the next Monday as different weeks", () => {
    const sunday = backupTakenOn(onDay(2027, 3, 7));
    const monday = backupTakenOn(onDay(2027, 3, 8));
    const laterMondays = [15, 22, 29].map((day) =>
      backupTakenOn(onDay(2027, 3, day)),
    );

    const kept = backupsToKeep([sunday, monday, ...laterMondays]);

    expect(kept.has(sunday.path)).toBe(true);
    expect(kept.has(monday.path)).toBe(true);
  });

  it("always keeps the last backup taken before migrating", () => {
    const beforeTheUpdate = backupTakenOn(onDay(2027, 3, 31, MORNING), {
      type: "before-migrating",
      fromSchema: catalogMigration.name,
      toSchema: optionalNamesMigration.name,
    });
    const dailyAfterTheUpdate = backupTakenOn(onDay(2027, 3, 31, LATE_EVENING));

    const kept = backupsToKeep([beforeTheUpdate, dailyAfterTheUpdate]);

    expect(kept).toEqual(
      new Set([beforeTheUpdate.path, dailyAfterTheUpdate.path]),
    );
  });

  it("keeps only the newest of several backups taken before migrating", () => {
    const quarter = dailyBackupsBetween(onDay(2027, 1, 1), onDay(2027, 3, 31));
    const earlierUpdate = backupTakenOn(onDay(2027, 1, 10, LATE_EVENING), {
      type: "before-migrating",
      fromSchema: baselineMigration.name,
      toSchema: catalogMigration.name,
    });
    const laterUpdate = backupTakenOn(onDay(2027, 2, 10, LATE_EVENING), {
      type: "before-migrating",
      fromSchema: catalogMigration.name,
      toSchema: optionalNamesMigration.name,
    });

    const kept = backupsToKeep([...quarter, earlierUpdate, laterUpdate]);

    expect(kept.has(laterUpdate.path)).toBe(true);
    expect(kept.has(earlierUpdate.path)).toBe(false);
  });

  it("doesn't depend on the order the backups were listed in", () => {
    const quarter = dailyBackupsBetween(onDay(2027, 1, 1), onDay(2027, 3, 31));

    expect(backupsToKeep([...quarter].reverse())).toEqual(
      backupsToKeep(quarter),
    );
  });
});
