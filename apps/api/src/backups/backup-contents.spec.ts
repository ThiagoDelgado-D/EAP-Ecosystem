import { randomUUID } from "node:crypto";
import EncryptedSqlite from "better-sqlite3-multiple-ciphers";
import type { DataSource } from "typeorm";
import type { UUID } from "domain-lib";
import {
  createDbMock,
  sqliteMigrationsThrough,
} from "../database/testing/create-db-mock.js";
import { insertLearner } from "../database/testing/insert-learner.js";
import { insertResource } from "../database/testing/insert-resource.js";
import { sqliteMigrations } from "../database/migrations/sqlite/index.js";
import {
  appliedSchemaMigration,
  backupContentsOf,
  NoSchemaMigrationError,
} from "./backup-contents.js";

const ONE_HOUR_MS = 60 * 60 * 1000;

const sqliteDate = (moment: Date): string =>
  moment.toISOString().replace("T", " ").replace("Z", "");

const connectionOf = (dataSource: DataSource): EncryptedSqlite.Database =>
  (
    dataSource.driver as unknown as {
      databaseConnection: EncryptedSqlite.Database;
    }
  ).databaseConnection;

const insertFocusSession = (
  database: EncryptedSqlite.Database,
  learnerId: UUID,
  startedAt: Date,
): void => {
  database
    .prepare(
      `INSERT INTO "pomodoro_sessions" ("id", "userId", "startedAt", "plannedMin") VALUES (?, ?, ?, ?)`,
    )
    .run(randomUUID(), learnerId, sqliteDate(startedAt), 25);
};

const insertLearningPath = (
  database: EncryptedSqlite.Database,
  learnerId: UUID,
  title: string,
): void => {
  database
    .prepare(
      `INSERT INTO "learning_paths" ("id", "userId", "title", "mode") VALUES (?, ?, ?, ?)`,
    )
    .run(randomUUID(), learnerId, title, "sequential");
};

describe("backupContentsOf", () => {
  let dataSource: DataSource;
  let database: EncryptedSqlite.Database;

  beforeEach(async () => {
    dataSource = await createDbMock();
    database = connectionOf(dataSource);
  });

  afterEach(async () => {
    await dataSource.destroy();
  });

  it("finds nothing in a database that was just created", () => {
    expect(backupContentsOf(database)).toEqual({
      resources: 0,
      focusSessions: 0,
      learningPaths: 0,
      lastActivityAt: null,
    });
  });

  it("counts resources, focus sessions and learning paths", async () => {
    const learnerId = await insertLearner(dataSource);
    await insertResource(
      dataSource,
      learnerId,
      "Designing Data-Intensive Applications",
    );
    await insertResource(dataSource, learnerId, "Crafting Interpreters");
    insertFocusSession(database, learnerId, new Date());
    insertLearningPath(database, learnerId, "Backend fundamentals");

    expect(backupContentsOf(database)).toMatchObject({
      resources: 2,
      focusSessions: 1,
      learningPaths: 1,
    });
  });

  it("takes the latest moment anything was touched as the last activity", async () => {
    const learnerId = await insertLearner(dataSource);
    await insertResource(
      dataSource,
      learnerId,
      "The Rust Programming Language",
    );
    const latestFocusSession = new Date(Date.now() + ONE_HOUR_MS);
    insertFocusSession(database, learnerId, new Date(Date.now() - ONE_HOUR_MS));
    insertFocusSession(database, learnerId, latestFocusSession);

    expect(backupContentsOf(database).lastActivityAt).toBe(
      latestFocusSession.toISOString(),
    );
  });
});

describe("appliedSchemaMigration", () => {
  it("names the last migration the database ran", async () => {
    const dataSource = await createDbMock();

    const name = appliedSchemaMigration(connectionOf(dataSource));

    await dataSource.destroy();
    expect(name).toBe(sqliteMigrations[sqliteMigrations.length - 1].name);
  });

  it("names an earlier migration when the database stopped there", async () => {
    const [baseline] = sqliteMigrations;
    const dataSource = await createDbMock(
      ":memory:",
      sqliteMigrationsThrough(baseline),
    );

    const name = appliedSchemaMigration(connectionOf(dataSource));

    await dataSource.destroy();
    expect(name).toBe(baseline.name);
  });

  it("refuses a database with no migrations applied", () => {
    const database = new EncryptedSqlite(":memory:");
    database.exec(
      `CREATE TABLE "migrations" ("id" integer PRIMARY KEY, "timestamp" bigint NOT NULL, "name" varchar NOT NULL)`,
    );

    expect(() => appliedSchemaMigration(database)).toThrow(
      NoSchemaMigrationError,
    );
    database.close();
  });
});
