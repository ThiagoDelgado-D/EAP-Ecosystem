import type { ShellMessage } from "desktop-channel";
import type { ApiProcess } from "../common/api-process.port.js";

export const handSecondBackupFolder = (
  api: Pick<ApiProcess, "postMessage">,
  folder: string,
): void => {
  const handover: ShellMessage = { type: "second-backup-folder", folder };
  api.postMessage(handover);
};

export const stopApi = (api: ApiProcess): Promise<void> =>
  new Promise((resolve) => {
    api.once("exit", () => resolve());
    const shutdown: ShellMessage = { type: "shutdown" };
    api.postMessage(shutdown);
  });

export const announceNewRecoveryKey = (
  api: Pick<ApiProcess, "postMessage">,
): void => {
  const announcement: ShellMessage = { type: "new-recovery-key" };
  api.postMessage(announcement);
};
