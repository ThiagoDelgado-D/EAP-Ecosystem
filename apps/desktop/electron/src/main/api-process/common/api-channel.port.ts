import type { ApiMessage, ShellMessage } from "desktop-channel";

export interface ApiChannel {
  postMessage(message: ShellMessage): void;
  on(event: "message", listener: (message: ApiMessage) => void): unknown;
  off(event: "message", listener: (message: ApiMessage) => void): unknown;
}
