import { closeSync, mkdirSync, openSync } from "node:fs";
import { dirname } from "node:path";

const OWNER_ONLY_FOLDER = 0o700;
const OWNER_ONLY_FILE = 0o600;

export const prepareOwnerOnlyDatabase = (databasePath: string): void => {
  mkdirSync(dirname(databasePath), {
    recursive: true,
    mode: OWNER_ONLY_FOLDER,
  });
  closeSync(openSync(databasePath, "a", OWNER_ONLY_FILE));
};
