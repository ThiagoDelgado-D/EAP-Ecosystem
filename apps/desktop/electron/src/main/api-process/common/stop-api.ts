import type { ShellMessage } from "desktop-channel";
import type { ApiProcess } from "./api-process.port.js";

export interface StopApiDependencies {
  api: Pick<ApiProcess, "once" | "postMessage">;
}

export const stopApi = ({ api }: StopApiDependencies): Promise<void> =>
  new Promise((resolve) => {
    api.once("exit", () => resolve());
    const shutdown: ShellMessage = { type: "shutdown" };
    api.postMessage(shutdown);
  });
