import EncryptedSqlite from "better-sqlite3-multiple-ciphers";
import { DataSource, type MigrationInterface } from "typeorm";
import { databaseEntities, registerSqlFunctions } from "../database-options.js";
import { sqliteMigrations } from "../migrations/sqlite/index.js";

export type MigrationClass = new () => MigrationInterface;

const everySqliteMigration: MigrationClass[] = sqliteMigrations;

export const sqliteMigrationsThrough = (lastMigration: MigrationClass): MigrationClass[] =>
  everySqliteMigration.slice(0, everySqliteMigration.indexOf(lastMigration) + 1);

export const createDbMock = async (
  database = ":memory:",
  migrations: MigrationClass[] = everySqliteMigration,
): Promise<DataSource> => {
  const dataSource = new DataSource({
    type: "better-sqlite3",
    driver: EncryptedSqlite,
    database,
    prepareDatabase: registerSqlFunctions,
    entities: databaseEntities,
    migrations,
    migrationsRun: true,
  });
  await dataSource.initialize();
  return dataSource;
};
