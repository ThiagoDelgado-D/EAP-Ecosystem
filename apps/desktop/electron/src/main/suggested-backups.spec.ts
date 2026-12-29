import { join } from "node:path";
import { describe, expect, it, vi } from "vitest";
import {
  copyTaken,
  hoursAgo,
  unreadableCopy,
  type BackupCopy,
} from "./restore/index.js";
import { suggestedBackupsFinder } from "./suggested-backups.js";

const homeOf = (learner: string): string => join("/home", learner);

describe("suggestedBackupsFinder", () => {
  it("should say how many copies the suggested folder holds, and when the newest was taken", () => {
    const folder = join(homeOf("valentina"), "OneDrive - Personal");
    const yesterday = hoursAgo(20);
    const copies: readonly BackupCopy[] = [
      copyTaken(yesterday),
      copyTaken(hoursAgo(44)),
    ];
    const copiesIn = vi.fn().mockReturnValue(copies);

    const found = suggestedBackupsFinder({
      suggestedFolder: () => folder,
      copiesIn,
    })();

    expect(copiesIn).toHaveBeenCalledWith(folder);
    expect(found).toEqual({
      found: true,
      folderName: "OneDrive - Personal",
      count: 2,
      newestTakenAt: yesterday,
    });
  });

  it("should name the folder without the path that leads to it", () => {
    const found = suggestedBackupsFinder({
      suggestedFolder: () => join(homeOf("benjamín"), "Google Drive"),
      copiesIn: () => [copyTaken(hoursAgo(3))],
    })();

    expect(JSON.stringify(found)).not.toContain(homeOf("benjamín"));
  });

  it("should find nothing when there is no suggested folder", () => {
    const copiesIn = vi.fn();

    const found = suggestedBackupsFinder({
      suggestedFolder: () => undefined,
      copiesIn,
    })();

    expect(found).toEqual({ found: false });
    expect(copiesIn).not.toHaveBeenCalled();
  });

  it("should find nothing when the folder's copies can't be listed", () => {
    const found = suggestedBackupsFinder({
      suggestedFolder: () => join(homeOf("zoé"), "OneDrive"),
      copiesIn: () => undefined,
    })();

    expect(found).toEqual({ found: false });
  });

  it("should find nothing when none of the folder's copies can be read", () => {
    const found = suggestedBackupsFinder({
      suggestedFolder: () => join(homeOf("joaquín"), "OneDrive"),
      copiesIn: () => [unreadableCopy()],
    })();

    expect(found).toEqual({ found: false });
  });
});
