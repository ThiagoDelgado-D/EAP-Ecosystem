import { describe, expect, it } from "vitest";
import { backupSchemaOf } from "./backup-schema.js";

const knownMigrations = [
  "SqliteBaseline1780400000000",
  "AddResourceTypeCatalog1780500000000",
  "AddLastSeenVersion1780800000000",
];

describe("backupSchemaOf", () => {
  it("should know a backup made on the latest schema", () => {
    expect(
      backupSchemaOf("AddLastSeenVersion1780800000000", knownMigrations),
    ).toBe("known");
  });

  it("should know a backup made on an earlier schema, which the API migrates", () => {
    expect(
      backupSchemaOf("AddResourceTypeCatalog1780500000000", knownMigrations),
    ).toBe("known");
  });

  it("should tell a backup from a newer version of Cauce by its migration's timestamp", () => {
    expect(backupSchemaOf("AddStudyGoals1790100000000", knownMigrations)).toBe(
      "newer",
    );
  });

  it("should not know an older migration this version never had", () => {
    expect(backupSchemaOf("RenameTopics1780600000000", knownMigrations)).toBe(
      "unknown",
    );
  });

  it("should not know a migration without a timestamp", () => {
    expect(backupSchemaOf("handwritten-change", knownMigrations)).toBe(
      "unknown",
    );
  });

  it("should not know anything when it knows no migration", () => {
    expect(backupSchemaOf("AddStudyGoals1790100000000", [])).toBe("unknown");
  });
});
