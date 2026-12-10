import type { INestApplication } from "@nestjs/common";
import type { AddressInfo } from "node:net";

export type ShellMessage = { type: "shutdown" };

export type ApiMessage = { type: "listening"; port: number };

export interface ShellPort {
  postMessage(message: ApiMessage): void;
  on(event: "message", listener: (event: { data: ShellMessage }) => void): void;
}

const parentPort = (): ShellPort | undefined =>
  (process as NodeJS.Process & { parentPort?: ShellPort }).parentPort;

export const connectToShell = (
  app: INestApplication,
  shell: ShellPort | undefined = parentPort(),
): void => {
  if (!shell) return;

  shell.on("message", ({ data }) => {
    if (data.type === "shutdown") {
      void app.close().then(() => process.exit(0));
    }
  });

  const { port } = app.getHttpServer().address() as AddressInfo;
  shell.postMessage({ type: "listening", port });
};
