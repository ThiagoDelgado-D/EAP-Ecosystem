export type {
  BridgeEvent,
  BridgeRegistry,
  SenderFrame,
} from "./common/bridge-registry.port.js";
export { isFromAppWindow } from "./adapters/app-window-sender.js";
export {
  sendToAppWindow,
  type AppWindowContents,
} from "./adapters/app-window-events.js";

export { FakeBridgeRegistry } from "./common/testing/fake-bridge-registry.js";
