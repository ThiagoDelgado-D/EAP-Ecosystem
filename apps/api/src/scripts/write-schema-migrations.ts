import { writeFile } from "node:fs/promises";
import { sqliteSchemaMigrationNames } from "../database/migrations/sqlite/schema-migration-names.js";

const [manifest] = process.argv.slice(2);
if (!manifest) {
  throw new Error("Pass the file to write the schema migrations to.");
}

await writeFile(manifest, JSON.stringify(sqliteSchemaMigrationNames()));
