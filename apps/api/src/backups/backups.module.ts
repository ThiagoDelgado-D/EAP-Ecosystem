import { Module } from "@nestjs/common";
import { DataSource } from "typeorm";
import { BackupService } from "./backup-service.js";
import { DailyBackup } from "./daily-backup.js";
import { shellBackupsOf } from "./shell-backups.js";

export class ShellBackupsMissingError extends Error {
  constructor() {
    super("The desktop API started without knowing where backups go");
    this.name = "ShellBackupsMissingError";
  }
}

const backupServiceOf = (dataSource: DataSource): BackupService => {
  const backups = shellBackupsOf(dataSource);
  if (!backups) throw new ShellBackupsMissingError();
  return backups;
};

@Module({
  providers: [
    {
      provide: BackupService,
      useFactory: backupServiceOf,
      inject: [DataSource],
    },
    {
      provide: DailyBackup,
      useFactory: (backups: BackupService) => new DailyBackup(backups),
      inject: [BackupService],
    },
  ],
  exports: [BackupService],
})
export class BackupsModule {}

export const backupModules = (isDesktop: boolean): (typeof BackupsModule)[] =>
  isDesktop ? [BackupsModule] : [];
