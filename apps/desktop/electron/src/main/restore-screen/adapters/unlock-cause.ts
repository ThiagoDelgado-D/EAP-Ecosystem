import type { UnlockCause } from "../../../screens/restore/values/unlock.js";
import {
  DatabaseKeyMissingError,
  DatabaseKeyUnreadableError,
  KeystoreChangedError,
  type DatabaseKeyError,
} from "../../database-key/index.js";

export const unlockCauseOf = (
  error: DatabaseKeyError,
): UnlockCause | undefined => {
  if (error instanceof DatabaseKeyUnreadableError) {
    return { type: "key-unreadable" };
  }
  if (error instanceof DatabaseKeyMissingError) {
    return { type: "key-missing" };
  }
  if (error instanceof KeystoreChangedError) {
    return {
      type: "keystore-changed",
      savedKeystore: error.savedBackend,
      currentKeystore: error.currentBackend,
    };
  }
  return undefined;
};
