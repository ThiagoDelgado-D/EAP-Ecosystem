import type EncryptedSqlite from "better-sqlite3-multiple-ciphers";
import type { DataSource } from "typeorm";

export const connectionOf = (
  dataSource: DataSource,
): EncryptedSqlite.Database =>
  (
    dataSource.driver as unknown as {
      databaseConnection: EncryptedSqlite.Database;
    }
  ).databaseConnection;
