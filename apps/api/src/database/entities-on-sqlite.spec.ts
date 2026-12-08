import { randomUUID } from "node:crypto";
import type { DataSource } from "typeorm";
import { columnTypes } from "infrastructure-lib";
import { BreakEntity } from "@pomodoro/infrastructure";
import { UserEntity } from "@user/infrastructure";
import { createDbMock } from "./testing/create-db-mock.js";

describe("entities on SQLite", () => {
  let db: DataSource;

  beforeAll(async () => {
    db = await createDbMock();
  });

  afterAll(async () => {
    await db.destroy();
  });

  test("should read the SQLite column types when DB_TYPE is sqlite", () => {
    expect(columnTypes.instant).toBe("datetime");
  });

  test("should find every column of every entity in the migrated schema", async () => {
    for (const metadata of db.entityMetadatas) {
      const tableColumns: { name: string }[] = await db.query(
        `PRAGMA table_info("${metadata.tableName}")`,
      );
      const columnNames = tableColumns.map((column) => column.name);

      metadata.columns.forEach((column) => {
        expect(columnNames).toContain(column.databaseName);
      });
    }
  });

  test("should have no migration left to run", async () => {
    expect(await db.showMigrations()).toBe(false);
  });

  test("should keep a user's module list default and structured intake", async () => {
    const users = db.getRepository(UserEntity);
    const learnerIntake = { goals: ["pass the exam"], studyStyle: "short blocks" };
    const learnerId = randomUUID();
    await users.insert({
      id: learnerId,
      email: `${learnerId}@example.test`,
      firstName: "Learner",
      lastName: "Local",
      intake: learnerIntake,
    });

    const storedUser = await users.findOneByOrFail({ id: learnerId });

    expect(storedUser.enabledModules).toEqual(["learning-paths", "pomodoro", "recommendation"]);
    expect(storedUser.widgetConfig).toEqual([]);
    expect(storedUser.intake).toEqual(learnerIntake);
  });

  test("should return an instant as the same moment it stored", async () => {
    const users = db.getRepository(UserEntity);
    const breaks = db.getRepository(BreakEntity);
    const learnerId = randomUUID();
    await users.insert({
      id: learnerId,
      email: `${learnerId}@example.test`,
      firstName: "Learner",
      lastName: "Local",
    });
    const startedAt = new Date();
    startedAt.setMilliseconds(0);
    const breakId = randomUUID();
    await breaks.insert({ id: breakId, userId: learnerId, startedAt, durationSec: 300 });

    const storedBreak = await breaks.findOneByOrFail({ id: breakId });

    expect(storedBreak.startedAt.getTime()).toBe(startedAt.getTime());
    expect(storedBreak.endedAt).toBeNull();
  });
});
