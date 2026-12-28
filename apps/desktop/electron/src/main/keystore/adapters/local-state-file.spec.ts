import { randomBytes } from "node:crypto";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { keystoreKeyOnDisk } from "./local-state-file.js";

describe("keystoreKeyOnDisk", () => {
  let userData: string;

  beforeEach(() => {
    userData = mkdtempSync(join(tmpdir(), "cauce-local-state-"));
  });

  afterEach(() => {
    rmSync(userData, { recursive: true, force: true });
  });

  it("should find the key once the keystore wrote its settings file", () => {
    const sealedKey = randomBytes(64).toString("base64");
    writeFileSync(
      join(userData, "Local State"),
      JSON.stringify({ os_crypt: { encrypted_key: sealedKey } }),
    );

    expect(keystoreKeyOnDisk(userData)).toBe(true);
  });

  it("should not find the key in a data folder the keystore hasn't written to yet", () => {
    expect(keystoreKeyOnDisk(userData)).toBe(false);
  });
});
