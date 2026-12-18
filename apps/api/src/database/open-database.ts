import { DataSource, type DataSourceOptions } from "typeorm";
import { backupPlaces } from "../backups/backup-places.js";
import { BackupService } from "../backups/backup-service.js";
import { migrateAfterBackingUp } from "../backups/migrate-after-backing-up.js";
import { shellSecrets } from "../shell-secrets.js";
import { connectionOf } from "./sqlite-connection.js";

export class MissingDatabaseOptionsError extends Error {
  constructor() {
    super("Cauce was asked to open its database without any options");
    this.name = "MissingDatabaseOptionsError";
  }
}

const backupsBeforeMigrating = (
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

export const openDatabase = async (
  options?: DataSourceOptions,
): Promise<DataSource> => {
  if (!options) throw new MissingDatabaseOptionsError();
  const dataSource = await new DataSource(options).initialize();
  if (options.type !== "better-sqlite3") return dataSource;

  try {
    await migrateAfterBackingUp(dataSource, backupsBeforeMigrating(dataSource));
  } catch (error) {
    await dataSource.destroy();
    throw error;
  }
  return dataSource;
};
