import { faker } from "@faker-js/faker";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import type { DataSource } from "typeorm";
import {
  createDbMock,
  sqliteMigrationsThrough,
} from "../../testing/create-db-mock.js";
import { insertLearner } from "../../testing/insert-learner.js";
import { MakeEmailAndLastNameOptional1780700000000 } from "./1780700000000-make-email-and-last-name-optional.js";

describe("Last seen version migration on SQLite", () => {
  let directory: string;
  let databasePath: string;
  let db: DataSource;

  beforeEach(async () => {
    directory = await mkdtemp(join(tmpdir(), "cauce-last-seen-version-"));
    databasePath = join(directory, "cauce.db");
  });

  afterEach(async () => {
    await db.destroy();
    await rm(directory, { recursive: true, force: true });
  });

  const lastSeenVersionOf = async (learnerId: string) => {
    const [learner] = await db.query(
      `SELECT "lastSeenVersion" FROM users WHERE id = ?`,
      [learnerId],
    );
    return learner.lastSeenVersion;
  };

  test("should give a returning learner no last seen version when the app updates", async () => {
    db = await createDbMock(
      databasePath,
      sqliteMigrationsThrough(MakeEmailAndLastNameOptional1780700000000),
    );
    const returningLearnerId = await insertLearner(db);
    await db.destroy();

    db = await createDbMock(databasePath);

    expect(await lastSeenVersionOf(returningLearnerId)).toBeNull();
  });

  test("should keep the learner when reverted", async () => {
    db = await createDbMock(databasePath);
    const learnerId = await insertLearner(db);
    await db.query(`UPDATE users SET "lastSeenVersion" = ? WHERE id = ?`, [
      faker.system.semver(),
      learnerId,
    ]);

    await db.undoLastMigration();

    const [keptLearner] = await db.query(`SELECT id FROM users WHERE id = ?`, [
      learnerId,
    ]);
    expect(keptLearner.id).toBe(learnerId);
  });
});
