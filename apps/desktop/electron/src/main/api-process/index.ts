import type { BackupPlaces, ShellSecrets } from "desktop-channel";
import { systemTimer } from "./adapters/system-timer.js";
import { utilityProcessLauncher } from "./adapters/utility-process-launcher.js";
import { announceNewRecoveryKey as announceNewRecoveryKeyWith } from "./common/announce-new-recovery-key.js";
import type { ApiChannel } from "./common/api-channel.port.js";
import type { ApiStartError } from "./common/api-process.errors.js";
import type { ApiProcess } from "./common/api-process.port.js";
import type {
  ApiLaunch,
  LocalAccessClient,
  RunningApi,
} from "./common/api-process.types.js";
import { handSecondBackupFolder as handSecondBackupFolderWith } from "./common/hand-second-backup-folder.js";
import {
  LOCAL_ACCESS_TIMEOUT_MS,
  localAccessClient as localAccessClientWith,
} from "./common/local-access-client.js";
import {
  API_START_TIMEOUT_MS,
  startApi as startApiWith,
} from "./common/start-api.js";
import { stopApi as stopApiWith } from "./common/stop-api.js";

export type {
  LocalAccessClient,
  RunningApi,
} from "./common/api-process.types.js";
export { API_START_TIMEOUT_MS } from "./common/start-api.js";
export { LocalAccessTimeoutError } from "./common/api-process.errors.js";
export { LOCAL_ACCESS_TIMEOUT_MS } from "./common/local-access-client.js";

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

export const stopApi = (api: ApiProcess): Promise<void> => stopApiWith({ api });

export const announceNewRecoveryKey = (api: ApiChannel): void =>
  announceNewRecoveryKeyWith({ api });

export const handSecondBackupFolder = (api: ApiChannel, folder: string): void =>
  handSecondBackupFolderWith({ api }, folder);

export const localAccessClient = (
  api: ApiChannel,
  timeoutMs = LOCAL_ACCESS_TIMEOUT_MS,
): LocalAccessClient =>
  localAccessClientWith({ api, timer: systemTimer }, timeoutMs);

export { FakeApiProcess } from "./common/testing/fake-api-process.js";
export { FakeApiProcessLauncher } from "./common/testing/fake-api-process-launcher.js";
export { FakeTimer } from "./common/testing/fake-timer.js";
