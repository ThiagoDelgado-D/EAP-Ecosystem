import { createHash, randomBytes } from "node:crypto";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { checksumOf } from "./backup-checksum.js";

describe("checksumOf", () => {
  let folder: string;

  beforeEach(() => {
    folder = mkdtempSync(join(tmpdir(), "cauce-checksum-"));
  });

  afterEach(() => {
    rmSync(folder, { recursive: true, force: true });
  });

  it("is the SHA-256 of the whole file", async () => {
    const copy = join(folder, "database.db");
    const contents = randomBytes(200_000);
    writeFileSync(copy, contents);

    await expect(checksumOf(copy)).resolves.toBe(
      createHash("sha256").update(contents).digest("hex"),
    );
  });

  it("changes when one byte of the copy changes", async () => {
    const copy = join(folder, "database.db");
    const contents = randomBytes(4096);
    writeFileSync(copy, contents);
    const before = await checksumOf(copy);
    contents[2048] ^= 1;
    writeFileSync(copy, contents);

    await expect(checksumOf(copy)).resolves.not.toBe(before);
  });

  it("fails for a copy that isn't there", async () => {
    await expect(checksumOf(join(folder, "missing.db"))).rejects.toThrow();
  });
});
