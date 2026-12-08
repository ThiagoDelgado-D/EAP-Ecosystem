import type { MigrationInterface, QueryRunner } from "typeorm";

const CREATED_AT = `"createdAt" datetime NOT NULL DEFAULT (datetime('now'))`;
const UPDATED_AT = `"updatedAt" datetime NOT NULL DEFAULT (datetime('now'))`;

export class SqliteBaseline1780400000000 implements MigrationInterface {
  name = "SqliteBaseline1780400000000";

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      CREATE TABLE "users" (
        "id" varchar NOT NULL,
        "email" varchar NOT NULL,
        "firstName" varchar NOT NULL,
        "lastName" varchar NOT NULL,
        "userName" varchar,
        "enabled" boolean NOT NULL DEFAULT (1),
        "onboardingCompleted" boolean NOT NULL DEFAULT (0),
        "enabledModules" text NOT NULL DEFAULT ('["learning-paths","pomodoro","recommendation"]'),
        "widgetConfig" text NOT NULL DEFAULT ('[]'),
        "language" varchar(10) NOT NULL DEFAULT ('en'),
        "timezone" varchar(50) NOT NULL DEFAULT ('UTC'),
        "startOfWeek" varchar(10) NOT NULL DEFAULT ('monday'),
        "reduceMotion" boolean NOT NULL DEFAULT (0),
        "compactMode" boolean NOT NULL DEFAULT (0),
        "weeklyGoalMinutes" integer NOT NULL DEFAULT (600),
        "intake" text,
        "bio" text,
        "avatar" varchar,
        ${CREATED_AT},
        ${UPDATED_AT},
        CONSTRAINT "PK_a3ffb1c0c8416b9fc6f907b7433" PRIMARY KEY ("id"),
        CONSTRAINT "UQ_97672ac88f789774dd47f7c8be3" UNIQUE ("email")
      )
    `);

    await queryRunner.query(`
      CREATE TABLE "identities" (
        "id" varchar NOT NULL,
        "userId" varchar NOT NULL,
        "provider" varchar(20) NOT NULL,
        "providerSubject" varchar NOT NULL,
        "verified" boolean NOT NULL DEFAULT (0),
        ${CREATED_AT},
        ${UPDATED_AT},
        CONSTRAINT "PK_7b2f8cccf4ac6a2d7e6e9e8b1f6" PRIMARY KEY ("id"),
        CONSTRAINT "UQ_2727c12d844e87c607930d91211" UNIQUE ("provider", "providerSubject"),
        CONSTRAINT "FK_3144d31adb77f8fdd5aecf28f4a" FOREIGN KEY ("userId") REFERENCES "users" ("id") ON DELETE CASCADE
      )
    `);
    await queryRunner.query(`CREATE INDEX "IDX_3144d31adb77f8fdd5aecf28f4" ON "identities" ("userId")`);

    await queryRunner.query(`
      CREATE TABLE "sessions" (
        "id" varchar NOT NULL,
        "userId" varchar NOT NULL,
        "refreshTokenHash" varchar NOT NULL,
        "expiresAt" datetime NOT NULL,
        "revokedAt" datetime,
        "rotatedAt" datetime,
        "replacedBySessionId" varchar,
        "userAgent" varchar,
        "ipAddress" varchar,
        ${CREATED_AT},
        CONSTRAINT "PK_3238ef96f18b355b671619111bc" PRIMARY KEY ("id"),
        CONSTRAINT "UQ_b08788ca45cbd90f0bd96c2f077" UNIQUE ("refreshTokenHash"),
        CONSTRAINT "FK_57de40bc620f456c7311aa3a1e6" FOREIGN KEY ("userId") REFERENCES "users" ("id") ON DELETE CASCADE
      )
    `);
    await queryRunner.query(`CREATE INDEX "IDX_57de40bc620f456c7311aa3a1e" ON "sessions" ("userId")`);

    await queryRunner.query(`
      CREATE TABLE "sign_in_challenges" (
        "id" varchar NOT NULL,
        "email" varchar NOT NULL,
        "codeHash" varchar NOT NULL,
        "expiresAt" datetime NOT NULL,
        "attempts" integer NOT NULL DEFAULT (0),
        "consumed" boolean NOT NULL DEFAULT (0),
        ${CREATED_AT},
        CONSTRAINT "PK_f57d5bce65af0940271d12af92d" PRIMARY KEY ("id")
      )
    `);
    await queryRunner.query(
      `CREATE INDEX "IDX_76ddae9cfaeb4840a3aa52fca9" ON "sign_in_challenges" ("email", "consumed")`,
    );

    await queryRunner.query(`
      CREATE TABLE "resource_types" (
        "id" varchar NOT NULL,
        "code" varchar(50) NOT NULL,
        "displayName" varchar(100) NOT NULL,
        "isActive" boolean NOT NULL DEFAULT (1),
        ${CREATED_AT},
        ${UPDATED_AT},
        CONSTRAINT "PK_d3bca389a6c56e445c7487b245e" PRIMARY KEY ("id")
      )
    `);

    await queryRunner.query(`
      CREATE TABLE "topics" (
        "id" varchar NOT NULL,
        "userId" varchar NOT NULL,
        "name" varchar(100) NOT NULL,
        "color" varchar(20) NOT NULL,
        ${CREATED_AT},
        ${UPDATED_AT},
        CONSTRAINT "PK_e4aa99a3fa60ec3a37d1fc4e853" PRIMARY KEY ("id"),
        CONSTRAINT "fk_topics_user" FOREIGN KEY ("userId") REFERENCES "users" ("id") ON DELETE CASCADE
      )
    `);
    await queryRunner.query(
      `CREATE UNIQUE INDEX "idx_topics_user_lower_name" ON "topics" ("userId", lower("name"))`,
    );

    await queryRunner.query(`
      CREATE TABLE "learning_resources" (
        "id" varchar NOT NULL,
        "userId" varchar NOT NULL,
        "title" varchar(500) NOT NULL,
        "url" varchar(2048),
        "imageUrl" varchar(2048),
        "notes" text,
        "difficulty" varchar(20) NOT NULL,
        "energyLevel" varchar(20) NOT NULL,
        "status" varchar(20) NOT NULL,
        "mentalState" varchar(20),
        "estimatedDurationMinutes" integer,
        "isDurationEstimated" boolean NOT NULL DEFAULT (1),
        "lastViewedAt" datetime,
        "resourceTypeId" varchar NOT NULL,
        ${CREATED_AT},
        ${UPDATED_AT},
        CONSTRAINT "PK_1012bb5224f1a3f663f08de41fb" PRIMARY KEY ("id"),
        CONSTRAINT "FK_6bd06e6ef6b3d3d75e4c7318c6e" FOREIGN KEY ("resourceTypeId") REFERENCES "resource_types" ("id"),
        CONSTRAINT "fk_learning_resources_user" FOREIGN KEY ("userId") REFERENCES "users" ("id") ON DELETE CASCADE
      )
    `);
    await queryRunner.query(
      `CREATE INDEX "idx_learning_resources_user_id" ON "learning_resources" ("userId")`,
    );

    await queryRunner.query(`
      CREATE TABLE "learning_resource_topics" (
        "learningResourceId" varchar NOT NULL,
        "topicId" varchar NOT NULL,
        CONSTRAINT "PK_94f50c9196c2c914f19a0b3bab7" PRIMARY KEY ("learningResourceId", "topicId"),
        CONSTRAINT "FK_01b182afc0b78e428f7bf18b8cc" FOREIGN KEY ("learningResourceId") REFERENCES "learning_resources" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
        CONSTRAINT "FK_a342e407826030d2c9292b09c4b" FOREIGN KEY ("topicId") REFERENCES "topics" ("id") ON DELETE CASCADE ON UPDATE CASCADE
      )
    `);
    await queryRunner.query(
      `CREATE INDEX "IDX_01b182afc0b78e428f7bf18b8c" ON "learning_resource_topics" ("learningResourceId")`,
    );
    await queryRunner.query(
      `CREATE INDEX "IDX_a342e407826030d2c9292b09c4" ON "learning_resource_topics" ("topicId")`,
    );

    await queryRunner.query(`
      CREATE TABLE "resource_relations" (
        "id" varchar NOT NULL,
        "userId" varchar NOT NULL,
        "sourceResourceId" varchar NOT NULL,
        "targetResourceId" varchar NOT NULL,
        "type" varchar(20) NOT NULL,
        ${CREATED_AT},
        ${UPDATED_AT},
        CONSTRAINT "pk_resource_relations" PRIMARY KEY ("id"),
        CONSTRAINT "uq_resource_relations" UNIQUE ("userId", "sourceResourceId", "targetResourceId", "type"),
        CONSTRAINT "chk_resource_relations_no_self" CHECK ("sourceResourceId" <> "targetResourceId"),
        CONSTRAINT "chk_resource_relations_type" CHECK ("type" IN ('prerequisite', 'builds_on', 'related', 'alternative')),
        CONSTRAINT "resource_relations_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users" ("id") ON DELETE CASCADE,
        CONSTRAINT "resource_relations_sourceResourceId_fkey" FOREIGN KEY ("sourceResourceId") REFERENCES "learning_resources" ("id") ON DELETE CASCADE,
        CONSTRAINT "resource_relations_targetResourceId_fkey" FOREIGN KEY ("targetResourceId") REFERENCES "learning_resources" ("id") ON DELETE CASCADE
      )
    `);
    await queryRunner.query(
      `CREATE INDEX "idx_resource_relations_user_id" ON "resource_relations" ("userId")`,
    );
    await queryRunner.query(
      `CREATE INDEX "idx_resource_relations_source_resource" ON "resource_relations" ("sourceResourceId")`,
    );
    await queryRunner.query(
      `CREATE INDEX "idx_resource_relations_target_resource" ON "resource_relations" ("targetResourceId")`,
    );

    await queryRunner.query(`
      CREATE TABLE "learning_paths" (
        "id" varchar NOT NULL,
        "userId" varchar NOT NULL,
        "title" varchar(500) NOT NULL,
        "description" text,
        "mode" varchar(20) NOT NULL,
        "source" varchar(20) NOT NULL DEFAULT ('manual'),
        "sourceSlug" varchar(200),
        ${CREATED_AT},
        ${UPDATED_AT},
        CONSTRAINT "pk_learning_paths" PRIMARY KEY ("id"),
        CONSTRAINT "chk_learning_paths_mode" CHECK ("mode" IN ('sequential', 'graph')),
        CONSTRAINT "chk_learning_paths_source" CHECK ("source" IN ('manual', 'roadmap.sh')),
        CONSTRAINT "learning_paths_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users" ("id") ON DELETE CASCADE
      )
    `);
    await queryRunner.query(`CREATE INDEX "idx_learning_paths_user_id" ON "learning_paths" ("userId")`);

    await queryRunner.query(`
      CREATE TABLE "learning_path_nodes" (
        "id" varchar NOT NULL,
        "pathId" varchar NOT NULL,
        "title" varchar(500) NOT NULL,
        "description" text,
        "externalUrl" varchar(2048),
        "learningResourceId" varchar,
        "stubScope" varchar(20),
        "order" integer,
        "progress" varchar(20) NOT NULL DEFAULT ('pending'),
        "x" double precision,
        "y" double precision,
        ${CREATED_AT},
        ${UPDATED_AT},
        CONSTRAINT "pk_learning_path_nodes" PRIMARY KEY ("id"),
        CONSTRAINT "uq_learning_path_nodes_path" UNIQUE ("pathId", "id"),
        CONSTRAINT "chk_learning_path_nodes_progress" CHECK ("progress" IN ('pending', 'in_progress', 'done')),
        CONSTRAINT "chk_learning_path_nodes_stub_scope" CHECK ("stubScope" IN ('path-local', 'catalog')),
        CONSTRAINT "learning_path_nodes_pathId_fkey" FOREIGN KEY ("pathId") REFERENCES "learning_paths" ("id") ON DELETE CASCADE,
        CONSTRAINT "learning_path_nodes_learningResourceId_fkey" FOREIGN KEY ("learningResourceId") REFERENCES "learning_resources" ("id") ON DELETE SET NULL
      )
    `);
    await queryRunner.query(
      `CREATE INDEX "idx_learning_path_nodes_path_id" ON "learning_path_nodes" ("pathId")`,
    );
    await queryRunner.query(
      `CREATE INDEX "idx_learning_path_nodes_resource_id" ON "learning_path_nodes" ("learningResourceId")`,
    );

    await queryRunner.query(`
      CREATE TABLE "learning_path_edges" (
        "id" varchar NOT NULL,
        "pathId" varchar NOT NULL,
        "sourceNodeId" varchar NOT NULL,
        "targetNodeId" varchar NOT NULL,
        CONSTRAINT "pk_learning_path_edges" PRIMARY KEY ("id"),
        CONSTRAINT "uq_learning_path_edges" UNIQUE ("pathId", "sourceNodeId", "targetNodeId"),
        CONSTRAINT "chk_learning_path_no_self_loop" CHECK ("sourceNodeId" <> "targetNodeId"),
        CONSTRAINT "learning_path_edges_pathId_fkey" FOREIGN KEY ("pathId") REFERENCES "learning_paths" ("id") ON DELETE CASCADE,
        CONSTRAINT "fk_edge_source" FOREIGN KEY ("pathId", "sourceNodeId") REFERENCES "learning_path_nodes" ("pathId", "id") ON DELETE CASCADE,
        CONSTRAINT "fk_edge_target" FOREIGN KEY ("pathId", "targetNodeId") REFERENCES "learning_path_nodes" ("pathId", "id") ON DELETE CASCADE
      )
    `);
    await queryRunner.query(
      `CREATE INDEX "idx_learning_path_edges_path_id" ON "learning_path_edges" ("pathId")`,
    );
    await queryRunner.query(
      `CREATE INDEX "idx_learning_path_edges_source_node" ON "learning_path_edges" ("sourceNodeId")`,
    );
    await queryRunner.query(
      `CREATE INDEX "idx_learning_path_edges_target_node" ON "learning_path_edges" ("targetNodeId")`,
    );

    await queryRunner.query(`
      CREATE TABLE "pomodoro_sessions" (
        "id" varchar NOT NULL,
        "userId" varchar NOT NULL,
        "startedAt" datetime NOT NULL,
        "completedAt" datetime,
        "intent" varchar(500),
        "plannedMin" integer NOT NULL,
        "autoCompleted" boolean NOT NULL DEFAULT (0),
        CONSTRAINT "pk_pomodoro_sessions" PRIMARY KEY ("id"),
        CONSTRAINT "pomodoro_sessions_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users" ("id") ON DELETE CASCADE
      )
    `);
    await queryRunner.query(
      `CREATE INDEX "idx_pomodoro_sessions_user_id" ON "pomodoro_sessions" ("userId")`,
    );

    await queryRunner.query(`
      CREATE TABLE "pomodoro_segments" (
        "id" varchar NOT NULL,
        "sessionId" varchar NOT NULL,
        "startSec" integer NOT NULL,
        "endSec" integer,
        "targetKind" varchar(20) NOT NULL,
        "resourceId" varchar,
        "learningPathId" varchar,
        "learningPathNodeId" varchar,
        CONSTRAINT "pk_pomodoro_segments" PRIMARY KEY ("id"),
        CONSTRAINT "chk_pomodoro_segments_target_kind" CHECK ("targetKind" IN ('free', 'resource', 'node')),
        CONSTRAINT "pomodoro_segments_sessionId_fkey" FOREIGN KEY ("sessionId") REFERENCES "pomodoro_sessions" ("id") ON DELETE CASCADE,
        CONSTRAINT "pomodoro_segments_resourceId_fkey" FOREIGN KEY ("resourceId") REFERENCES "learning_resources" ("id") ON DELETE SET NULL,
        CONSTRAINT "pomodoro_segments_learningPathId_fkey" FOREIGN KEY ("learningPathId") REFERENCES "learning_paths" ("id") ON DELETE SET NULL,
        CONSTRAINT "pomodoro_segments_learningPathNodeId_fkey" FOREIGN KEY ("learningPathNodeId") REFERENCES "learning_path_nodes" ("id") ON DELETE SET NULL
      )
    `);
    await queryRunner.query(
      `CREATE INDEX "idx_pomodoro_segments_session_id" ON "pomodoro_segments" ("sessionId")`,
    );

    await queryRunner.query(`
      CREATE TABLE "pomodoro_breaks" (
        "id" varchar NOT NULL,
        "userId" varchar NOT NULL,
        "startedAt" datetime NOT NULL,
        "durationSec" integer NOT NULL,
        "endedAt" datetime,
        CONSTRAINT "pk_pomodoro_breaks" PRIMARY KEY ("id"),
        CONSTRAINT "pomodoro_breaks_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users" ("id") ON DELETE CASCADE
      )
    `);
    await queryRunner.query(`CREATE INDEX "idx_pomodoro_breaks_user_id" ON "pomodoro_breaks" ("userId")`);

    await queryRunner.query(`
      CREATE TABLE "recommendation_contexts" (
        "userId" varchar NOT NULL,
        "energyLevel" varchar(20) NOT NULL,
        "availableMinutes" integer,
        "mentalState" varchar(20),
        ${UPDATED_AT},
        CONSTRAINT "pk_recommendation_contexts" PRIMARY KEY ("userId"),
        CONSTRAINT "recommendation_contexts_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users" ("id") ON DELETE CASCADE
      )
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP TABLE "recommendation_contexts"`);
    await queryRunner.query(`DROP TABLE "pomodoro_breaks"`);
    await queryRunner.query(`DROP TABLE "pomodoro_segments"`);
    await queryRunner.query(`DROP TABLE "pomodoro_sessions"`);
    await queryRunner.query(`DROP TABLE "learning_path_edges"`);
    await queryRunner.query(`DROP TABLE "learning_path_nodes"`);
    await queryRunner.query(`DROP TABLE "learning_paths"`);
    await queryRunner.query(`DROP TABLE "resource_relations"`);
    await queryRunner.query(`DROP TABLE "learning_resource_topics"`);
    await queryRunner.query(`DROP TABLE "learning_resources"`);
    await queryRunner.query(`DROP TABLE "topics"`);
    await queryRunner.query(`DROP TABLE "resource_types"`);
    await queryRunner.query(`DROP TABLE "sign_in_challenges"`);
    await queryRunner.query(`DROP TABLE "sessions"`);
    await queryRunner.query(`DROP TABLE "identities"`);
    await queryRunner.query(`DROP TABLE "users"`);
  }
}
