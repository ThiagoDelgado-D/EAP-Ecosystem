export interface RecoveryKey {
  words: string;
  secret: Uint8Array;
}

export interface WrappedDatabaseKey {
  format: number;
  keyDerivation: string;
  cipher: string;
  fingerprint: string;
  salt: string;
  nonce: string;
  ciphertext: string;
  tag: string;
}
