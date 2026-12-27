export type BackupReason =
  | { type: "daily" }
  | { type: "before-migrating"; fromSchema: string; toSchema: string }
  | { type: "new-recovery-key" }
  | { type: "by-hand" };

export interface SealedBackupDetails {
  cipher: string;
  nonce: string;
  ciphertext: string;
  tag: string;
}
