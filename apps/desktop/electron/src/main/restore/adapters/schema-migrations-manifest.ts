import { readFileSync } from "node:fs";
import type { KnownSchemaMigrations } from "../common/known-schema-migrations.port.js";

const isListOfNames = (value: unknown): value is string[] =>
  Array.isArray(value) &&
  value.length > 0 &&
  value.every((name) => typeof name === "string" && name.length > 0);

export const schemaMigrationsManifest = (
  manifest: string,
): KnownSchemaMigrations => ({
  read: () => {
    let value: unknown;
    try {
      value = JSON.parse(readFileSync(manifest, "utf8"));
    } catch {
      return undefined;
    }
    return isListOfNames(value) ? value : undefined;
  },
});
