import type { RecoveryKey } from "../../../recovery-key/index.js";
import type {
  DatabaseUnlocker,
  DatabaseUnlocking,
} from "../database-unlocker.port.js";

export class FakeDatabaseUnlocker implements DatabaseUnlocker {
  readonly triedKeys: RecoveryKey[] = [];

  constructor(private readonly answer: DatabaseUnlocking) {}

  unlock(recoveryKey: RecoveryKey): Promise<DatabaseUnlocking> {
    this.triedKeys.push(recoveryKey);
    return Promise.resolve(this.answer);
  }
}
