import type { MigrationInterface, QueryRunner } from "typeorm";

const USER_COLUMNS = [
  "id",
  "email",
  "firstName",
  "lastName",
  "userName",
  "enabled",
  "onboardingCompleted",
  "enabledModules",
  "widgetConfig",
  "language",
  "timezone",
  "startOfWeek",
  "reduceMotion",
  "compactMode",
  "weeklyGoalMinutes",
  "intake",
  "bio",
  "avatar",
  "createdAt",
  "updatedAt",
]
  .map((column) => `"${column}"`)
  .join(", ");

const contactColumns = (required: boolean) => {
  const nullability = required ? " NOT NULL" : "";
  return {
    email: `"email" varchar${nullability}`,
    lastName: `"lastName" varchar${nullability}`,
  };
};

const createUsersTable = (name: string, required: boolean) => {
  const contact = contactColumns(required);
  return `
    CREATE TABLE "${name}" (
      "id" varchar NOT NULL,
      ${contact.email},
      "firstName" varchar NOT NULL,
      ${contact.lastName},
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
      "createdAt" datetime NOT NULL DEFAULT (datetime('now')),
      "updatedAt" datetime NOT NULL DEFAULT (datetime('now')),
      CONSTRAINT "PK_a3ffb1c0c8416b9fc6f907b7433" PRIMARY KEY ("id"),
      CONSTRAINT "UQ_97672ac88f789774dd47f7c8be3" UNIQUE ("email")
    )
  `;
};

export class ForeignKeysEnabledError extends Error {
  constructor() {
    super(
      "Rebuilding the users table with foreign keys on would delete every row that references a learner",
    );
    this.name = "ForeignKeysEnabledError";
  }
}

const rebuildUsersTable = async (queryRunner: QueryRunner, required: boolean) => {
  const [{ foreign_keys: foreignKeys }] = await queryRunner.query(`PRAGMA foreign_keys`);
  if (foreignKeys) throw new ForeignKeysEnabledError();

  await queryRunner.query(createUsersTable("users_rebuilt", required));
  await queryRunner.query(
    `INSERT INTO "users_rebuilt" (${USER_COLUMNS}) SELECT ${USER_COLUMNS} FROM "users"`,
  );
  await queryRunner.query(`DROP TABLE "users"`);
  await queryRunner.query(`ALTER TABLE "users_rebuilt" RENAME TO "users"`);
};

export class MakeEmailAndLastNameOptional1780700000000 implements MigrationInterface {
  name = "MakeEmailAndLastNameOptional1780700000000";

  public async up(queryRunner: QueryRunner): Promise<void> {
    await rebuildUsersTable(queryRunner, false);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`UPDATE "users" SET "lastName" = '' WHERE "lastName" IS NULL`);
    await rebuildUsersTable(queryRunner, true);
  }
}
