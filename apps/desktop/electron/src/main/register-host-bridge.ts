import { HOST_OPERATIONS, type HostOperation } from "desktop-channel";
import { isFromAppWindow, type SenderFrame } from "./bridge-sender.js";
import type { BridgeHandlers } from "./host-bridge.js";

export interface BridgeEvent {
  readonly senderFrame: SenderFrame | null;
}

export interface BridgeRegistry {
  handle(
    channel: string,
    listener: (event: BridgeEvent, ...args: unknown[]) => Promise<unknown>,
  ): void;
}

export class BridgeSenderRefusedError extends Error {
  constructor(operation: HostOperation) {
    super(
      `The host bridge refused ${operation} from outside the app's window.`,
    );
    this.name = "BridgeSenderRefusedError";
  }
}

export const registerHostBridge = (
  registry: BridgeRegistry,
  handlers: BridgeHandlers,
  appOrigin: () => string,
): void => {
  (Object.keys(HOST_OPERATIONS) as HostOperation[]).forEach((operation) => {
    registry.handle(HOST_OPERATIONS[operation], (event, ...args) => {
      if (!isFromAppWindow(event.senderFrame, appOrigin())) {
        return Promise.reject(new BridgeSenderRefusedError(operation));
      }
      return handlers[operation](...args);
    });
  });
};
