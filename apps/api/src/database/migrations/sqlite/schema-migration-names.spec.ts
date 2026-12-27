import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import type { DataSource } from "typeorm";
import { createDbMock } from "../../testing/create-db-mock.js";
import { sqliteSchemaMigrationNames } from "./schema-migration-names.js";

describe("SQLite schema migration names", () => {
  let directory: string;
  let db: DataSource;

  beforeEach(async () => {
    directory = await mkdtemp(join(tmpdir(), "cauce-schema-migrations-"));
  });

  afterEach(async () => {
    await db.destroy();
    await rm(directory, { recursive: true, force: true });
  });

  test("should be the names a migrated database records, in the order it ran them", async () => {
    db = await createDbMock(join(directory, "cauce.db"));

    const recorded = await db.query(
      `SELECT "name" FROM "migrations" ORDER BY "timestamp"`,
    );

    expect(sqliteSchemaMigrationNames()).toEqual(
      recorded.map(({ name }: { name: string }) => name),
    );
  });
});
