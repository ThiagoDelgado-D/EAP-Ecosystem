import { EventEmitter } from "node:events";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import type { ShellMessage } from "desktop-channel";
import {
  announceNewRecoveryKey,
  handSecondBackupFolder,
  stopApi,
} from "./utility-api-process.js";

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

describe("stopApi", () => {
  it("should ask the API to shut down and wait until it exits", async () => {
    const api = new FakeApiProcess();

    const stopping = stopApi(api as never);
    api.emit("exit", 0);
    await stopping;

    expect(api.received).toEqual([{ type: "shutdown" }]);
  });
});

describe("announceNewRecoveryKey", () => {
  it("should tell the API that a new recovery key was written", () => {
    const api = new FakeApiProcess();

    announceNewRecoveryKey(api as never);

    expect(api.received).toEqual([{ type: "new-recovery-key" }]);
  });
});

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
