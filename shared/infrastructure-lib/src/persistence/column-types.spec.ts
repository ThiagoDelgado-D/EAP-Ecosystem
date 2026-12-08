import { describe, expect, test } from "vitest";
import {
  columnTypesFor,
  databaseEngineFrom,
  postgresColumnTypes,
  sqliteColumnTypes,
} from "./column-types.js";

describe("column types", () => {
  describe("databaseEngineFrom", () => {
    test("should pick SQLite only when DB_TYPE is sqlite", () => {
      expect(databaseEngineFrom("sqlite")).toBe("sqlite");
    });

    test.each([undefined, "", "postgres", "SQLite", "mysql"])(
      "should fall back to PostgreSQL for %j",
      (dbType) => {
        expect(databaseEngineFrom(dbType)).toBe("postgres");
      },
    );
  });

  describe("columnTypesFor", () => {
    test("should return each engine's own map", () => {
      expect(columnTypesFor("postgres")).toBe(postgresColumnTypes);
      expect(columnTypesFor("sqlite")).toBe(sqliteColumnTypes);
    });
  });

  describe("PostgreSQL", () => {
    test("should keep the types the existing migrations created", () => {
      expect(postgresColumnTypes.dateTime).toBe("timestamp");
      expect(postgresColumnTypes.instant).toBe("timestamptz");
      expect(postgresColumnTypes.structured).toBe("jsonb");
    });

    test("should declare a string list as a text array with an array literal default", () => {
      const enabledModules = ["learning-paths", "pomodoro"];

      expect(postgresColumnTypes.stringList(enabledModules)).toEqual({
        type: "text",
        array: true,
        default: `{${enabledModules.join(",")}}`,
      });
      expect(postgresColumnTypes.stringList([])).toMatchObject({ default: "{}" });
    });
  });

  describe("SQLite", () => {
    test("should store dates as datetime and structured values as JSON", () => {
      expect(sqliteColumnTypes.dateTime).toBe("datetime");
      expect(sqliteColumnTypes.instant).toBe("datetime");
      expect(sqliteColumnTypes.structured).toBe("simple-json");
    });

    test("should declare a string list as JSON with a JSON default", () => {
      const enabledModules = ["learning-paths", "pomodoro"];

      expect(sqliteColumnTypes.stringList(enabledModules)).toEqual({
        type: "simple-json",
        default: JSON.stringify(enabledModules),
      });
      expect(sqliteColumnTypes.stringList([])).toMatchObject({ default: "[]" });
    });
  });
});
