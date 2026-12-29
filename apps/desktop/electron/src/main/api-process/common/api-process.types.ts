import type { LocalAccessAnswer, LocalProfileName } from "desktop-channel";
import type { LocalAccessTimeoutError } from "./api-process.errors.js";
import type { ApiProcess } from "./api-process.port.js";

export interface ApiLaunch {
  entry: string;
  workingDirectory: string;
  webDist: string;
  databasePath: string;
}

export type ProcessVariables = Readonly<Record<string, string | undefined>>;

export interface RunningApi {
  process: ApiProcess;
  origin: string;
}

export interface LocalAccessClient {
  requestSession(): Promise<LocalAccessAnswer | LocalAccessTimeoutError>;
  createProfile(
    profile: LocalProfileName,
  ): Promise<LocalAccessAnswer | LocalAccessTimeoutError>;
}
