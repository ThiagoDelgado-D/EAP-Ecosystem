import { EventEmitter } from "node:events";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import type { ShellMessage } from "desktop-channel";
import { handSecondBackupFolder } from "./utility-api-process.js";

class FakeApiProcess extends EventEmitter {
  readonly received: ShellMessage[] = [];

  killed = false;

  postMessage(message: ShellMessage): void {
    this.received.push(message);
  }

  kill(): boolean {
    this.killed = true;
    return true;
  }
}

describe("handSecondBackupFolder", () => {
  it("should hand the API the second folder the learner chose", () => {
    const api = new FakeApiProcess();
    const chosenDriveFolder = join(tmpdir(), "Google Drive", "Cauce");

    handSecondBackupFolder(api as never, chosenDriveFolder);

    expect(api.received).toEqual([
      { type: "second-backup-folder", folder: chosenDriveFolder },
    ]);
  });
});
