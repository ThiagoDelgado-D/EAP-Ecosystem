import type { ApiMessage, ShellMessage } from "desktop-channel";
import type { ApiLaunch, ProcessVariables } from "./api-process.types.js";

export interface ApiProcess {
  postMessage(message: ShellMessage): void;
  on(event: "message", listener: (message: ApiMessage) => void): unknown;
  off(event: "message", listener: (message: ApiMessage) => void): unknown;
  once(event: "exit", listener: (code: number) => void): unknown;
  off(event: "exit", listener: (code: number) => void): unknown;
  kill(): unknown;
}

export interface ApiProcessLauncher {
  launch(launch: ApiLaunch, environment: ProcessVariables): ApiProcess;
}
