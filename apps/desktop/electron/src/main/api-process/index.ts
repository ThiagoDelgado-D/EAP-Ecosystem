import type { BackupPlaces, ShellSecrets } from "desktop-channel";
import { systemTimer } from "./adapters/system-timer.js";
import { utilityProcessLauncher } from "./adapters/utility-process-launcher.js";
import type { ApiStartError } from "./common/api-process.errors.js";
import type { ApiLaunch, RunningApi } from "./common/api-process.types.js";
import {
  API_START_TIMEOUT_MS,
  startApi as startApiWith,
} from "./common/start-api.js";

export {
  announceNewRecoveryKey,
  handSecondBackupFolder,
  stopApi,
} from "./adapters/utility-api-process.js";
export type { RunningApi } from "./common/api-process.types.js";
export { API_START_TIMEOUT_MS } from "./common/start-api.js";
export { localAccessClient, type LocalAccessClient } from "../local-access.js";

export const startApi = (
  launch: ApiLaunch,
  secrets: ShellSecrets,
  backupPlaces: BackupPlaces,
  startTimeoutMs = API_START_TIMEOUT_MS,
): Promise<RunningApi | ApiStartError> =>
  startApiWith(
    { launcher: utilityProcessLauncher, timer: systemTimer },
    {
      launch,
      shellEnvironment: process.env,
      secrets,
      backupPlaces,
      startTimeoutMs,
    },
  );

export { FakeApiProcess } from "./common/testing/fake-api-process.js";
export { FakeApiProcessLauncher } from "./common/testing/fake-api-process-launcher.js";
export { FakeTimer } from "./common/testing/fake-timer.js";
