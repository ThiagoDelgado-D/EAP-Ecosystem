import { randomUUID } from "node:crypto";
import type { DataSource } from "typeorm";
import { createDbMock } from "../../testing/create-db-mock.js";
import { insertLearner } from "../../testing/insert-learner.js";
import { sqliteMigrations } from "./index.js";

const POSTGRES_INDEXES_WITHOUT_TRIGRAM = [
  "IDX_01b182afc0b78e428f7bf18b8c",
  "IDX_3144d31adb77f8fdd5aecf28f4",
  "IDX_57de40bc620f456c7311aa3a1e",
  "IDX_76ddae9cfaeb4840a3aa52fca9",
  "IDX_a342e407826030d2c9292b09c4",
  "idx_learning_path_edges_path_id",
  "idx_learning_path_edges_source_node",
  "idx_learning_path_edges_target_node",
  "idx_learning_path_nodes_path_id",
  "idx_learning_path_nodes_resource_id",
  "idx_learning_paths_user_id",
  "idx_learning_resources_user_id",
  "idx_pomodoro_breaks_user_id",
  "idx_pomodoro_segments_session_id",
  "idx_pomodoro_sessions_user_id",
  "idx_resource_relations_source_resource",
  "idx_resource_relations_target_resource",
  "idx_resource_relations_user_id",
  "idx_topics_user_lower_name",
];

const LEARNER_OWNED_TABLES = [
  "identities",
  "sessions",
  "topics",
  "learning_resources",
  "learning_paths",
  "pomodoro_sessions",
  "pomodoro_breaks",
  "recommendation_contexts",
];

describe("SQLite baseline migration", () => {
  let db: DataSource;

  beforeAll(async () => {
    db = await createDbMock();
  });

  afterAll(async () => {
    await db.destroy();
  });

  const createLearner = () => insertLearner(db);

  const createResource = async (learnerId: string) => {
    const resourceTypeId = randomUUID();
    await db.query(
      `INSERT INTO resource_types (id, code, "displayName") VALUES (?, ?, 'Article')`,
      [resourceTypeId, `article-${resourceTypeId}`],
    );
    const resourceId = randomUUID();
    await db.query(
      `INSERT INTO learning_resources (id, "userId", title, difficulty, "energyLevel", status, "resourceTypeId")
       VALUES (?, ?, 'Intro to SQL', 'easy', 'low', 'pending', ?)`,
      [resourceId, learnerId, resourceTypeId],
    );
    return resourceId;
  };

  const createPath = async (learnerId: string) => {
    const pathId = randomUUID();
    await db.query(
      `INSERT INTO learning_paths (id, "userId", title, mode) VALUES (?, ?, 'Databases', 'graph')`,
      [pathId, learnerId],
    );
    return pathId;
  };

  const createNode = async (pathId: string, learningResourceId: string | null = null) => {
    const nodeId = randomUUID();
    await db.query(
      `INSERT INTO learning_path_nodes (id, "pathId", title, "learningResourceId") VALUES (?, ?, 'Joins', ?)`,
      [nodeId, pathId, learningResourceId],
    );
    return nodeId;
  };

  const countRows = async (table: string, learnerId: string) => {
    const [row] = await db.query(`SELECT count(*) AS total FROM "${table}" WHERE "userId" = ?`, [
      learnerId,
    ]);
    return Number(row.total);
  };

  test("should create the same indexes as PostgreSQL except the trigram one", async () => {
    const indexes: { name: string }[] = await db.query(
      `SELECT name FROM sqlite_master WHERE type = 'index' AND name NOT LIKE 'sqlite_autoindex_%'`,
    );

    expect(indexes.map((index) => index.name).sort()).toEqual(
      [...POSTGRES_INDEXES_WITHOUT_TRIGRAM].sort(),
    );
  });

  test("should enforce foreign keys", async () => {
    const missingLearnerId = randomUUID();

    await expect(
      db.query(
        `INSERT INTO topics (id, "userId", name, color) VALUES (?, ?, 'SQL', 'pine')`,
        [randomUUID(), missingLearnerId],
      ),
    ).rejects.toThrow("FOREIGN KEY constraint failed");
  });

  test("should delete everything a learner owns along with the learner", async () => {
    const learnerId = await createLearner();
    await db.query(
      `INSERT INTO identities (id, "userId", provider, "providerSubject") VALUES (?, ?, 'local', ?)`,
      [randomUUID(), learnerId, learnerId],
    );
    await db.query(
      `INSERT INTO sessions (id, "userId", "refreshTokenHash", "expiresAt") VALUES (?, ?, ?, datetime('now'))`,
      [randomUUID(), learnerId, randomUUID()],
    );
    await db.query(`INSERT INTO topics (id, "userId", name, color) VALUES (?, ?, 'SQL', 'pine')`, [
      randomUUID(),
      learnerId,
    ]);
    await createResource(learnerId);
    await createNode(await createPath(learnerId));
    const focusSessionId = randomUUID();
    await db.query(
      `INSERT INTO pomodoro_sessions (id, "userId", "startedAt", "plannedMin") VALUES (?, ?, datetime('now'), 25)`,
      [focusSessionId, learnerId],
    );
    await db.query(
      `INSERT INTO pomodoro_segments (id, "sessionId", "startSec", "targetKind") VALUES (?, ?, 0, 'free')`,
      [randomUUID(), focusSessionId],
    );
    await db.query(
      `INSERT INTO pomodoro_breaks (id, "userId", "startedAt", "durationSec") VALUES (?, ?, datetime('now'), 300)`,
      [randomUUID(), learnerId],
    );
    await db.query(
      `INSERT INTO recommendation_contexts ("userId", "energyLevel") VALUES (?, 'medium')`,
      [learnerId],
    );

    await db.query(`DELETE FROM users WHERE id = ?`, [learnerId]);

    for (const table of LEARNER_OWNED_TABLES) {
      expect({ table, rows: await countRows(table, learnerId) }).toEqual({ table, rows: 0 });
    }
    const [segments] = await db.query(
      `SELECT count(*) AS total FROM pomodoro_segments WHERE "sessionId" = ?`,
      [focusSessionId],
    );
    expect(Number(segments.total)).toBe(0);
  });

  test("should keep a path step without its link when its resource is deleted", async () => {
    const learnerId = await createLearner();
    const resourceId = await createResource(learnerId);
    const nodeId = await createNode(await createPath(learnerId), resourceId);

    await db.query(`DELETE FROM learning_resources WHERE id = ?`, [resourceId]);

    const [node] = await db.query(
      `SELECT "learningResourceId" FROM learning_path_nodes WHERE id = ?`,
      [nodeId],
    );
    expect(node).toEqual({ learningResourceId: null });
  });

  test("should reject a step progress outside pending, in progress and done", async () => {
    const pathId = await createPath(await createLearner());

    await expect(
      db.query(
        `INSERT INTO learning_path_nodes (id, "pathId", title, progress) VALUES (?, ?, 'Joins', 'skipped')`,
        [randomUUID(), pathId],
      ),
    ).rejects.toThrow("CHECK constraint failed");
  });

  test("should reject an edge from a step to itself", async () => {
    const pathId = await createPath(await createLearner());
    const nodeId = await createNode(pathId);

    await expect(
      db.query(
        `INSERT INTO learning_path_edges (id, "pathId", "sourceNodeId", "targetNodeId") VALUES (?, ?, ?, ?)`,
        [randomUUID(), pathId, nodeId, nodeId],
      ),
    ).rejects.toThrow("CHECK constraint failed");
  });

  test("should reject an edge to a step of another path", async () => {
    const learnerId = await createLearner();
    const pathId = await createPath(learnerId);
    const ownStep = await createNode(pathId);
    const otherPathStep = await createNode(await createPath(learnerId));

    await expect(
      db.query(
        `INSERT INTO learning_path_edges (id, "pathId", "sourceNodeId", "targetNodeId") VALUES (?, ?, ?, ?)`,
        [randomUUID(), pathId, ownStep, otherPathStep],
      ),
    ).rejects.toThrow("FOREIGN KEY constraint failed");
  });

  test("should reject a relation from a resource to itself", async () => {
    const learnerId = await createLearner();
    const resourceId = await createResource(learnerId);

    await expect(
      db.query(
        `INSERT INTO resource_relations (id, "userId", "sourceResourceId", "targetResourceId", type) VALUES (?, ?, ?, ?, 'related')`,
        [randomUUID(), learnerId, resourceId, resourceId],
      ),
    ).rejects.toThrow("CHECK constraint failed");
  });

  test("should reject a topic name the learner already has, whatever its case", async () => {
    const learnerId = await createLearner();
    await db.query(`INSERT INTO topics (id, "userId", name, color) VALUES (?, ?, 'Databases', 'pine')`, [
      randomUUID(),
      learnerId,
    ]);

    await expect(
      db.query(`INSERT INTO topics (id, "userId", name, color) VALUES (?, ?, 'DATABASES', 'ember')`, [
        randomUUID(),
        learnerId,
      ]),
    ).rejects.toThrow("UNIQUE constraint failed");
  });

  test("should reject a second account with the same email", async () => {
    const learnerId = await createLearner();

    await expect(
      db.query(
        `INSERT INTO users (id, email, "firstName", "lastName") VALUES (?, ?, 'Learner', 'Copy')`,
        [randomUUID(), `${learnerId}@example.test`],
      ),
    ).rejects.toThrow("UNIQUE constraint failed");
  });

  test("should drop every table when every migration is reverted", async () => {
    await db.query(`PRAGMA foreign_keys = OFF`);
    for (let reverted = 0; reverted < sqliteMigrations.length; reverted++) {
      await db.undoLastMigration();
    }

    const tables: { name: string }[] = await db.query(
      `SELECT name FROM sqlite_master WHERE type = 'table' AND name NOT IN ('migrations', 'sqlite_sequence')`,
    );
    expect(tables).toEqual([]);
  });
});
