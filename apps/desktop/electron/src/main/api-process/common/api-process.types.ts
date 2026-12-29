export interface ApiLaunch {
  entry: string;
  workingDirectory: string;
  webDist: string;
  databasePath: string;
}

export type ProcessVariables = Readonly<Record<string, string | undefined>>;
