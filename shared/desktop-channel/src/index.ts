export interface ShellSecrets {
  databaseKey: string;
  accessTokenSecret: string;
  refreshTokenSecret: string;
}

export type ShellMessage = { type: "shutdown" } | { type: "secrets"; secrets: ShellSecrets };

export type ApiMessage =
  | { type: "listening"; port: number }
  | { type: "secrets-request" }
  | { type: "startup-failed"; reason: string };
