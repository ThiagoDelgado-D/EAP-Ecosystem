export interface StoredDatabaseKey {
  backend: string;
  encryptedKey: Uint8Array;
}

export interface DatabaseKeyStorage {
  hasStoredKey(): boolean;
  readStoredKey(): StoredDatabaseKey | undefined;
  writeStoredKey(stored: StoredDatabaseKey): void;
  hasDatabase(): boolean;
}
