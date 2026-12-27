import { randomBytes, randomUUID } from "node:crypto";
import {
  mkdtempSync,
  readFileSync,
  rmSync,
  statSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import type {
  RecoveryKey,
  WrappedDatabaseKey,
} from "../common/recovery-key.types.js";
import { recoveryKeyFrom } from "../common/recovery-key-words.js";
import { wrapDatabaseKey } from "../common/wrap-database-key.js";
import { nodeRecoveryKeyCrypto } from "./node-recovery-key-crypto.js";
import {
  recoveryKeyFiles,
  type RecoveryKeyFiles,
} from "./recovery-key-files.js";

describe("the wrapped key file", () => {
  let dataFolder: string;
  let files: RecoveryKeyFiles;
  let wrapped: WrappedDatabaseKey;
  let databaseKey: string;
  let recoveryKey: RecoveryKey;

  beforeEach(() => {
    dataFolder = mkdtempSync(join(tmpdir(), "cauce-recovery-"));
    files = {
      wrappedKeyFile: join(dataFolder, "wrapped-database-key.json"),
      pendingKeyFile: join(dataFolder, "pending-recovery-key.json"),
    };
    databaseKey = randomBytes(32).toString("hex");
    recoveryKey = recoveryKeyFrom(nodeRecoveryKeyCrypto.generateSecret());
    wrapped = wrapDatabaseKey(
      { crypto: nodeRecoveryKeyCrypto },
      { databaseKey, recoveryKey, profileId: randomUUID() },
    );
  });

  afterEach(() => {
    rmSync(dataFolder, { recursive: true, force: true });
  });

  it("reads back what was written", () => {
    const storage = recoveryKeyFiles(files);

    storage.writeWrappedKey(wrapped);

    expect(storage.readWrappedKey()).toEqual(wrapped);
  });

  it("starts with the format version and the algorithms", () => {
    recoveryKeyFiles(files).writeWrappedKey(wrapped);

    const written = JSON.parse(
      readFileSync(files.wrappedKeyFile, "utf8"),
    ) as Record<string, unknown>;
    expect(Object.keys(written).slice(0, 3)).toEqual([
      "format",
      "keyDerivation",
      "cipher",
    ]);
    expect(written).toMatchObject({
      format: 1,
      keyDerivation: "hkdf-sha256",
      cipher: "aes-256-gcm",
    });
  });

  it("holds neither the database key nor the recovery key's words", () => {
    recoveryKeyFiles(files).writeWrappedKey(wrapped);

    const written = readFileSync(files.wrappedKeyFile, "utf8");
    expect(written).not.toContain(databaseKey);
    expect(written).not.toContain(
      Buffer.from(databaseKey, "hex").toString("base64"),
    );
    expect(written).not.toContain(recoveryKey.words.split(" ")[0] + " ");
  });

  it.skipIf(process.platform === "win32")(
    "is readable only by its owner",
    () => {
      const nestedFile = join(
        dataFolder,
        "nested",
        "wrapped-database-key.json",
      );

      recoveryKeyFiles({
        wrappedKeyFile: nestedFile,
        pendingKeyFile: files.pendingKeyFile,
      }).writeWrappedKey(wrapped);

      expect(statSync(nestedFile).mode & 0o777).toBe(0o600);
      expect(statSync(join(dataFolder, "nested")).mode & 0o777).toBe(0o700);
    },
  );

  it("reads nothing from a file that isn't JSON", () => {
    writeFileSync(files.wrappedKeyFile, "not a wrapped key");

    expect(recoveryKeyFiles(files).readWrappedKey()).toBeUndefined();
  });

  it("reads nothing from a missing file", () => {
    expect(recoveryKeyFiles(files).readWrappedKey()).toBeUndefined();
  });
});
