import type { RecoveredKeyStore } from "../recovered-key-store.port.js";

export class FakeRecoveredKeyStore implements RecoveredKeyStore {
  readonly kept: string[] = [];

  constructor(private readonly keeps = true) {}

  keep(databaseKey: string): Promise<boolean> {
    if (this.keeps) this.kept.push(databaseKey);
    return Promise.resolve(this.keeps);
  }
}
