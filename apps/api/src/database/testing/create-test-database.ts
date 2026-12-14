import { randomUUID } from "node:crypto";
import { mkdtemp, readdir, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { DataSource, type MigrationInterface } from "typeorm";
import { databaseEngineFrom, type DatabaseEngine } from "infrastructure-lib";
import { databaseEntities } from "../database-options.js";
import { createDbMock } from "./create-db-mock.js";

export interface TestDatabase {
  dataSource: DataSource;
  destroy: () => Promise<void>;
}

export class MissingTestDatabaseUrlError extends Error {
  constructor() {
    super(
      "TEST_DATABASE_URL must point at a PostgreSQL database to run repository specs on it",
    );
    this.name = "MissingTestDatabaseUrlError";
  }
}

export const testDatabaseEngine = databaseEngineFrom(process.env.DB_TYPE);

const uniqueViolationCodes: Record<DatabaseEngine, string> = {
  postgres: "23505",
  sqlite: "SQLITE_CONSTRAINT_UNIQUE",
};

export const uniqueViolationCode = uniqueViolationCodes[testDatabaseEngine];

const SHARED_EXTENSIONS_LOCK = 395;

type MigrationClass = new () => MigrationInterface;

const postgresMigrations = async (): Promise<MigrationClass[]> => {
  const directory = fileURLToPath(
    new URL("../migrations/postgres/", import.meta.url),
  );
  const fileNames = (await readdir(directory))
    .filter((fileName) => fileName.endsWith(".ts"))
    .sort();
  const modules = await Promise.all(
    fileNames.map(
      async (fileName) => (await import(join(directory, fileName))) as object,
    ),
  );
  return modules.flatMap((module) => Object.values(module) as MigrationClass[]);
};

const installSharedExtensions = async (admin: DataSource): Promise<void> => {
  await admin.transaction(async (manager) => {
    await manager.query(
      `SELECT pg_advisory_xact_lock(${SHARED_EXTENSIONS_LOCK})`,
    );
    await manager.query(`CREATE EXTENSION IF NOT EXISTS pg_trgm SCHEMA public`);
    await manager.query(
      `CREATE EXTENSION IF NOT EXISTS unaccent SCHEMA public`,
    );
  });
};

const createPostgresTestDatabase = async (): Promise<TestDatabase> => {
  const url = process.env.TEST_DATABASE_URL;
  if (!url) {
    throw new MissingTestDatabaseUrlError();
  }

  const schema = `test_${randomUUID().replaceAll("-", "")}`;
  const admin = new DataSource({ type: "postgres", url });
  await admin.initialize();
  await installSharedExtensions(admin);
  await admin.query(`CREATE SCHEMA "${schema}"`);

  const dataSource = new DataSource({
    type: "postgres",
    url,
    schema,
    extra: { options: `-c search_path=${schema},public` },
    entities: databaseEntities,
    migrations: await postgresMigrations(),
    migrationsRun: true,
  });
  await dataSource.initialize();

  return {
    dataSource,
    destroy: async () => {
      await dataSource.destroy();
      await admin.query(`DROP SCHEMA "${schema}" CASCADE`);
      await admin.destroy();
    },
  };
};

const createSqliteTestDatabase = async (): Promise<TestDatabase> => {
  const directory = await mkdtemp(join(tmpdir(), "cauce-repository-spec-"));
  const dataSource = await createDbMock(join(directory, "cauce.db"));

  return {
    dataSource,
    destroy: async () => {
      await dataSource.destroy();
      await rm(directory, { recursive: true, force: true });
    },
  };
};

export const createTestDatabase = (): Promise<TestDatabase> =>
  testDatabaseEngine === "postgres"
    ? createPostgresTestDatabase()
    : createSqliteTestDatabase();
