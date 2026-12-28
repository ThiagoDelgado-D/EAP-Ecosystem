import { sqliteMigrations } from "./index.js";

export const sqliteSchemaMigrationNames = (): string[] =>
  sqliteMigrations.map((Migration) => new Migration().name ?? Migration.name);
