import type { ShellMessage } from "desktop-channel";
import type { ApiChannel } from "./api-channel.port.js";

export interface AnnounceNewRecoveryKeyDependencies {
  api: Pick<ApiChannel, "postMessage">;
}

export const announceNewRecoveryKey = ({
  api,
}: AnnounceNewRecoveryKeyDependencies): void => {
  const announcement: ShellMessage = { type: "new-recovery-key" };
  api.postMessage(announcement);
};
