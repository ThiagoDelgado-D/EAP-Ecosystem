import type { Keystore } from "./keystore/index.js";
import {
  KeystoreTimeoutError,
  readOrCreateDatabaseKey,
  type DatabaseKeyLocation,
} from "./database-key/index.js";

export const KEYSTORE_TIMEOUT_MS = 120_000;

export const loadDatabaseKey = (
  keystore: Keystore,
  location: DatabaseKeyLocation,
  timeoutMs = KEYSTORE_TIMEOUT_MS,
): Promise<string> => {
  let timeout: NodeJS.Timeout | undefined;
  const keystoreSilence = new Promise<never>((_, reject) => {
    timeout = setTimeout(() => reject(new KeystoreTimeoutError()), timeoutMs);
  });

  return Promise.race([readOrCreateDatabaseKey(keystore, location), keystoreSilence]).finally(
    () => clearTimeout(timeout),
  );
};
