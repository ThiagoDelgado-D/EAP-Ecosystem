import type {
  RecoveryKeyStorage,
  StoredPendingKey,
} from "../recovery-key-storage.port.js";
import type { WrappedDatabaseKey } from "../recovery-key.types.js";

export class FakeRecoveryKeyStorage implements RecoveryKeyStorage {
  constructor(
    private wrapped: unknown = undefined,
    private pending: StoredPendingKey | undefined = undefined,
    private profileId: string | undefined = undefined,
  ) {}

  hasWrappedKey(): boolean {
    return this.wrapped !== undefined;
  }

  readWrappedKey(): unknown {
    return this.wrapped;
  }

  writeWrappedKey(wrapped: WrappedDatabaseKey): void {
    this.wrapped = wrapped;
  }

  hasPendingKey(): boolean {
    return this.pending !== undefined;
  }

  readPendingKey(): StoredPendingKey | undefined {
    return this.pending;
  }

  writePendingKey(stored: StoredPendingKey): void {
    this.pending = stored;
  }

  removePendingKey(): void {
    this.pending = undefined;
  }

  readProfileId(): string | undefined {
    return this.profileId;
  }

  writeProfileId(profileId: string): void {
    this.profileId = profileId;
  }
}
