import { describe, expect, it } from "vitest";
import { backupsFoundAmong } from "./backups-found.js";
import type { BackupSchema } from "./backup-schema.js";
import type {
  ReadableBackupCopy,
  UnreadableBackupCopy,
} from "./list-backup-copies.js";

const HOUR = 60 * 60 * 1000;

const hoursAgo = (hours: number): string =>
  new Date(Date.now() - hours * HOUR).toISOString();

const copyTaken = (
  takenAt: string,
  schema: BackupSchema = "known",
): ReadableBackupCopy => ({
  backup: `cauce-backup-${crypto.randomUUID()}`,
  readable: true,
  profileId: crypto.randomUUID(),
  takenAt,
  reason: { type: "daily" },
  schema,
});

const unreadableCopy = (): UnreadableBackupCopy => ({
  backup: `cauce-backup-${crypto.randomUUID()}`,
  readable: false,
});

describe("backupsFoundAmong", () => {
  it("should find nothing in a folder without copies", () => {
    expect(backupsFoundAmong([])).toBeUndefined();
  });

  it("should find nothing when no copy can be read", () => {
    expect(
      backupsFoundAmong([unreadableCopy(), unreadableCopy()]),
    ).toBeUndefined();
  });

  it("should count only the copies that can be read", () => {
    const lastNight = hoursAgo(9);

    expect(
      backupsFoundAmong([
        copyTaken(lastNight),
        unreadableCopy(),
        copyTaken(hoursAgo(33)),
      ]),
    ).toEqual({ count: 2, newestTakenAt: lastNight });
  });

  it("should take the newest copy wherever it sits in the list", () => {
    const thisMorning = hoursAgo(2);

    expect(
      backupsFoundAmong([
        copyTaken(hoursAgo(50)),
        copyTaken(hoursAgo(26)),
        copyTaken(thisMorning),
      ]),
    ).toEqual({ count: 3, newestTakenAt: thisMorning });
  });

  it("should count a copy made by a newer Cauce, which the restore screen explains", () => {
    const newerCopy = copyTaken(hoursAgo(4), "newer");

    expect(backupsFoundAmong([newerCopy])).toEqual({
      count: 1,
      newestTakenAt: newerCopy.takenAt,
    });
  });
});
