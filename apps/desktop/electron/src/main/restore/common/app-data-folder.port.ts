export interface AppDataFolder {
  stageBackup(backup: string): boolean;
  setAsideCurrentData(now: Date): boolean;
  placeStagedBackup(profileId: string): boolean;
  bringBackCurrentData(): boolean;
  discardStagedBackup(): void;
}
