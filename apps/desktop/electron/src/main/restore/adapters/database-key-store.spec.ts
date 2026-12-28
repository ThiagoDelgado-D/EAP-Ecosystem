import { randomBytes } from "node:crypto";
import { existsSync, mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import type { DatabaseKeyLocation } from "../../database-key/index.js";
import { FakeKeystore } from "../../keystore/testing.js";
import { databaseKeyStore } from "./database-key-store.js";

describe("databaseKeyStore", () => {
  let folder: string;
  let location: DatabaseKeyLocation;

  beforeEach(() => {
    folder = mkdtempSync(join(tmpdir(), "cauce-restore-"));
    location = {
      keyFile: join(folder, "database-key.json"),
      databasePath: join(folder, "cauce.db"),
    };
  });

  afterEach(() => {
    rmSync(folder, { recursive: true, force: true });
  });

  it("should keep the recovered key sealed by this computer's keystore", async () => {
    const recoveredKey = randomBytes(32).toString("hex");
    const keystore = new FakeKeystore({ backend: "kwallet6" });

    await expect(
      databaseKeyStore(keystore, location).keep(recoveredKey),
    ).resolves.toBe(true);

    const { backend, encryptedKey } = JSON.parse(
      readFileSync(location.keyFile, "utf8"),
    );
    expect(backend).toBe("kwallet6");
    await expect(
      keystore.decrypt(new Uint8Array(Buffer.from(encryptedKey, "base64"))),
    ).resolves.toMatchObject({ secret: recoveredKey });
  });

  it("should keep nothing when this computer's keystore doesn't protect it", async () => {
    await expect(
      databaseKeyStore(new FakeKeystore({ protecting: false }), location).keep(
        randomBytes(32).toString("hex"),
      ),
    ).resolves.toBe(false);

    expect(existsSync(location.keyFile)).toBe(false);
  });
});
