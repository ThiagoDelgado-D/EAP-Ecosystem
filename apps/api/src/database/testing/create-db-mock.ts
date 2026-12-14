import EncryptedSqlite from "better-sqlite3-multiple-ciphers";
import { DataSource } from "typeorm";
import { databaseEntities, registerSqlFunctions } from "../database-options.js";
import { sqliteMigrations } from "../migrations/sqlite/index.js";

export const createDbMock = async (database = ":memory:"): Promise<DataSource> => {
  const dataSource = new DataSource({
    type: "better-sqlite3",
    driver: EncryptedSqlite,
    database,
    prepareDatabase: registerSqlFunctions,
    entities: databaseEntities,
    migrations: sqliteMigrations,
    migrationsRun: true,
  });
  await dataSource.initialize();
  return dataSource;
};
