import { randomUUID } from "node:crypto";
import type { MigrationInterface, QueryRunner } from "typeorm";
import { RESOURCE_TYPE_CATALOG, RESOURCE_TYPE_CATALOG_CODES } from "../resource-type-catalog.js";

export class AddResourceTypeCatalog1780500000000 implements MigrationInterface {
  async up(queryRunner: QueryRunner): Promise<void> {
    for (const resourceType of RESOURCE_TYPE_CATALOG) {
      await queryRunner.query(
        `INSERT INTO resource_types (id, code, "displayName")
         SELECT $1::uuid, $2::varchar, $3::varchar
         WHERE NOT EXISTS (SELECT 1 FROM resource_types WHERE code = $2)`,
        [randomUUID(), resourceType.code, resourceType.displayName],
      );
    }
  }

  async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `DELETE FROM resource_types
       WHERE code = ANY($1::varchar[])
         AND NOT EXISTS (
           SELECT 1 FROM learning_resources WHERE "resourceTypeId" = resource_types.id
         )`,
      [RESOURCE_TYPE_CATALOG_CODES],
    );
  }
}
