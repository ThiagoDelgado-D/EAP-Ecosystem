import type { MigrationInterface, QueryRunner } from "typeorm";

export class AddLastSeenVersion1780800000000 implements MigrationInterface {
  name = "AddLastSeenVersion1780800000000";

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `ALTER TABLE "users" ADD COLUMN "lastSeenVersion" character varying(50)`,
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `ALTER TABLE "users" DROP COLUMN "lastSeenVersion"`,
    );
  }
}
