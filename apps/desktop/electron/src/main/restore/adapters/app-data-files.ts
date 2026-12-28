import {
  chmodSync,
  copyFileSync,
  existsSync,
  mkdirSync,
  renameSync,
  rmdirSync,
  rmSync,
} from "node:fs";
import { basename, dirname, join } from "node:path";
import { BACKUP_FILES } from "backup-envelope";
import { databaseFiles } from "../../private-files/index.js";
import {
  LOCAL_PROFILE_FILE,
  recordLocalProfile,
} from "../../recovery-key/index.js";
import type { AppDataFolder } from "../common/app-data-folder.port.js";

export interface AppDataLocation {
  dataFolder: string;
  databasePath: string;
  keyFile: string;
  wrappedKeyFile: string;
}

interface MovedFile {
  from: string;
  to: string;
}

const PRIVATE_FILE = 0o600;
const PRIVATE_FOLDER = 0o700;
const STAGED_SUFFIX = ".restoring";

export const SET_ASIDE_PREFIX = "replaced-before-restore-";

const setAsideFolderName = (now: Date): string =>
  `${SET_ASIDE_PREFIX}${now.toISOString().replaceAll(":", "-")}`;

const moveBack = (moved: MovedFile[]): boolean => {
  let allBack = true;
  for (const { from, to } of [...moved].reverse()) {
    try {
      renameSync(to, from);
    } catch {
      allBack = false;
    }
  }
  return allBack;
};

export const appDataFiles = ({
  dataFolder,
  databasePath,
  keyFile,
  wrappedKeyFile,
}: AppDataLocation): AppDataFolder => {
  const staged = [
    {
      from: BACKUP_FILES.database,
      at: `${databasePath}${STAGED_SUFFIX}`,
      to: databasePath,
    },
    {
      from: BACKUP_FILES.wrappedKey,
      at: `${wrappedKeyFile}${STAGED_SUFFIX}`,
      to: wrappedKeyFile,
    },
  ];
  let setAside: { folder: string; moved: MovedFile[] } | undefined;

  return {
    stageBackup: (backup) => {
      try {
        for (const { from, at } of staged) {
          copyFileSync(join(backup, from), at);
          chmodSync(at, PRIVATE_FILE);
        }
        return true;
      } catch {
        return false;
      }
    },

    setAsideCurrentData: (now) => {
      const current = [
        ...databaseFiles(databasePath),
        keyFile,
        wrappedKeyFile,
        join(dirname(wrappedKeyFile), LOCAL_PROFILE_FILE),
      ].filter((file) => existsSync(file));
      if (current.length === 0) return true;

      const folder = join(dataFolder, setAsideFolderName(now));
      const moved: MovedFile[] = [];
      try {
        mkdirSync(folder, { mode: PRIVATE_FOLDER });
        for (const file of current) {
          const to = join(folder, basename(file));
          renameSync(file, to);
          moved.push({ from: file, to });
        }
      } catch {
        moveBack(moved);
        return false;
      }
      setAside = { folder, moved };
      return true;
    },

    placeStagedBackup: (profileId) => {
      const placed: MovedFile[] = [];
      try {
        for (const { at, to } of staged) {
          renameSync(at, to);
          placed.push({ from: at, to });
        }
        recordLocalProfile(wrappedKeyFile, profileId);
        return true;
      } catch {
        moveBack(placed);
        return false;
      }
    },

    bringBackCurrentData: () => {
      if (!setAside) return true;
      const allBack = moveBack(setAside.moved);
      if (allBack) rmdirSync(setAside.folder);
      setAside = undefined;
      return allBack;
    },

    discardStagedBackup: () => {
      for (const { at } of staged) rmSync(at, { force: true });
    },
  };
};
