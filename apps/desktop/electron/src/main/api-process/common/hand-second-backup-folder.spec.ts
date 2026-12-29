import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { handSecondBackupFolder } from "./hand-second-backup-folder.js";
import { FakeApiProcess } from "./testing/fake-api-process.js";

describe("handSecondBackupFolder", () => {
  it("should hand the API the second folder the learner chose", () => {
    const api = new FakeApiProcess();
    const chosenDriveFolder = join(tmpdir(), "Google Drive", "Cauce");

    handSecondBackupFolder({ api }, chosenDriveFolder);

    expect(api.received).toEqual([
      { type: "second-backup-folder", folder: chosenDriveFolder },
    ]);
  });
});
