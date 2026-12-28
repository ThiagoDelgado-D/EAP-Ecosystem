import type { RecoveryKey } from "../../../recovery-key/index.js";
import type { AppKeyUnwrapper } from "../app-key-unwrapper.port.js";
import {
  RecoveryKeyRejectedError,
  UnlockUnavailableError,
} from "../database-key.errors.js";

const sameSecret = (left: Uint8Array, right: Uint8Array): boolean =>
  Buffer.from(left).equals(Buffer.from(right));

export class FakeAppKeyUnwrapper implements AppKeyUnwrapper {
  constructor(
    private readonly wrapped:
      { databaseKey: string; recoveryKey: RecoveryKey } | undefined,
  ) {}

  unwrap(
    recoveryKey: RecoveryKey,
  ): string | RecoveryKeyRejectedError | UnlockUnavailableError {
    if (!this.wrapped) return new UnlockUnavailableError();
    if (!sameSecret(this.wrapped.recoveryKey.secret, recoveryKey.secret)) {
      return new RecoveryKeyRejectedError();
    }
    return this.wrapped.databaseKey;
  }
}
