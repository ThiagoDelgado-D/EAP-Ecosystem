import type { WrappedDatabaseKey } from "./recovery-key.types.js";

export type SealedDatabaseKey = Pick<
  WrappedDatabaseKey,
  "salt" | "nonce" | "ciphertext" | "tag"
>;

export interface RecoveryKeyCrypto {
  generateSecret(): Uint8Array;
  fingerprint(secret: Uint8Array): string;
  seal(
    databaseKey: string,
    secret: Uint8Array,
    associatedData: string,
  ): SealedDatabaseKey;
  open(
    sealed: SealedDatabaseKey,
    secret: Uint8Array,
    associatedData: string,
  ): string | undefined;
}
