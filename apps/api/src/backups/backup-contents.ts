import type EncryptedSqlite from "better-sqlite3-multiple-ciphers";
import { IdentityProvider } from "@user/domain";

export interface BackupContents {
  resources: number;
  focusSessions: number;
  learningPaths: number;
  lastActivityAt: string | null;
}

export class NoSchemaMigrationError extends Error {
  constructor() {
    super("Cauce's database has no migrations applied yet.");
    this.name = "NoSchemaMigrationError";
  }
}

const LAST_ACTIVITY = `
  SELECT max("moment") FROM (
    SELECT max("updatedAt") AS "moment" FROM "learning_resources"
    UNION ALL SELECT max("lastViewedAt") FROM "learning_resources"
    UNION ALL SELECT max("updatedAt") FROM "learning_paths"
    UNION ALL SELECT max(coalesce("completedAt", "startedAt")) FROM "pomodoro_sessions"
    UNION ALL SELECT max(coalesce("endedAt", "startedAt")) FROM "pomodoro_breaks"
  )`;

const LOCAL_PROFILE = `SELECT "userId" FROM "identities" WHERE "provider" = ? LIMIT 1`;

const IDENTITIES_TABLE = `SELECT 1 FROM "sqlite_master" WHERE "type" = 'table' AND "name" = 'identities'`;

const LAST_MIGRATION = `SELECT "name" FROM "migrations" ORDER BY "timestamp" DESC LIMIT 1`;

const countOf = (database: EncryptedSqlite.Database, table: string): number =>
  database.prepare(`SELECT count(*) FROM "${table}"`).pluck().get() as number;

const isoFromSqliteDate = (moment: string): string =>
  new Date(`${moment.replace(" ", "T")}Z`).toISOString();

export const backupContentsOf = (
  database: EncryptedSqlite.Database,
): BackupContents => {
  const lastActivity = database.prepare(LAST_ACTIVITY).pluck().get() as
    | string
    | null;

  return {
    resources: countOf(database, "learning_resources"),
    focusSessions: countOf(database, "pomodoro_sessions"),
    learningPaths: countOf(database, "learning_paths"),
    lastActivityAt: lastActivity ? isoFromSqliteDate(lastActivity) : null,
  };
};

export const appliedSchemaMigration = (
  database: EncryptedSqlite.Database,
): string => {
  const name = database.prepare(LAST_MIGRATION).pluck().get() as
    | string
    | undefined;
  if (!name) throw new NoSchemaMigrationError();
  return name;
};

export const localProfileIdOf = (
  database: EncryptedSqlite.Database,
): string | undefined => {
  if (!database.prepare(IDENTITIES_TABLE).get()) return undefined;
  return database.prepare(LOCAL_PROFILE).pluck().get(IdentityProvider.LOCAL) as
    | string
    | undefined;
};
