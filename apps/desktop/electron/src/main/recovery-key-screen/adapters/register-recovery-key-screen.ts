import {
  RECOVERY_KEY_SCREEN,
  RECOVERY_KEY_SCREEN_OPERATIONS,
  type RecoveryKeyScreenOperation,
} from "../../../screens/recovery-key/contract.js";
import type { RecoveryKeyScreenHandlers } from "../common/recovery-key-host.js";
import type { BridgeRegistry } from "../../bridge-channel/index.js";
import { isFromShellScreen } from "../../shell-screens/index.js";

export class RecoveryKeyScreenSenderRefusedError extends Error {
  constructor(operation: RecoveryKeyScreenOperation) {
    super(
      `The recovery key screen refused ${operation} from outside its own window.`,
    );
    this.name = "RecoveryKeyScreenSenderRefusedError";
  }
}

export const registerRecoveryKeyScreen = (
  registry: BridgeRegistry,
  handlers: RecoveryKeyScreenHandlers,
): void => {
  const answer: Record<
    RecoveryKeyScreenOperation,
    (...args: unknown[]) => Promise<unknown>
  > = {
    getChallenge: () => handlers.getChallenge(),
    confirm: (typedWords) => handlers.confirm(typedWords),
    later: () => handlers.later(),
    cancel: () => handlers.cancel(),
  };
  (
    Object.keys(RECOVERY_KEY_SCREEN_OPERATIONS) as RecoveryKeyScreenOperation[]
  ).forEach((operation) => {
    registry.handle(
      RECOVERY_KEY_SCREEN_OPERATIONS[operation],
      (event, ...args) => {
        if (!isFromShellScreen(event.senderFrame, RECOVERY_KEY_SCREEN)) {
          return Promise.reject(
            new RecoveryKeyScreenSenderRefusedError(operation),
          );
        }
        return answer[operation](...args);
      },
    );
  });
};
