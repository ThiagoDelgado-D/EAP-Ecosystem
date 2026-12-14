import type { MigrationInterface, QueryRunner } from "typeorm";

export class EnableUnaccent1780600000000 implements MigrationInterface {
  name = "EnableUnaccent1780600000000";

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`CREATE EXTENSION IF NOT EXISTS unaccent`);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP EXTENSION IF EXISTS unaccent`);
  }
}
