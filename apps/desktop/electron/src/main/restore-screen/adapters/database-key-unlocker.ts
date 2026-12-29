import type { Keystore } from "../../keystore/index.js";
import {
  RecoveryKeyRejectedError,
  UnlockUnavailableError,
  unlockDatabaseKey,
  type DatabaseKeyLocation,
  type KeystoreTimeoutError,
  type UnlockDatabaseKeyError,
} from "../../database-key/index.js";
import type { RecoveryKeyFiles } from "../../recovery-key/index.js";
import type {
  DatabaseUnlocker,
  DatabaseUnlocking,
} from "../common/database-unlocker.port.js";

export interface DatabaseKeyUnlockerPlaces {
  keystore: Keystore;
  location: DatabaseKeyLocation;
  recoveryKeyFiles: RecoveryKeyFiles;
}

export const unlockingFrom = (
  unlocked: string | UnlockDatabaseKeyError | KeystoreTimeoutError,
): DatabaseUnlocking => {
  if (!(unlocked instanceof Error)) {
    return { unlocked: true, databaseKey: unlocked };
  }
  if (unlocked instanceof RecoveryKeyRejectedError) {
    return { unlocked: false, problem: "words-rejected" };
  }
  if (unlocked instanceof UnlockUnavailableError) {
    return { unlocked: false, problem: "no-copy-on-this-computer" };
  }
  return { unlocked: false, problem: "keystore-not-saved" };
};

export const databaseKeyUnlocker = ({
  keystore,
  location,
  recoveryKeyFiles,
}: DatabaseKeyUnlockerPlaces): DatabaseUnlocker => ({
  unlock: async (recoveryKey) =>
    unlockingFrom(
      await unlockDatabaseKey(
        keystore,
        location,
        recoveryKeyFiles,
        recoveryKey,
      ),
    ),
});
