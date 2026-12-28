import {
  storeDatabaseKey,
  type DatabaseKeyLocation,
} from "../../database-key/index.js";
import type { Keystore } from "../../keystore/index.js";
import type { RecoveredKeyStore } from "../common/recovered-key-store.port.js";

export const databaseKeyStore = (
  keystore: Keystore,
  location: DatabaseKeyLocation,
): RecoveredKeyStore => ({
  keep: async (databaseKey) => {
    const stored = await storeDatabaseKey(keystore, location, databaseKey);
    return !(stored instanceof Error);
  },
});
