import { DataSource, type DataSourceOptions } from "typeorm";
import { migrateAfterBackingUp } from "../backups/migrate-after-backing-up.js";
import { shellBackupsOf } from "../backups/shell-backups.js";

export class MissingDatabaseOptionsError extends Error {
  constructor() {
    super("Cauce was asked to open its database without any options");
    this.name = "MissingDatabaseOptionsError";
  }
}

export const openDatabase = async (
  options?: DataSourceOptions,
): Promise<DataSource> => {
  if (!options) throw new MissingDatabaseOptionsError();
  const dataSource = await new DataSource(options).initialize();
  if (options.type !== "better-sqlite3") return dataSource;

  try {
    await migrateAfterBackingUp(dataSource, shellBackupsOf(dataSource));
  } catch (error) {
    await dataSource.destroy();
    throw error;
  }
  return dataSource;
};
