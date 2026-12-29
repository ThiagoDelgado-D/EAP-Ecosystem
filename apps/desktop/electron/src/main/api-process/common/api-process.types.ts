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
