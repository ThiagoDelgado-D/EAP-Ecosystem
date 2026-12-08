import type { ColumnOptions, ColumnType } from "typeorm";

/** A database engine the API can run on. */
export type DatabaseEngine = "postgres" | "sqlite";

/**
 * Logical column types for entity columns whose storage depends on the engine.
 *
 * Every engine provides one complete implementation, so a logical type added
 * for one engine fails to compile until every other engine provides it too.
 */
export interface ColumnTypes {
  /** A date and time with no time zone. */
  dateTime: ColumnType;
  /** An exact moment, stored in UTC. */
  instant: ColumnType;
  /** A structured value, such as an object or an array of objects. */
  structured: ColumnType;
  /**
   * A list of strings.
   *
   * @param defaultValues - The list a new row starts with.
   * @returns The complete column options, type and default included.
   */
  stringList: (defaultValues: string[]) => ColumnOptions;
}

/** Column types for PostgreSQL, matching the schema its migrations create. */
export const postgresColumnTypes: ColumnTypes = {
  dateTime: "timestamp",
  instant: "timestamptz",
  structured: "jsonb",
  stringList: (defaultValues) => ({
    type: "text",
    array: true,
    default: `{${defaultValues.join(",")}}`,
  }),
};

/** Column types for SQLite: dates as UTC text, structured values and lists as JSON. */
export const sqliteColumnTypes: ColumnTypes = {
  dateTime: "datetime",
  instant: "datetime",
  structured: "simple-json",
  stringList: (defaultValues) => ({
    type: "simple-json",
    default: JSON.stringify(defaultValues),
  }),
};

const columnTypesByEngine: Record<DatabaseEngine, ColumnTypes> = {
  postgres: postgresColumnTypes,
  sqlite: sqliteColumnTypes,
};

/**
 * Reads the engine from a `DB_TYPE` value.
 *
 * @param dbType - The raw `DB_TYPE` value.
 * @returns `"sqlite"` for exactly `"sqlite"`, and `"postgres"` for anything else, including no value.
 */
export const databaseEngineFrom = (dbType: string | undefined): DatabaseEngine =>
  dbType === "sqlite" ? "sqlite" : "postgres";

/**
 * @param engine - The engine the API runs on.
 * @returns That engine's column types.
 */
export const columnTypesFor = (engine: DatabaseEngine): ColumnTypes =>
  columnTypesByEngine[engine];

/**
 * The column types entities declare their engine-dependent columns with.
 *
 * Resolved once from `process.env.DB_TYPE` when this module is first imported.
 * Entity decorators read it at import time, so `DB_TYPE` must be in the process
 * environment before any entity module loads.
 */
export const columnTypes = columnTypesFor(databaseEngineFrom(process.env.DB_TYPE));
