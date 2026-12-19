import { utilityProcess, type UtilityProcess } from "electron";
import type {
  ApiMessage,
  BackupPlaces,
  ShellMessage,
  ShellSecrets,
} from "desktop-channel";

export interface ApiLaunch {
  entry: string;
  workingDirectory: string;
  webDist: string;
  databasePath: string;
}

export interface RunningApi {
  process: UtilityProcess;
  origin: string;
}

export class ApiExitedError extends Error {
  constructor(code: number) {
    super(`Cauce's API stopped before it started, with exit code ${code}.`);
    this.name = "ApiExitedError";
  }
}

export class ApiStartupFailedError extends Error {
  constructor(reason: string) {
    super(`Cauce's API couldn't start: ${reason}`);
    this.name = "ApiStartupFailedError";
  }
}

export class ApiStartTimeoutError extends Error {
  constructor(timeoutMs: number) {
    super(`Cauce's API didn't start within ${timeoutMs / 1000} seconds.`);
    this.name = "ApiStartTimeoutError";
  }
}

export const API_START_TIMEOUT_MS = 30_000;

const LOOPBACK_HOST = "127.0.0.1";
const DESKTOP_DEPLOYMENT = "desktop";
const SECRET_VARIABLES = ["DB_KEY", "JWT_SECRET", "REFRESH_TOKEN_SECRET"];

export const apiEnvironment = (
  shellEnvironment: NodeJS.ProcessEnv,
  launch: ApiLaunch,
): NodeJS.ProcessEnv => {
  const environment: NodeJS.ProcessEnv = {
    ...shellEnvironment,
    DEPLOYMENT: DESKTOP_DEPLOYMENT,
    HOST: LOOPBACK_HOST,
    PORT: "0",
    DB_TYPE: "sqlite",
    DB_PATH: launch.databasePath,
    WEB_DIST: launch.webDist,
  };
  SECRET_VARIABLES.forEach((secretVariable) => delete environment[secretVariable]);
  return environment;
};

export const startApi = (
  launch: ApiLaunch,
  secrets: ShellSecrets,
  backupPlaces: BackupPlaces,
  startTimeoutMs = API_START_TIMEOUT_MS,
): Promise<RunningApi> =>
  new Promise((resolve, reject) => {
    const api = utilityProcess.fork(launch.entry, [], {
      serviceName: "Cauce API",
      cwd: launch.workingDirectory,
      env: apiEnvironment(process.env, launch),
      stdio: "inherit",
    });

    const rejectOnExit = (code: number) => fail(new ApiExitedError(code));
    const timeout = setTimeout(() => {
      fail(new ApiStartTimeoutError(startTimeoutMs));
      api.kill();
    }, startTimeoutMs);

    const settle = () => {
      clearTimeout(timeout);
      api.off("exit", rejectOnExit);
    };
    const fail = (error: Error) => {
      settle();
      reject(error);
    };

    api.once("exit", rejectOnExit);
    api.on("message", (message: ApiMessage) => {
      if (message.type === "secrets-request") {
        const handover: ShellMessage = { type: "secrets", secrets };
        api.postMessage(handover);
        return;
      }
      if (message.type === "backup-places-request") {
        const handover: ShellMessage = { type: "backup-places", places: backupPlaces };
        api.postMessage(handover);
        return;
      }
      if (message.type === "startup-failed") {
        fail(new ApiStartupFailedError(message.reason));
        api.kill();
        return;
      }
      if (message.type !== "listening") return;
      settle();
      resolve({ process: api, origin: `http://${LOOPBACK_HOST}:${message.port}` });
    });
  });

export const handSecondBackupFolder = (
  api: Pick<UtilityProcess, "postMessage">,
  folder: string,
): void => {
  const handover: ShellMessage = { type: "second-backup-folder", folder };
  api.postMessage(handover);
};

export const stopApi = (api: UtilityProcess): Promise<void> =>
  new Promise((resolve) => {
    api.once("exit", () => resolve());
    const shutdown: ShellMessage = { type: "shutdown" };
    api.postMessage(shutdown);
  });

export const announceNewRecoveryKey = (
  api: Pick<UtilityProcess, "postMessage">,
): void => {
  const announcement: ShellMessage = { type: "new-recovery-key" };
  api.postMessage(announcement);
};
