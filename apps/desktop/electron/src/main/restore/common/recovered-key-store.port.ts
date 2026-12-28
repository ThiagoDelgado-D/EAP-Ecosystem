export interface RecoveredKeyStore {
  keep(databaseKey: string): Promise<boolean>;
}
