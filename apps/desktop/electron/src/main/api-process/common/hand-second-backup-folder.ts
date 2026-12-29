import type { ShellMessage } from "desktop-channel";
import type { ApiChannel } from "./api-channel.port.js";

export interface HandSecondBackupFolderDependencies {
  api: Pick<ApiChannel, "postMessage">;
}

export const handSecondBackupFolder = (
  { api }: HandSecondBackupFolderDependencies,
  folder: string,
): void => {
  const handover: ShellMessage = { type: "second-backup-folder", folder };
  api.postMessage(handover);
};
