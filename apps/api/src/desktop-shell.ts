import type { INestApplication } from "@nestjs/common";
import type { AddressInfo } from "node:net";
import type { ShellSecrets } from "./shell-secrets.js";

export type ShellMessage = { type: "shutdown" } | { type: "secrets"; secrets: ShellSecrets };

export type ApiMessage =
  | { type: "listening"; port: number }
  | { type: "secrets-request" }
  | { type: "startup-failed"; reason: string };

export interface ShellPort {
  postMessage(message: ApiMessage): void;
  on(event: "message", listener: (event: { data: ShellMessage }) => void): void;
}

export const SECRETS_TIMEOUT_MS = 10_000;

export class SecretsTimeoutError extends Error {
  constructor(timeoutMs: number) {
    super(`The desktop shell didn't hand over its secrets within ${timeoutMs / 1000} seconds`);
    this.name = "SecretsTimeoutError";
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

export const requestSecrets = (
  shell: ShellPort | undefined = parentPort(),
  timeoutMs = SECRETS_TIMEOUT_MS,
): Promise<ShellSecrets | undefined> => {
  if (!shell) return Promise.resolve(undefined);

  return new Promise((resolve, reject) => {
    const timeout = setTimeout(() => reject(new SecretsTimeoutError(timeoutMs)), timeoutMs);
    shell.on("message", ({ data }) => {
      if (data.type !== "secrets") return;
      clearTimeout(timeout);
      resolve(data.secrets);
    });
    shell.postMessage({ type: "secrets-request" });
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
