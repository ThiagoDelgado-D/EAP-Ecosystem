import type { AppDataFolder } from "../app-data-folder.port.js";

export type AppDataFolderStep = "staged" | "set aside" | "placed" | "discarded";

export interface AppDataFolderFailures {
  staging?: boolean;
  settingAside?: boolean;
  placing?: boolean;
}

export class FakeAppDataFolder implements AppDataFolder {
  readonly steps: AppDataFolderStep[] = [];
  stagedFrom: string | undefined;
  setAsideAt: Date | undefined;

  constructor(private readonly failures: AppDataFolderFailures = {}) {}

  stageBackup(backup: string): boolean {
    if (this.failures.staging) return false;
    this.stagedFrom = backup;
    this.steps.push("staged");
    return true;
  }

  setAsideCurrentData(now: Date): boolean {
    if (this.failures.settingAside) return false;
    this.setAsideAt = now;
    this.steps.push("set aside");
    return true;
  }

  placeStagedBackup(): boolean {
    if (this.failures.placing) return false;
    this.steps.push("placed");
    return true;
  }

  discardStagedBackup(): void {
    this.steps.push("discarded");
  }
}
