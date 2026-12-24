import { existsSync, readFileSync } from "node:fs";
import { join, resolve } from "node:path";
import type { SecondBackupFolderChoice } from "desktop-channel";
import { writePrivateFile } from "./private-files/index.js";

export interface SecondBackupFolderHost {
  pickFolder(suggested: string | undefined): Promise<string | undefined>;
  confirmFolder(folder: string, replacing: string | null): Promise<boolean>;
  handToApi(folder: string): void;
}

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

const keepSecondBackupFolder = (
  settingsFile: string,
  secondFolder: string,
): void => writePrivateFile(settingsFile, JSON.stringify({ secondFolder }));

const isSameFolder = (folder: string, current: string | null): boolean =>
  current !== null && resolve(folder) === resolve(current);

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

export const secondBackupFolderChooser =
  (
    settingsFile: string,
    host: SecondBackupFolderHost,
    suggested: () => string | undefined,
  ) =>
  async (): Promise<SecondBackupFolderChoice> => {
    const current = readSecondBackupFolder(settingsFile);
    let folder: string | undefined;
    try {
      folder = await host.pickFolder(current ?? suggested());
      if (!folder) return { chosen: false, reason: "cancelled" };
      if (isSameFolder(folder, current)) return { chosen: true };
      if (!(await host.confirmFolder(folder, current))) {
        return { chosen: false, reason: "cancelled" };
      }
    } catch {
      return { chosen: false, reason: "unavailable" };
    }
    try {
      keepSecondBackupFolder(settingsFile, folder);
      host.handToApi(folder);
      return { chosen: true };
    } catch {
      return { chosen: false, reason: "not-saved" };
    }
  };
