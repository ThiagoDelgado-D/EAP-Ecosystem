import { randomUUID } from "node:crypto";
import type { MigrationInterface, QueryRunner } from "typeorm";
import { RESOURCE_TYPE_CATALOG, RESOURCE_TYPE_CATALOG_CODES } from "../resource-type-catalog.js";

export class AddResourceTypeCatalog1780500000000 implements MigrationInterface {
  name = "AddResourceTypeCatalog1780500000000";

  public async up(queryRunner: QueryRunner): Promise<void> {
    const rows = RESOURCE_TYPE_CATALOG.map(() => "(?, ?, ?)").join(", ");
    await queryRunner.query(
      `INSERT INTO "resource_types" ("id", "code", "displayName") VALUES ${rows}`,
      RESOURCE_TYPE_CATALOG.flatMap((resourceType) => [
        randomUUID(),
        resourceType.code,
        resourceType.displayName,
      ]),
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    const placeholders = RESOURCE_TYPE_CATALOG_CODES.map(() => "?").join(", ");
    await queryRunner.query(
      `DELETE FROM "resource_types"
       WHERE "code" IN (${placeholders})
         AND NOT EXISTS (
           SELECT 1 FROM "learning_resources" WHERE "resourceTypeId" = "resource_types"."id"
         )`,
      [...RESOURCE_TYPE_CATALOG_CODES],
    );
  }
}
