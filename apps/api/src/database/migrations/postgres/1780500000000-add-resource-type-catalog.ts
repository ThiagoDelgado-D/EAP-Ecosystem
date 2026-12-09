import { randomUUID } from "node:crypto";
import type { MigrationInterface, QueryRunner } from "typeorm";
import { RESOURCE_TYPE_CATALOG, RESOURCE_TYPE_CATALOG_CODES } from "../resource-type-catalog.js";

export class AddResourceTypeCatalog1780500000000 implements MigrationInterface {
  async up(queryRunner: QueryRunner): Promise<void> {
    const rows = RESOURCE_TYPE_CATALOG.map(
      (_, index) => `($${index * 3 + 1}::uuid, $${index * 3 + 2}::varchar, $${index * 3 + 3}::varchar)`,
    ).join(", ");
    await queryRunner.query(
      `INSERT INTO resource_types (id, code, "displayName")
       SELECT catalog.id, catalog.code, catalog."displayName"
       FROM (VALUES ${rows}) AS catalog (id, code, "displayName")
       WHERE NOT EXISTS (SELECT 1 FROM resource_types WHERE code = catalog.code)`,
      RESOURCE_TYPE_CATALOG.flatMap((resourceType) => [
        randomUUID(),
        resourceType.code,
        resourceType.displayName,
      ]),
    );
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
