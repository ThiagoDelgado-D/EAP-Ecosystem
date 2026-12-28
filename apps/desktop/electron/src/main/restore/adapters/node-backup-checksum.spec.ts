import { createHash, randomBytes } from "node:crypto";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { BACKUP_FILES } from "backup-envelope";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { nodeBackupChecksum } from "./node-backup-checksum.js";

describe("nodeBackupChecksum", () => {
  let backup: string;

  beforeEach(() => {
    backup = mkdtempSync(join(tmpdir(), "cauce-backup-"));
  });

  afterEach(() => {
    rmSync(backup, { recursive: true, force: true });
  });

  it("should be the SHA-256 of the backup's whole database, as the API writes it", async () => {
    const database = randomBytes(300_000);
    writeFileSync(join(backup, BACKUP_FILES.database), database);

    await expect(nodeBackupChecksum.ofDatabase(backup)).resolves.toBe(
      createHash("sha256").update(database).digest("hex"),
    );
  });

  it("should give nothing for a backup without its database", async () => {
    await expect(
      nodeBackupChecksum.ofDatabase(backup),
    ).resolves.toBeUndefined();
  });
});
