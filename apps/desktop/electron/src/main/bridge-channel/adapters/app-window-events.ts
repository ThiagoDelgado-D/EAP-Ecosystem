import type { SenderFrame } from "../common/bridge-registry.port.js";
import { isFromAppWindow } from "./app-window-sender.js";

export interface AppWindowContents {
  readonly mainFrame: SenderFrame;
  isDestroyed(): boolean;
  send(channel: string, ...args: unknown[]): void;
}

export const sendToAppWindow = (
  contents: AppWindowContents | undefined,
  appOrigin: string,
  channel: string,
  payload: unknown,
): void => {
  if (!contents || contents.isDestroyed()) return;
  if (!isFromAppWindow(contents.mainFrame, appOrigin)) return;
  contents.send(channel, payload);
};
