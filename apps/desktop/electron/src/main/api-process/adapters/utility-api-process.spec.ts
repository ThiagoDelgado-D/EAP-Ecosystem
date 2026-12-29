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

const {
  announceNewRecoveryKey,
  API_START_TIMEOUT_MS,
  apiEnvironment,
  handSecondBackupFolder,
  startApi,
  stopApi,
} = await import("./utility-api-process.js");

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

describe("apiEnvironment", () => {
  it("should keep the shell's variables, such as the ones Windows needs", () => {
    const shellEnvironment = { SystemRoot: "C:\\Windows", PATH: "/usr/bin" };

    const environment = apiEnvironment(shellEnvironment, launch);

    expect(environment.SystemRoot).toBe(shellEnvironment.SystemRoot);
    expect(environment.PATH).toBe(shellEnvironment.PATH);
  });

  it("should have the API listen on loopback, on a port the system assigns", () => {
    const environment = apiEnvironment({}, launch);

    expect(environment.HOST).toBe("127.0.0.1");
    expect(environment.PORT).toBe("0");
  });

  it("should point the API at the encrypted database and the web client", () => {
    const environment = apiEnvironment({}, launch);

    expect(environment.DB_TYPE).toBe("sqlite");
    expect(environment.DB_PATH).toBe(launch.databasePath);
    expect(environment.WEB_DIST).toBe(launch.webDist);
  });

  it("should run the API in the desktop deployment", () => {
    expect(apiEnvironment({}, launch).DEPLOYMENT).toBe("desktop");
  });

  it.each(["DB_KEY", "JWT_SECRET", "REFRESH_TOKEN_SECRET"])(
    "should never pass %s through the environment",
    (secretVariable) => {
      const environment = apiEnvironment({ [secretVariable]: databaseKey }, launch);

      expect(environment).not.toHaveProperty(secretVariable);
    },
  );

  it("should override a variable the shell already had", () => {
    const environment = apiEnvironment({ HOST: "0.0.0.0", DB_TYPE: "postgres" }, launch);

    expect(environment.HOST).toBe("127.0.0.1");
    expect(environment.DB_TYPE).toBe("sqlite");
  });
});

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

  it("should reject when the API exits before it listens", async () => {
    const starting = startApi(launch, secrets, backupPlaces);

    api.emit("exit", 1);

    await expect(starting).rejects.toBeInstanceOf(ApiExitedError);
  });

  it("should reject with the reason the API gives when it can't start, and stop it", async () => {
    const starting = startApi(launch, secrets, backupPlaces);

    const failure: ApiMessage = { type: "startup-failed", reason: "a migration failed" };
    api.emit("message", failure);

    await expect(starting).rejects.toThrow(new ApiStartupFailedError(failure.reason).message);
    expect(api.killed).toBe(true);
  });

  it("should stop waiting for an API that doesn't start in time", async () => {
    const starting = startApi(launch, secrets, backupPlaces);
    const rejection = expect(starting).rejects.toBeInstanceOf(ApiStartTimeoutError);

    vi.advanceTimersByTime(API_START_TIMEOUT_MS);

    await rejection;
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
