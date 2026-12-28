import {
  Logger,
  type OnApplicationBootstrap,
  type OnApplicationShutdown,
} from "@nestjs/common";
import { dayOf } from "./backup-retention.js";
import type { BackupRun, BackupService } from "./backup-service.js";

export const DAILY_CHECK_EVERY_MS = 60 * 60 * 1000;

export class DailyBackup
  implements OnApplicationBootstrap, OnApplicationShutdown
{
  private readonly logger = new Logger(DailyBackup.name);
  private check: NodeJS.Timeout | undefined;

  constructor(
    private readonly backups: BackupService,
    private readonly now: () => Date = () => new Date(),
  ) {}

  async backUpIfDue(): Promise<BackupRun | undefined> {
    if (this.backedUpToday()) return undefined;
    return this.backups.backUp({ type: "daily" });
  }

  start(): void {
    this.checkNow();
    this.check = setInterval(() => this.checkNow(), DAILY_CHECK_EVERY_MS);
    this.check.unref();
  }

  stop(): void {
    clearInterval(this.check);
  }

  onApplicationBootstrap(): void {
    this.start();
  }

  onApplicationShutdown(): void {
    this.stop();
  }

  private backedUpToday(): boolean {
    return this.backups
      .lastBackups()
      .every(
        (folder) =>
          folder.state === "missing" ||
          (folder.lastBackupAt !== null &&
            dayOf(new Date(folder.lastBackupAt)) === dayOf(this.now())),
      );
  }

  private checkNow(): void {
    this.backUpIfDue().catch((error: unknown) =>
      this.logger.error("The daily backup check failed", error),
    );
  }
}
