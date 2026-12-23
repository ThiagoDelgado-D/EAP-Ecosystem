import { randomUUID } from "node:crypto";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import type { DataSource } from "typeorm";
import { createDbMock, sqliteMigrationsThrough } from "../../testing/create-db-mock.js";
import { insertLearner } from "../../testing/insert-learner.js";
import { AddResourceTypeCatalog1780500000000 } from "./1780500000000-add-resource-type-catalog.js";
import {
  ForeignKeysEnabledError,
  MakeEmailAndLastNameOptional1780700000000,
} from "./1780700000000-make-email-and-last-name-optional.js";

describe("Optional email and last name migration on SQLite", () => {
  let directory: string;
  let databasePath: string;
  let db: DataSource;

  beforeEach(async () => {
    directory = await mkdtemp(join(tmpdir(), "cauce-optional-contact-"));
    databasePath = join(directory, "cauce.db");
  });

  afterEach(async () => {
    await db.destroy();
    await rm(directory, { recursive: true, force: true });
  });

  const openPreviousVersion = () =>
    createDbMock(databasePath, sqliteMigrationsThrough(AddResourceTypeCatalog1780500000000));

  const openCurrentVersion = () => createDbMock(databasePath);

  const openThisVersion = () =>
    createDbMock(
      databasePath,
      sqliteMigrationsThrough(MakeEmailAndLastNameOptional1780700000000),
    );

  const signInLearner = async (learnerId: string) => {
    await db.query(
      `INSERT INTO identities (id, "userId", provider, "providerSubject", verified)
       VALUES (?, ?, 'magic-link', ?, 1)`,
      [randomUUID(), learnerId, `${learnerId}@example.test`],
    );
    await db.query(
      `INSERT INTO sessions (id, "userId", "refreshTokenHash", "expiresAt")
       VALUES (?, ?, ?, datetime('now', '+1 day'))`,
      [randomUUID(), learnerId, randomUUID()],
    );
  };

  const countOwnedBy = async (table: string, learnerId: string) => {
    const [row] = await db.query(
      `SELECT count(*) AS total FROM ${table} WHERE "userId" = ?`,
      [learnerId],
    );
    return Number(row.total);
  };

  const revertWithForeignKeysOff = async () => {
    await db.query(`PRAGMA foreign_keys = OFF`);
    await db.undoLastMigration();
  };

  test("should keep a returning learner's identities and sessions when the app updates", async () => {
    db = await openPreviousVersion();
    const returningLearnerId = await insertLearner(db);
    await signInLearner(returningLearnerId);
    await db.destroy();

    db = await openCurrentVersion();

    expect(await countOwnedBy("identities", returningLearnerId)).toBe(1);
    expect(await countOwnedBy("sessions", returningLearnerId)).toBe(1);
    expect(await db.query(`PRAGMA foreign_key_check`)).toEqual([]);
  });

  test("should still remove a learner's identities and sessions with the learner", async () => {
    db = await openCurrentVersion();
    const departingLearnerId = await insertLearner(db);
    await signInLearner(departingLearnerId);

    await db.query(`DELETE FROM users WHERE id = ?`, [departingLearnerId]);

    expect(await countOwnedBy("identities", departingLearnerId)).toBe(0);
    expect(await countOwnedBy("sessions", departingLearnerId)).toBe(0);
  });

  test("should refuse to revert with foreign keys on instead of deleting the learners' data", async () => {
    db = await openThisVersion();
    const signedInLearnerId = await insertLearner(db);
    await signInLearner(signedInLearnerId);

    await expect(db.undoLastMigration()).rejects.toMatchObject({
      name: new ForeignKeysEnabledError().name,
    });

    expect(await countOwnedBy("identities", signedInLearnerId)).toBe(1);
  });

  test("should give a profile without a last name an empty one when reverted", async () => {
    db = await openThisVersion();
    const profileId = randomUUID();
    await db.query(
      `INSERT INTO users (id, email, "firstName") VALUES (?, ?, 'Grace')`,
      [profileId, `${profileId}@example.test`],
    );

    await revertWithForeignKeysOff();

    const [revertedProfile] = await db.query(`SELECT "lastName" FROM users WHERE id = ?`, [
      profileId,
    ]);
    expect(revertedProfile.lastName).toBe("");
  });

  test("should refuse to revert while a profile has no email", async () => {
    db = await openThisVersion();
    const localProfileId = randomUUID();
    await db.query(`INSERT INTO users (id, "firstName") VALUES (?, 'Ada')`, [localProfileId]);

    await expect(revertWithForeignKeysOff()).rejects.toThrow(/NOT NULL/);

    const [keptProfile] = await db.query(`SELECT id FROM users WHERE id = ?`, [localProfileId]);
    expect(keptProfile.id).toBe(localProfileId);
  });
});
