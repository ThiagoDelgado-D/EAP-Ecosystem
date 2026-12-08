import type { DataSource } from "typeorm";
import { createDbMock } from "../../testing/create-db-mock.js";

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

describe("SQLite baseline migration", () => {
  let db: DataSource;

  beforeAll(async () => {
    db = await createDbMock();
  });

  afterAll(async () => {
    await db.destroy();
  });

  test("should create the same indexes as PostgreSQL except the trigram one", async () => {
    const indexes: { name: string }[] = await db.query(
      `SELECT name FROM sqlite_master WHERE type = 'index' AND name NOT LIKE 'sqlite_autoindex_%'`,
    );

    expect(indexes.map((index) => index.name).sort()).toEqual(
      [...POSTGRES_INDEXES_WITHOUT_TRIGRAM].sort(),
    );
  });
});
