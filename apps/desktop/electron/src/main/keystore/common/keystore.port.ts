export interface DecryptedSecret {
  secret: string;
  shouldReEncrypt: boolean;
}

export interface Keystore {
  backend(): string;
  isAvailable(): Promise<boolean>;
  encrypt(secret: string): Promise<Uint8Array>;
  decrypt(encrypted: Uint8Array): Promise<DecryptedSecret>;
  protects(encrypted: Uint8Array): boolean;
  waitUntilSaved(): Promise<boolean>;
}
