import { randomBytes } from "node:crypto";
import { beforeEach, describe, expect, it } from "vitest";
import type { ApiMessage, BackupPlaces, ShellSecrets } from "desktop-channel";
import {
  ApiExitedError,
  ApiStartTimeoutError,
  ApiStartupFailedError,
} from "./api-process.errors.js";
import type { ApiLaunch } from "./api-process.types.js";
import { API_START_TIMEOUT_MS, startApi } from "./start-api.js";
import { FakeApiProcess } from "./testing/fake-api-process.js";
import { FakeApiProcessLauncher } from "./testing/fake-api-process-launcher.js";
import { FakeTimer } from "./testing/fake-timer.js";

const launch: ApiLaunch = {
  entry: "/cauce/api/main.js",
  workingDirectory: "/cauce/api",
  webDist: "/cauce/web",
  databasePath: "/home/learner/.config/Cauce/cauce.db",
};

const aSecret = () => randomBytes(32).toString("hex");

const secrets: ShellSecrets = {
  databaseKey: aSecret(),
  accessTokenSecret: aSecret(),
  refreshTokenSecret: aSecret(),
};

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
  let launcher: FakeApiProcessLauncher;
  let timer: FakeTimer;

  beforeEach(() => {
    api = new FakeApiProcess();
    launcher = new FakeApiProcessLauncher(api);
    timer = new FakeTimer();
  });

  const start = (shellEnvironment = {}) =>
    startApi(
      { launcher, timer },
      {
        launch,
        shellEnvironment,
        secrets,
        backupPlaces,
        startTimeoutMs: API_START_TIMEOUT_MS,
      },
    );

  const reportListening = () => {
    const listening: ApiMessage = { type: "listening", port: assignedPort };
    api.send(listening);
  };

  it("should launch the API with its launch and the environment made from the shell's", () => {
    const shellEnvironment = { SystemRoot: "C:\\Windows" };

    void start(shellEnvironment);

    expect(launcher.launches).toEqual([
      {
        launch,
        environment: expect.objectContaining({
          SystemRoot: shellEnvironment.SystemRoot,
          HOST: "127.0.0.1",
          DB_PATH: launch.databasePath,
        }),
      },
    ]);
  });

  it("should give back the origin of the port the API reports", async () => {
    const starting = start();

    reportListening();

    await expect(starting).resolves.toMatchObject({
      process: api,
      origin: `http://127.0.0.1:${assignedPort}`,
    });
  });

  it("should keep waiting for the port when another message arrives first", async () => {
    const starting = start();
    const unrelatedAnswer: ApiMessage = { type: "no-profile" };

    api.send(unrelatedAnswer);
    reportListening();

    await expect(starting).resolves.toMatchObject({
      origin: `http://127.0.0.1:${assignedPort}`,
    });
  });

  it("should hand its secrets over the channel when the API asks for them", () => {
    void start();

    const request: ApiMessage = { type: "secrets-request" };
    api.send(request);

    expect(api.received).toEqual([{ type: "secrets", secrets }]);
  });

  it("should tell the API where backups go when it asks", () => {
    void start();

    const request: ApiMessage = { type: "backup-places-request" };
    api.send(request);

    expect(api.received).toEqual([
      { type: "backup-places", places: backupPlaces },
    ]);
  });

  it("should give back an error when the API exits before it listens", async () => {
    const starting = start();

    api.exit(1);

    await expect(starting).resolves.toBeInstanceOf(ApiExitedError);
  });

  it("should give back the reason the API gives when it can't start, and stop it", async () => {
    const starting = start();

    const failure: ApiMessage = {
      type: "startup-failed",
      reason: "a migration failed",
    };
    api.send(failure);

    await expect(starting).resolves.toEqual(
      new ApiStartupFailedError(failure.reason),
    );
    expect(api.killed).toBe(true);
  });

  it("should stop waiting for an API that doesn't start in time", async () => {
    const starting = start();

    timer.advance(API_START_TIMEOUT_MS);

    await expect(starting).resolves.toBeInstanceOf(ApiStartTimeoutError);
    expect(api.killed).toBe(true);
  });

  it("should leave a started API running once the wait is over", async () => {
    const starting = start();
    reportListening();
    await starting;

    timer.advance(API_START_TIMEOUT_MS);

    expect(api.killed).toBe(false);
    expect(timer.pending()).toBe(0);
  });
});
