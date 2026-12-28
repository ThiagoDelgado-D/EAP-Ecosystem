import { Logger, type INestApplication } from "@nestjs/common";
import type { AddressInfo } from "node:net";
import type {
  ApiMessage,
  BackupPlaces,
  ShellMessage,
  ShellSecrets,
} from "desktop-channel";
import { BackupService } from "./backups/backup-service.js";
import { DailyBackup } from "./backups/daily-backup.js";
import {
  answerLocalAccess,
  isLocalAccessRequest,
  localAccessFrom,
  type LocalAccess,
} from "./local-access.js";

export interface ShellPort {
  postMessage(message: ApiMessage): void;
  on(event: "message", listener: (event: { data: ShellMessage }) => void): void;
}

export const SECRETS_TIMEOUT_MS = 10_000;

export class SecretsTimeoutError extends Error {
  constructor(timeoutMs: number) {
    super(
      `The desktop shell didn't hand over its secrets within ${timeoutMs / 1000} seconds`,
    );
    this.name = "SecretsTimeoutError";
  }
}

export const BACKUP_PLACES_TIMEOUT_MS = 10_000;

export class BackupPlacesTimeoutError extends Error {
  constructor(timeoutMs: number) {
    super(
      `The desktop shell didn't say where backups go within ${timeoutMs / 1000} seconds`,
    );
    this.name = "BackupPlacesTimeoutError";
  }
}

const parentPort = (): ShellPort | undefined =>
  (process as NodeJS.Process & { parentPort?: ShellPort }).parentPort;

type ShellAnswer<Type extends ShellMessage["type"]> = Extract<
  ShellMessage,
  { type: Type }
>;

interface ShellRequest<Answer extends ShellMessage["type"]> {
  ask: ApiMessage;
  answer: Answer;
  timeoutMs: number;
  onTimeout: () => Error;
}

const requestFromShell = <Answer extends ShellMessage["type"]>(
  shell: ShellPort,
  { ask, answer, timeoutMs, onTimeout }: ShellRequest<Answer>,
): Promise<ShellAnswer<Answer>> =>
  new Promise((resolve, reject) => {
    const giveUp = setTimeout(() => reject(onTimeout()), timeoutMs);
    shell.on("message", ({ data }) => {
      if (data.type !== answer) return;
      clearTimeout(giveUp);
      resolve(data as ShellAnswer<Answer>);
    });
    shell.postMessage(ask);
  });

export interface ShellBackups {
  backUpAfterNewRecoveryKey(): Promise<unknown>;
  useSecondFolder(folder: string): void;
  backUpIfDue(): Promise<unknown>;
}

const logger = new Logger("DesktopShell");

const shellBackupsIn = (app: INestApplication): ShellBackups => ({
  backUpAfterNewRecoveryKey: () =>
    app.get(BackupService).backUp({ type: "new-recovery-key" }),
  useSecondFolder: (folder) => app.get(BackupService).useSecondFolder(folder),
  backUpIfDue: () => app.get(DailyBackup).backUpIfDue(),
});

export const connectToShell = (
  app: INestApplication,
  shell: ShellPort | undefined = parentPort(),
  localAccess?: LocalAccess,
  backups: ShellBackups = shellBackupsIn(app),
): void => {
  if (!shell) return;
  const access = localAccess ?? localAccessFrom(app);

  shell.on("message", ({ data }) => {
    if (data.type === "shutdown") {
      void app.close().then(() => process.exit(0));
      return;
    }
    if (data.type === "new-recovery-key") {
      backups.backUpAfterNewRecoveryKey().catch((error: unknown) =>
        logger.error("The backup after a new recovery key failed", error),
      );
      return;
    }
    if (data.type === "second-backup-folder") {
      backups.useSecondFolder(data.folder);
      backups
        .backUpIfDue()
        .catch((error: unknown) =>
          logger.error("The backup into the second folder failed", error),
        );
      return;
    }
    if (isLocalAccessRequest(data)) {
      void answerLocalAccess(data, access).then((answer) => {
        shell.postMessage(answer);
        if (data.type !== "create-profile" || answer.type !== "session") return;
        backups
          .backUpIfDue()
          .catch((error: unknown) =>
            logger.error("The backup of the new profile failed", error),
          );
      });
    }
  });

  const { port } = app.getHttpServer().address() as AddressInfo;
  shell.postMessage({ type: "listening", port });
};

export const requestSecrets = async (
  shell: ShellPort | undefined = parentPort(),
  timeoutMs = SECRETS_TIMEOUT_MS,
): Promise<ShellSecrets | undefined> => {
  if (!shell) return undefined;

  const { secrets } = await requestFromShell(shell, {
    ask: { type: "secrets-request" },
    answer: "secrets",
    timeoutMs,
    onTimeout: () => new SecretsTimeoutError(timeoutMs),
  });
  return secrets;
};

export const requestBackupPlaces = async (
  shell: ShellPort | undefined = parentPort(),
  timeoutMs = BACKUP_PLACES_TIMEOUT_MS,
): Promise<BackupPlaces | undefined> => {
  if (!shell) return undefined;

  const { places } = await requestFromShell(shell, {
    ask: { type: "backup-places-request" },
    answer: "backup-places",
    timeoutMs,
    onTimeout: () => new BackupPlacesTimeoutError(timeoutMs),
  });
  return places;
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
