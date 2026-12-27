import { describe, expect, it } from "vitest";
import { BACKUP_NAME_PREFIX, backupName } from "./backup-files.js";

describe("backupName", () => {
  it("names a backup after the moment it was taken, without colons", () => {
    const takenAt = new Date();

    const name = backupName(takenAt);

    expect(name.startsWith(BACKUP_NAME_PREFIX)).toBe(true);
    expect(name).not.toContain(":");
    expect(name.slice(BACKUP_NAME_PREFIX.length)).toBe(
      takenAt.toISOString().replaceAll(":", "-"),
    );
  });
});
