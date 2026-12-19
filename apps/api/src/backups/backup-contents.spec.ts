import { faker } from "@faker-js/faker";
import EncryptedSqlite from "better-sqlite3-multiple-ciphers";
import type { DataSource } from "typeorm";
import {
  createDbMock,
  sqliteMigrationsThrough,
} from "../database/testing/create-db-mock.js";
import { insertFocusSession } from "../database/testing/insert-focus-session.js";
import { insertLearner } from "../database/testing/insert-learner.js";
import { insertLocalIdentity } from "../database/testing/insert-local-identity.js";
import { insertResource } from "../database/testing/insert-resource.js";
import { sqliteMigrations } from "../database/migrations/sqlite/index.js";
import {
  appliedSchemaMigration,
  backupContentsOf,
  localProfileIdOf,
  NoSchemaMigrationError,
} from "./backup-contents.js";
import { connectionOf } from "../database/sqlite-connection.js";
import { seedLearner } from "./testing/learner-database.js";

const ONE_HOUR_MS = 60 * 60 * 1000;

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

  it("counts what a learner has recorded", async () => {
    const learner = await seedLearner(dataSource);

    expect(backupContentsOf(database)).toMatchObject({
      resources: learner.resourceTitles.length,
      focusSessions: learner.focusSessions,
      learningPaths: learner.learningPaths,
    });
  });

  it("takes the latest moment anything was touched as the last activity", async () => {
    const learnerId = await insertLearner(dataSource);
    await insertResource(dataSource, learnerId, faker.book.title());
    const latestFocusSession = new Date(Date.now() + ONE_HOUR_MS);
    await insertFocusSession(
      dataSource,
      learnerId,
      new Date(Date.now() - ONE_HOUR_MS),
    );
    await insertFocusSession(dataSource, learnerId, latestFocusSession);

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

describe("localProfileIdOf", () => {
  let dataSource: DataSource;

  beforeEach(async () => {
    dataSource = await createDbMock();
  });

  afterEach(async () => {
    await dataSource.destroy();
  });

  it("finds the profile that opens Cauce on this computer", async () => {
    const learnerId = await insertLearner(dataSource);
    await insertLocalIdentity(dataSource, learnerId);

    expect(localProfileIdOf(connectionOf(dataSource))).toBe(learnerId);
  });

  it("finds none before the first launch created a profile", () => {
    expect(localProfileIdOf(connectionOf(dataSource))).toBeUndefined();
  });

  it("ignores a learner without a local identity", async () => {
    await insertLearner(dataSource);

    expect(localProfileIdOf(connectionOf(dataSource))).toBeUndefined();
  });

  it("finds none in a database no migration has created tables in yet", () => {
    const untouchedDatabase = new EncryptedSqlite(":memory:");

    expect(localProfileIdOf(untouchedDatabase)).toBeUndefined();

    untouchedDatabase.close();
  });
});
