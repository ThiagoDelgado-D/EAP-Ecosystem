import { randomBytes } from "node:crypto";
import { EventEmitter } from "node:events";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { ApiMessage, BackupPlaces, ShellMessage } from "desktop-channel";
import {
  ApiExitedError,
  ApiStartTimeoutError,
  ApiStartupFailedError,
} from "../common/api-process.errors.js";
import type { ApiLaunch } from "../common/api-process.types.js";
import { deriveShellSecrets } from "../../database-key/index.js";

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

const electron = vi.hoisted(() => ({ fork: vi.fn() }));

vi.mock("electron", () => ({ utilityProcess: { fork: electron.fork } }));

const { announceNewRecoveryKey, handSecondBackupFolder, stopApi } =
  await import("./utility-api-process.js");
const { API_START_TIMEOUT_MS, startApi } = await import("../index.js");

const launch: ApiLaunch = {
  entry: "/cauce/api/main.js",
  workingDirectory: "/cauce/api",
  webDist: "/cauce/web",
  databasePath: "/home/learner/.config/Cauce/cauce.db",
};

const databaseKey = randomBytes(32).toString("hex");
const secrets = deriveShellSecrets(databaseKey);

const backupPlaces: BackupPlaces = {
  localFolder: "/home/learner/.config/Cauce/backups",
  secondFolder: null,
  wrappedKeyFile: "/home/learner/.config/Cauce/wrapped-database-key.json",
  appVersion: "1.0.0",
  computerName: null,
};

const assignedPort = 49_152 + Math.floor(Math.random() * 16_000);

describe("startApi", () => {
  let api: FakeApiProcess;

  beforeEach(() => {
    vi.useFakeTimers();
    api = new FakeApiProcess();
    electron.fork.mockReset().mockReturnValue(api);
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  const reportListening = () => {
    const listening: ApiMessage = { type: "listening", port: assignedPort };
    api.emit("message", listening);
  };

  it("should start the API from its entry in its working directory", () => {
    void startApi(launch, secrets, backupPlaces);

    expect(electron.fork).toHaveBeenCalledWith(
      launch.entry,
      [],
      expect.objectContaining({ cwd: launch.workingDirectory }),
    );
  });

  it("should resolve with the origin of the port the API reports", async () => {
    const starting = startApi(launch, secrets, backupPlaces);

    reportListening();

    await expect(starting).resolves.toMatchObject({
      origin: `http://127.0.0.1:${assignedPort}`,
    });
  });

  it("should keep waiting for the port when another message arrives first", async () => {
    const starting = startApi(launch, secrets, backupPlaces);
    const unrelatedAnswer: ApiMessage = { type: "no-profile" };

    api.emit("message", unrelatedAnswer);
    reportListening();

    await expect(starting).resolves.toMatchObject({
      origin: `http://127.0.0.1:${assignedPort}`,
    });
  });

  it("should hand its secrets over the channel when the API asks for them", () => {
    void startApi(launch, secrets, backupPlaces);

    const request: ApiMessage = { type: "secrets-request" };
    api.emit("message", request);

    expect(api.received).toEqual([{ type: "secrets", secrets }]);
  });

  it("should tell the API where backups go when it asks", () => {
    void startApi(launch, secrets, backupPlaces);

    const request: ApiMessage = { type: "backup-places-request" };
    api.emit("message", request);

    expect(api.received).toEqual([{ type: "backup-places", places: backupPlaces }]);
  });

  it("should give back an error when the API exits before it listens", async () => {
    const starting = startApi(launch, secrets, backupPlaces);

    api.emit("exit", 1);

    await expect(starting).resolves.toBeInstanceOf(ApiExitedError);
  });

  it("should give back the reason the API gives when it can't start, and stop it", async () => {
    const starting = startApi(launch, secrets, backupPlaces);

    const failure: ApiMessage = { type: "startup-failed", reason: "a migration failed" };
    api.emit("message", failure);

    await expect(starting).resolves.toEqual(
      new ApiStartupFailedError(failure.reason),
    );
    expect(api.killed).toBe(true);
  });

  it("should stop waiting for an API that doesn't start in time", async () => {
    const starting = startApi(launch, secrets, backupPlaces);

    vi.advanceTimersByTime(API_START_TIMEOUT_MS);

    await expect(starting).resolves.toBeInstanceOf(ApiStartTimeoutError);
    expect(api.killed).toBe(true);
  });

  it("should leave a started API running once the wait is over", async () => {
    const starting = startApi(launch, secrets, backupPlaces);
    reportListening();
    await starting;

    vi.advanceTimersByTime(API_START_TIMEOUT_MS);

    expect(api.killed).toBe(false);
  });
});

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
