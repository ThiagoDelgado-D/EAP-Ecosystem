import { randomBytes, randomUUID } from "node:crypto";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import {
  generateRecoveryKey,
  replaceRecoveryKey,
  type RecoveryKeyFiles,
} from "../../recovery-key/index.js";
import {
  RecoveryKeyRejectedError,
  UnlockUnavailableError,
} from "../common/database-key.errors.js";
import { recoveryKeyAppUnwrapper } from "./recovery-key-app-unwrapper.js";

describe("recoveryKeyAppUnwrapper", () => {
  let dataFolder: string;
  let files: RecoveryKeyFiles;

  beforeEach(() => {
    dataFolder = mkdtempSync(join(tmpdir(), "cauce-unlock-"));
    files = {
      wrappedKeyFile: join(dataFolder, "wrapped-database-key.json"),
      pendingKeyFile: join(dataFolder, "pending-recovery-key.json"),
    };
  });

  afterEach(() => {
    rmSync(dataFolder, { recursive: true, force: true });
  });

  it("should unwrap the app's database key with the words that protect it", () => {
    const recoveryKey = generateRecoveryKey();
    const databaseKey = randomBytes(32).toString("hex");
    replaceRecoveryKey(files, databaseKey, randomUUID(), recoveryKey);

    expect(recoveryKeyAppUnwrapper(files).unwrap(recoveryKey)).toBe(
      databaseKey,
    );
  });

  it("should reject words from another recovery key", () => {
    replaceRecoveryKey(
      files,
      randomBytes(32).toString("hex"),
      randomUUID(),
      generateRecoveryKey(),
    );

    expect(
      recoveryKeyAppUnwrapper(files).unwrap(generateRecoveryKey()),
    ).toBeInstanceOf(RecoveryKeyRejectedError);
  });

  it("should not unlock when the recorded profile isn't the wrapped key's", () => {
    const recoveryKey = generateRecoveryKey();
    replaceRecoveryKey(
      files,
      randomBytes(32).toString("hex"),
      randomUUID(),
      recoveryKey,
    );
    writeFileSync(
      join(dataFolder, "local-profile.json"),
      JSON.stringify({ profileId: randomUUID() }),
    );

    expect(recoveryKeyAppUnwrapper(files).unwrap(recoveryKey)).toBeInstanceOf(
      UnlockUnavailableError,
    );
  });

  it("should not unlock a data folder without a wrapped key", () => {
    expect(
      recoveryKeyAppUnwrapper(files).unwrap(generateRecoveryKey()),
    ).toBeInstanceOf(UnlockUnavailableError);
  });
});
