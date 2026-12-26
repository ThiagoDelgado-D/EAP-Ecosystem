import type {
  DatabaseKeyStorage,
  StoredDatabaseKey,
} from "../database-key-storage.port.js";

export class FakeDatabaseKeyStorage implements DatabaseKeyStorage {
  writes = 0;

  constructor(
    private stored: StoredDatabaseKey | undefined = undefined,
    private readonly databaseOnDisk = false,
  ) {}

  hasStoredKey(): boolean {
    return this.stored !== undefined;
  }

  readStoredKey(): StoredDatabaseKey | undefined {
    return this.stored;
  }

  writeStoredKey(stored: StoredDatabaseKey): void {
    this.stored = stored;
    this.writes += 1;
  }

  hasDatabase(): boolean {
    return this.databaseOnDisk;
  }
}
