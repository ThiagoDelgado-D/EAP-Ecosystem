import type { DatabaseKeyCrypto } from "../database-key-crypto.port.js";

export class FakeDatabaseKeyCrypto implements DatabaseKeyCrypto {
  constructor(private readonly nextKey: string) {}

  generateKey(): string {
    return this.nextKey;
  }

  deriveSecret(databaseKey: string, label: string): string {
    return `${label}:${databaseKey}`;
  }
}
