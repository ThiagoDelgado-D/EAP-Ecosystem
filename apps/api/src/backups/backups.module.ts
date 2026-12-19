import { Module } from "@nestjs/common";
import { DataSource } from "typeorm";
import { JwtServiceImpl } from "infrastructure-lib";
import { EnvironmentService } from "../config/environment.service.js";
import { BackupService } from "./backup-service.js";
import { BackupsController } from "./backups.controller.js";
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
  controllers: [BackupsController],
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
    {
      provide: "IJwtService",
      useFactory: (env: EnvironmentService) =>
        new JwtServiceImpl({
          secret: env.jwtSecret,
          expiresInSeconds: env.jwtExpiresInSeconds,
        }),
      inject: [EnvironmentService],
    },
  ],
  exports: [BackupService],
})
export class BackupsModule {}

export const backupModules = (isDesktop: boolean): (typeof BackupsModule)[] =>
  isDesktop ? [BackupsModule] : [];
