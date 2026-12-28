import type { WrappedDatabaseKey } from "./recovery-key.types.js";

export interface StoredPendingKey {
  backend: string;
  encryptedSecret: Uint8Array;
}

export interface RecoveryKeyStorage {
  hasWrappedKey(): boolean;
  readWrappedKey(): unknown;
  writeWrappedKey(wrapped: WrappedDatabaseKey): void;
  hasPendingKey(): boolean;
  readPendingKey(): StoredPendingKey | undefined;
  writePendingKey(stored: StoredPendingKey): void;
  removePendingKey(): void;
  readProfileId(): string | undefined;
  writeProfileId(profileId: string): void;
}
