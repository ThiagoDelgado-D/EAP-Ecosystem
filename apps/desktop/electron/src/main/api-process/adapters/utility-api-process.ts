import type { ShellMessage } from "desktop-channel";
import type { ApiProcess } from "../common/api-process.port.js";

export const handSecondBackupFolder = (
  api: Pick<ApiProcess, "postMessage">,
  folder: string,
): void => {
  const handover: ShellMessage = { type: "second-backup-folder", folder };
  api.postMessage(handover);
};
