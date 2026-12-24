import { chmodSync, closeSync, existsSync, mkdirSync, openSync } from "node:fs";
import { dirname } from "node:path";
import { databaseFiles } from "../common/database-files.js";

const OWNER_ONLY_FOLDER = 0o700;
const OWNER_ONLY_FILE = 0o600;

export const prepareOwnerOnlyDatabase = (databasePath: string): void => {
  const dataFolder = dirname(databasePath);
  mkdirSync(dataFolder, { recursive: true, mode: OWNER_ONLY_FOLDER });
  chmodSync(dataFolder, OWNER_ONLY_FOLDER);
  closeSync(openSync(databasePath, "a", OWNER_ONLY_FILE));
  databaseFiles(databasePath)
    .filter((file) => existsSync(file))
    .forEach((file) => chmodSync(file, OWNER_ONLY_FILE));
};
