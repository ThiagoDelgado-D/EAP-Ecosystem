import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";

export const readSecondBackupFolder = (settingsFile: string): string | null => {
  if (!existsSync(settingsFile)) return null;
  try {
    const { secondFolder } = JSON.parse(readFileSync(settingsFile, "utf8")) as {
      secondFolder?: unknown;
    };
    return typeof secondFolder === "string" ? secondFolder : null;
  } catch {
    return null;
  }
};

export const suggestedCloudFolder = (
  environment: NodeJS.ProcessEnv,
  homeFolder: string,
): string | undefined =>
  [
    environment.OneDriveConsumer,
    environment.OneDrive,
    join(homeFolder, "OneDrive"),
    join(homeFolder, "Google Drive"),
  ].find((folder): folder is string => !!folder && existsSync(folder));
