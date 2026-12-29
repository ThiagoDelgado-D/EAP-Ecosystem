import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { backupName } from "backup-envelope";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { restoreCopyLister } from "./restore-copy-lister.js";

describe("restoreCopyLister", () => {
  let folder: string;
  let schemaMigrations: string;

  beforeEach(() => {
    folder = mkdtempSync(join(tmpdir(), "cauce-restore-screen-"));
    schemaMigrations = join(folder, "schema-migrations.json");
  });

  afterEach(() => {
    rmSync(folder, { recursive: true, force: true });
  });

  it("should list the copies a folder holds", () => {
    writeFileSync(schemaMigrations, JSON.stringify([`Baseline${Date.now()}`]));
    const copyWithoutEnvelope = join(folder, backupName(new Date()));
    mkdirSync(copyWithoutEnvelope);

    expect(restoreCopyLister(schemaMigrations).copiesIn(folder)).toEqual([
      { backup: copyWithoutEnvelope, readable: false },
    ]);
  });

  it("should list nothing for a folder without copies", () => {
    writeFileSync(
      schemaMigrations,
      JSON.stringify([`AddStudyGoals${Date.now()}`]),
    );

    expect(restoreCopyLister(schemaMigrations).copiesIn(folder)).toEqual([]);
  });

  it("should list no copies when this Cauce doesn't know its own schema", () => {
    mkdirSync(join(folder, backupName(new Date())));

    expect(
      restoreCopyLister(schemaMigrations).copiesIn(folder),
    ).toBeUndefined();
  });
});
