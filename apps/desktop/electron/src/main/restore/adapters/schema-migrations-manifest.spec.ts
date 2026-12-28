import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { schemaMigrationsManifest } from "./schema-migrations-manifest.js";

describe("schemaMigrationsManifest", () => {
  let folder: string;
  let manifest: string;

  beforeEach(() => {
    folder = mkdtempSync(join(tmpdir(), "cauce-api-"));
    manifest = join(folder, "schema-migrations.json");
  });

  afterEach(() => {
    rmSync(folder, { recursive: true, force: true });
  });

  it("should read the migrations the API's build wrote, in order", () => {
    const writtenByTheBuild = [
      "SqliteBaseline1780400000000",
      "AddLastSeenVersion1780800000000",
    ];
    writeFileSync(manifest, JSON.stringify(writtenByTheBuild));

    expect(schemaMigrationsManifest(manifest).read()).toEqual(
      writtenByTheBuild,
    );
  });

  it("should read nothing when the manifest isn't there", () => {
    expect(schemaMigrationsManifest(manifest).read()).toBeUndefined();
  });

  it("should read nothing from a manifest that isn't JSON", () => {
    writeFileSync(manifest, "SqliteBaseline1780400000000");

    expect(schemaMigrationsManifest(manifest).read()).toBeUndefined();
  });

  it("should read nothing from a manifest that isn't a list of names", () => {
    writeFileSync(manifest, JSON.stringify({ latest: "AddLastSeenVersion" }));

    expect(schemaMigrationsManifest(manifest).read()).toBeUndefined();
  });

  it("should read nothing from an empty list", () => {
    writeFileSync(manifest, "[]");

    expect(schemaMigrationsManifest(manifest).read()).toBeUndefined();
  });
});
