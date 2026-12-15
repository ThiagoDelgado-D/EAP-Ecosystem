import { randomUUID } from "node:crypto";
import type { DataSource } from "typeorm";
import { createDbMock, sqliteMigrationsThrough } from "../../testing/create-db-mock.js";
import { insertLearner } from "../../testing/insert-learner.js";
import { AddResourceTypeCatalog1780500000000 } from "./1780500000000-add-resource-type-catalog.js";

describe("Resource type catalog migration on SQLite", () => {
  let db: DataSource;

  beforeEach(async () => {
    db = await createDbMock(":memory:", sqliteMigrationsThrough(AddResourceTypeCatalog1780500000000));
  });

  afterEach(async () => {
    await db.destroy();
  });

  const saveResourceOfType = async (code: string) => {
    const learnerId = await insertLearner(db);
    const [resourceType] = await db.query(`SELECT id FROM resource_types WHERE code = ?`, [code]);
    await db.query(
      `INSERT INTO learning_resources (id, "userId", title, difficulty, "energyLevel", status, "resourceTypeId")
       VALUES (?, ?, 'Clean Architecture', 'medium', 'medium', 'pending', ?)`,
      [randomUUID(), learnerId, resourceType.id],
    );
    return learnerId;
  };

  const remainingCodes = async () => {
    const rows: { code: string }[] = await db.query(
      `SELECT code FROM resource_types ORDER BY code`,
    );
    return rows.map((row) => row.code);
  };

  test("should start a new database with every resource type active", async () => {
    const rows: { code: string; displayName: string; isActive: number }[] = await db.query(
      `SELECT code, "displayName", "isActive" FROM resource_types ORDER BY code`,
    );

    expect(rows).toEqual([
      { code: "article", displayName: "Article", isActive: 1 },
      { code: "book", displayName: "Book", isActive: 1 },
      { code: "course", displayName: "Course", isActive: 1 },
      { code: "podcast", displayName: "Podcast", isActive: 1 },
      { code: "video", displayName: "Video", isActive: 1 },
    ]);
  });

  test("should let a new learner save a first resource of a catalog type", async () => {
    const learnerId = await saveResourceOfType("book");

    const [saved] = await db.query(
      `SELECT count(*) AS total FROM learning_resources WHERE "userId" = ?`,
      [learnerId],
    );
    expect(Number(saved.total)).toBe(1);
  });

  test("should remove only the catalog when reverted", async () => {
    await db.query(
      `INSERT INTO resource_types (id, code, "displayName") VALUES (?, 'paper', 'Paper')`,
      [randomUUID()],
    );

    await db.undoLastMigration();

    expect(await remainingCodes()).toEqual(["paper"]);
  });

  test("should keep a catalog type a resource still uses when reverted", async () => {
    await saveResourceOfType("book");

    await db.undoLastMigration();

    expect(await remainingCodes()).toEqual(["book"]);
  });
});
