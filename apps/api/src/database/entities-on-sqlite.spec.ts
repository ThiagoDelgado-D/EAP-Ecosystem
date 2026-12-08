import { randomBytes, randomUUID } from "node:crypto";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { ConfigService } from "@nestjs/config";
import { DataSource, type DataSourceOptions } from "typeorm";

describe("entities on SQLite", () => {
  const previousDbType = process.env.DB_TYPE;
  let databaseFolder: string;
  let dataSource: DataSource;
  let entityModules: {
    UserEntity: typeof import("@user/infrastructure").UserEntity;
    BreakEntity: typeof import("@pomodoro/infrastructure").BreakEntity;
    columnTypes: typeof import("infrastructure-lib").columnTypes;
  };

  beforeAll(async () => {
    process.env.DB_TYPE = "sqlite";
    const { databaseOptions, databaseEntities } = await import("./database-options.js");
    const { UserEntity } = await import("@user/infrastructure");
    const { BreakEntity } = await import("@pomodoro/infrastructure");
    const { columnTypes } = await import("infrastructure-lib");
    entityModules = { UserEntity, BreakEntity, columnTypes };

    databaseFolder = mkdtempSync(join(tmpdir(), "cauce-entities-"));
    const options = databaseOptions(
      new ConfigService({
        DB_TYPE: "sqlite",
        DB_PATH: join(databaseFolder, "cauce.db"),
        DB_KEY: randomBytes(32).toString("hex"),
      }),
    );
    dataSource = new DataSource({
      ...(options as DataSourceOptions),
      entities: databaseEntities,
      synchronize: true,
    });
    await dataSource.initialize();
  });

  afterAll(async () => {
    if (dataSource?.isInitialized) await dataSource.destroy();
    rmSync(databaseFolder, { recursive: true, force: true });
    if (previousDbType === undefined) delete process.env.DB_TYPE;
    else process.env.DB_TYPE = previousDbType;
  });

  test("should read the SQLite column types when DB_TYPE is sqlite", () => {
    expect(entityModules.columnTypes.instant).toBe("datetime");
  });

  test("should create a table for every entity", async () => {
    const tables: { name: string }[] = await dataSource.query(
      "SELECT name FROM sqlite_master WHERE type = 'table'",
    );
    const tableNames = tables.map((table) => table.name);

    dataSource.entityMetadatas.forEach((metadata) => {
      expect(tableNames).toContain(metadata.tableName);
    });
  });

  test("should keep a user's module list default and structured intake", async () => {
    const users = dataSource.getRepository(entityModules.UserEntity);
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
    const breaks = dataSource.getRepository(entityModules.BreakEntity);
    const startedAt = new Date();
    startedAt.setMilliseconds(0);
    const breakId = randomUUID();
    await breaks.insert({ id: breakId, userId: randomUUID(), startedAt, durationSec: 300 });

    const storedBreak = await breaks.findOneByOrFail({ id: breakId });

    expect(storedBreak.startedAt.getTime()).toBe(startedAt.getTime());
    expect(storedBreak.endedAt).toBeNull();
  });
});
