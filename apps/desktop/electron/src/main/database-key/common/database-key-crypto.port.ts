export interface DatabaseKeyCrypto {
  generateKey(): string;
  deriveSecret(databaseKey: string, label: string): string;
}
