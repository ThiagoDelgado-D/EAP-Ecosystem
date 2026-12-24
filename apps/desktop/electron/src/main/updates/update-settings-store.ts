import { existsSync, readFileSync } from "node:fs";
import { writePrivateFile } from "../private-files/index.js";

export interface UpdateSettings {
  checksEnabled(): boolean;
  keepChecks(enabled: boolean): void;
}

const readChecksEnabled = (settingsFile: string): boolean => {
  if (!existsSync(settingsFile)) return true;
  try {
    const { checkForUpdates } = JSON.parse(
      readFileSync(settingsFile, "utf8"),
    ) as { checkForUpdates?: unknown };
    return checkForUpdates !== false;
  } catch {
    return true;
  }
};

export const updateSettingsStore = (settingsFile: string): UpdateSettings => ({
  checksEnabled: () => readChecksEnabled(settingsFile),
  keepChecks: (enabled) =>
    writePrivateFile(
      settingsFile,
      JSON.stringify({ checkForUpdates: enabled }),
    ),
});
