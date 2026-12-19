import { existsSync, readFileSync } from "node:fs";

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
