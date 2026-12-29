import type { RecoveryKey } from "../../recovery-key/index.js";

export type DatabaseUnlocking =
  | { unlocked: true; databaseKey: string }
  | {
      unlocked: false;
      problem:
        "words-rejected" | "no-copy-on-this-computer" | "keystore-not-saved";
    };

export interface DatabaseUnlocker {
  unlock(recoveryKey: RecoveryKey): Promise<DatabaseUnlocking>;
}
