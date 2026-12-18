import type { DataSource } from "typeorm";
import { connectionOf } from "../database/sqlite-connection.js";
import { shellSecrets } from "../shell-secrets.js";
import { backupPlaces } from "./backup-places.js";
import { BackupService } from "./backup-service.js";

export const shellBackupsOf = (
  dataSource: DataSource,
): BackupService | undefined => {
  const places = backupPlaces();
  const secrets = shellSecrets();
  if (!places || !secrets) return undefined;
  return new BackupService(
    { database: connectionOf(dataSource), databaseKey: secrets.databaseKey },
    places,
  );
};
