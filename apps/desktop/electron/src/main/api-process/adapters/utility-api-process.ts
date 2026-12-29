import { utilityProcess, type UtilityProcess } from "electron";
import type {
  ApiMessage,
  BackupPlaces,
  ShellMessage,
  ShellSecrets,
} from "desktop-channel";
import {
  ApiExitedError,
  ApiStartTimeoutError,
  ApiStartupFailedError,
} from "../common/api-process.errors.js";
import { apiEnvironment, LOOPBACK_HOST } from "../common/api-environment.js";
import type { ApiLaunch } from "../common/api-process.types.js";

export interface RunningApi {
  process: UtilityProcess;
  origin: string;
}

export const API_START_TIMEOUT_MS = 30_000;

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
