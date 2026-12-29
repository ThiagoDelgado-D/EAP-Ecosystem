import type {
  ApiMessage,
  BackupPlaces,
  ShellMessage,
  ShellSecrets,
} from "desktop-channel";
import { apiEnvironment, LOOPBACK_HOST } from "./api-environment.js";
import {
  ApiExitedError,
  ApiStartTimeoutError,
  ApiStartupFailedError,
  type ApiStartError,
} from "./api-process.errors.js";
import type { ApiProcessLauncher } from "./api-process.port.js";
import type {
  ApiLaunch,
  ProcessVariables,
  RunningApi,
} from "./api-process.types.js";
import type { Timer } from "./timer.port.js";

export const API_START_TIMEOUT_MS = 30_000;

export interface StartApiDependencies {
  launcher: ApiProcessLauncher;
  timer: Timer;
}

export interface StartApiInput {
  launch: ApiLaunch;
  shellEnvironment: ProcessVariables;
  secrets: ShellSecrets;
  backupPlaces: BackupPlaces;
  startTimeoutMs: number;
}

export const startApi = (
  { launcher, timer }: StartApiDependencies,
  {
    launch,
    shellEnvironment,
    secrets,
    backupPlaces,
    startTimeoutMs,
  }: StartApiInput,
): Promise<RunningApi | ApiStartError> =>
  new Promise((resolve) => {
    const api = launcher.launch(
      launch,
      apiEnvironment(shellEnvironment, launch),
    );

    const failOnExit = (code: number) => fail(new ApiExitedError(code));
    const cancelDeadline = timer.after(startTimeoutMs, () => {
      fail(new ApiStartTimeoutError(startTimeoutMs));
      api.kill();
    });

    const settle = () => {
      cancelDeadline();
      api.off("exit", failOnExit);
    };
    const fail = (error: ApiStartError) => {
      settle();
      resolve(error);
    };

    api.once("exit", failOnExit);
    api.on("message", (message: ApiMessage) => {
      if (message.type === "secrets-request") {
        const handover: ShellMessage = { type: "secrets", secrets };
        api.postMessage(handover);
        return;
      }
      if (message.type === "backup-places-request") {
        const handover: ShellMessage = {
          type: "backup-places",
          places: backupPlaces,
        };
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
      resolve({
        process: api,
        origin: `http://${LOOPBACK_HOST}:${message.port}`,
      });
    });
  });
