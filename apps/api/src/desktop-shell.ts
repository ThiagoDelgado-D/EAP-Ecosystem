import type { INestApplication } from "@nestjs/common";
import type { AddressInfo } from "node:net";

export type ShellMessage = { type: "shutdown" } | { type: "database-key"; key: string };

export type ApiMessage =
  | { type: "listening"; port: number }
  | { type: "database-key-request" }
  | { type: "startup-failed"; reason: string };

export interface ShellPort {
  postMessage(message: ApiMessage): void;
  on(event: "message", listener: (event: { data: ShellMessage }) => void): void;
}

export const DATABASE_KEY_TIMEOUT_MS = 10_000;

export class DatabaseKeyTimeoutError extends Error {
  constructor(timeoutMs: number) {
    super(`The desktop shell didn't hand over the database key within ${timeoutMs / 1000} seconds`);
    this.name = "DatabaseKeyTimeoutError";
  }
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

export const requestDatabaseKey = (
  shell: ShellPort | undefined = parentPort(),
  timeoutMs = DATABASE_KEY_TIMEOUT_MS,
): Promise<string | undefined> => {
  if (!shell) return Promise.resolve(undefined);

  return new Promise((resolve, reject) => {
    const timeout = setTimeout(() => reject(new DatabaseKeyTimeoutError(timeoutMs)), timeoutMs);
    shell.on("message", ({ data }) => {
      if (data.type !== "database-key") return;
      clearTimeout(timeout);
      resolve(data.key);
    });
    shell.postMessage({ type: "database-key-request" });
  });
};

export const reportStartupFailure = (
  error: unknown,
  shell: ShellPort | undefined = parentPort(),
): void => {
  const reason = error instanceof Error ? error.message : String(error);
  if (shell) {
    shell.postMessage({ type: "startup-failed", reason });
    return;
  }

  process.exit(1);
};
