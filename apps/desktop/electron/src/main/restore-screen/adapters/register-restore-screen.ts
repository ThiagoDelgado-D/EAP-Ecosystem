import { RESTORE_SCREEN } from "../../../screens/restore/contract/address.js";
import { RESTORE_SCREEN_OPERATIONS } from "../../../screens/restore/contract/operations.js";
import type { RestoreScreenOperation } from "../../../screens/restore/contract/restore-screen.js";
import type { RestoreScreenHandlers } from "../common/restore-screen-host.js";
import type {
  BridgeEvent,
  BridgeRegistry,
} from "../../bridge-channel/index.js";
import { isFromShellScreen } from "../../shell-screens/index.js";

export class RestoreScreenSenderRefusedError extends Error {
  constructor(operation: RestoreScreenOperation) {
    super(
      `The restore screen refused ${operation} from outside its own window.`,
    );
    this.name = "RestoreScreenSenderRefusedError";
  }
}

export type UnregisterRestoreScreen = () => void;

const OPERATIONS = Object.keys(
  RESTORE_SCREEN_OPERATIONS,
) as RestoreScreenOperation[];

export const registerRestoreScreen = (
  registry: BridgeRegistry,
  handlers: RestoreScreenHandlers,
): UnregisterRestoreScreen => {
  const answer: Record<
    RestoreScreenOperation,
    (...args: unknown[]) => Promise<unknown>
  > = {
    getStart: () => handlers.getStart(),
    unlock: (typedWords) => handlers.unlock(typedWords),
    pickFolder: () => handlers.pickFolder(),
    listCopies: (folder) => handlers.listCopies(folder),
    openDetails: (copy, typedWords) => handlers.openDetails(copy, typedWords),
    restore: (copy) => handlers.restore(copy),
    quit: () => handlers.quit(),
  };

  const answerOnlyTheScreen =
    (operation: RestoreScreenOperation) =>
    (event: BridgeEvent, ...args: unknown[]): Promise<unknown> => {
      if (!isFromShellScreen(event.senderFrame, RESTORE_SCREEN)) {
        return Promise.reject(new RestoreScreenSenderRefusedError(operation));
      }
      return answer[operation](...args);
    };

  OPERATIONS.forEach((operation) => {
    registry.handle(
      RESTORE_SCREEN_OPERATIONS[operation],
      answerOnlyTheScreen(operation),
    );
  });

  return () => {
    OPERATIONS.forEach((operation) => {
      registry.removeHandler(RESTORE_SCREEN_OPERATIONS[operation]);
    });
  };
};
