export interface AppDataFolder {
  stageBackup(backup: string): boolean;
  setAsideCurrentData(now: Date): boolean;
  placeStagedBackup(): boolean;
  bringBackCurrentData(): boolean;
  discardStagedBackup(): void;
}
