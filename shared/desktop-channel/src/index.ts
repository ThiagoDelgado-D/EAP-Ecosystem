export interface ShellSecrets {
  databaseKey: string;
  accessTokenSecret: string;
  refreshTokenSecret: string;
}

export interface LocalProfileName {
  firstName: string;
  lastName?: string | null;
}

export type ProfileRefusal = "profile-exists" | "invalid-name";

export type ShellMessage =
  | { type: "shutdown" }
  | { type: "secrets"; secrets: ShellSecrets }
  | { type: "session-request" }
  | { type: "create-profile"; profile: LocalProfileName };

export type LocalAccessAnswer =
  | { type: "session"; refreshToken: string; profileId: string }
  | { type: "no-profile" }
  | { type: "profile-refused"; reason: ProfileRefusal }
  | { type: "local-access-failed"; reason: string };

export type ApiMessage =
  | { type: "listening"; port: number }
  | { type: "secrets-request" }
  | { type: "startup-failed"; reason: string }
  | LocalAccessAnswer;
export * from "./host-bridge.js";
export * from "./refresh-cookie.js";
