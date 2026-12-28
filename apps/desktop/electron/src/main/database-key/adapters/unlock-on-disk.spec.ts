import { randomUUID } from "node:crypto";
import { existsSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { FakeKeystore } from "../../keystore/testing.js";
import {
  generateRecoveryKey,
  replaceRecoveryKey,
  type RecoveryKeyFiles,
} from "../../recovery-key/index.js";
import {
  DatabaseKeyMissingError,
  loadDatabaseKey,
  RecoveryKeyRejectedError,
  unlockDatabaseKey,
  type DatabaseKeyLocation,
} from "../index.js";

describe("unlocking a database whose key the keystore lost", () => {
  let dataFolder: string;
  let location: DatabaseKeyLocation;
  let recoveryKeyFiles: RecoveryKeyFiles;

  beforeEach(() => {
    dataFolder = mkdtempSync(join(tmpdir(), "cauce-unlock-"));
    location = {
      keyFile: join(dataFolder, "database-key.json"),
      databasePath: join(dataFolder, "cauce.db"),
    };
    recoveryKeyFiles = {
      wrappedKeyFile: join(dataFolder, "wrapped-database-key.json"),
      pendingKeyFile: join(dataFolder, "pending-recovery-key.json"),
    };
  });

  afterEach(() => {
    rmSync(dataFolder, { recursive: true, force: true });
  });

  const anAppWhoseKeystoreLostItsKey = async () => {
    const keystore = new FakeKeystore();
    const databaseKey = await loadDatabaseKey(keystore, location);
    if (databaseKey instanceof Error) throw databaseKey;
    writeFileSync(location.databasePath, "an encrypted database");
    const recoveryKey = generateRecoveryKey();
    replaceRecoveryKey(
      recoveryKeyFiles,
      databaseKey,
      randomUUID(),
      recoveryKey,
    );
    rmSync(location.keyFile);
    return { keystore, databaseKey, recoveryKey };
  };

  it("should start as usual after the words unlock it", async () => {
    const { keystore, databaseKey, recoveryKey } =
      await anAppWhoseKeystoreLostItsKey();
    await expect(loadDatabaseKey(keystore, location)).resolves.toBeInstanceOf(
      DatabaseKeyMissingError,
    );

    await expect(
      unlockDatabaseKey(keystore, location, recoveryKeyFiles, recoveryKey),
    ).resolves.toBe(databaseKey);

    await expect(loadDatabaseKey(keystore, location)).resolves.toBe(
      databaseKey,
    );
  });

  it("should leave everything as it was after the wrong words", async () => {
    const { keystore } = await anAppWhoseKeystoreLostItsKey();

    await expect(
      unlockDatabaseKey(
        keystore,
        location,
        recoveryKeyFiles,
        generateRecoveryKey(),
      ),
    ).resolves.toBeInstanceOf(RecoveryKeyRejectedError);

    expect(existsSync(location.keyFile)).toBe(false);
    await expect(loadDatabaseKey(keystore, location)).resolves.toBeInstanceOf(
      DatabaseKeyMissingError,
    );
  });
});
