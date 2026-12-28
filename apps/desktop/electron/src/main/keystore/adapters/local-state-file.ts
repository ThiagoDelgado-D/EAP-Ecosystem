import { readFileSync } from "node:fs";
import { join } from "node:path";
import { holdsKeystoreKey } from "../common/saved-keystore-key.js";

const LOCAL_STATE_FILE = "Local State";

const readLocalState = (userData: string): string | undefined => {
  try {
    return readFileSync(join(userData, LOCAL_STATE_FILE), "utf8");
  } catch {
    return undefined;
  }
};

export const keystoreKeyOnDisk = (userData: string): boolean =>
  holdsKeystoreKey(readLocalState(userData));
