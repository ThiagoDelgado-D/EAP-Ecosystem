import { randomBytes } from "node:crypto";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { BACKUP_FILES } from "backup-envelope";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { backupFolderFiles } from "./backup-folder-files.js";

describe("backupFolderFiles", () => {
  let backup: string;

  beforeEach(() => {
    backup = mkdtempSync(join(tmpdir(), "cauce-backup-"));
  });

  afterEach(() => {
    rmSync(backup, { recursive: true, force: true });
  });

  it("should read the envelope and the wrapped key file inside the backup's folder", () => {
    const envelope = JSON.stringify({
      format: 1,
      id: randomBytes(8).toString("hex"),
    });
    const wrappedKey = JSON.stringify({
      salt: randomBytes(16).toString("base64"),
    });
    writeFileSync(join(backup, BACKUP_FILES.envelope), envelope);
    writeFileSync(join(backup, BACKUP_FILES.wrappedKey), wrappedKey);

    expect(backupFolderFiles.readEnvelope(backup)).toBe(envelope);
    expect(backupFolderFiles.readWrappedKey(backup)).toBe(wrappedKey);
  });

  it("should read nothing from a folder that holds neither file", () => {
    expect(backupFolderFiles.readEnvelope(backup)).toBeUndefined();
    expect(backupFolderFiles.readWrappedKey(backup)).toBeUndefined();
  });

  it("should read nothing where a file's name is taken by a folder", () => {
    mkdirSync(join(backup, BACKUP_FILES.envelope));

    expect(backupFolderFiles.readEnvelope(backup)).toBeUndefined();
  });

  it("should read nothing from a backup folder that isn't there", () => {
    const gone = join(backup, "cauce-backup-gone");

    expect(backupFolderFiles.readEnvelope(gone)).toBeUndefined();
    expect(backupFolderFiles.readWrappedKey(gone)).toBeUndefined();
  });
});
