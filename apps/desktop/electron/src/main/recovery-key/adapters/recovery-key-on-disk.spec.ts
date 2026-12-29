import { randomBytes, randomUUID } from "node:crypto";
import {
  existsSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import {
  confirmRecoveryKey,
  generateRecoveryKey,
  opensDatabaseKey,
  prepareRecoveryKey,
  readLocalProfile,
  readRecoveryKey,
  recordLocalProfile,
  replaceRecoveryKey,
  RecoveryKeyUnprotectedError,
  type RecoveryKeyFiles,
  type RecoveryKeyState,
} from "../index.js";
import { FakeKeystore } from "../../keystore/index.js";

const pendingKeyOf = (
  state: RecoveryKeyState | RecoveryKeyUnprotectedError,
) => {
  if (state instanceof RecoveryKeyUnprotectedError) throw state;
  if (state.status !== "pending")
    throw new Error(`expected a pending recovery key, got ${state.status}`);
  return state.recoveryKey;
};

describe("prepareRecoveryKey", () => {
  let dataFolder: string;
  let files: RecoveryKeyFiles;
  let databaseKey: string;
  let profileId: string;

  beforeEach(() => {
    dataFolder = mkdtempSync(join(tmpdir(), "cauce-recovery-store-"));
    files = {
      wrappedKeyFile: join(dataFolder, "wrapped-database-key.json"),
      pendingKeyFile: join(dataFolder, "pending-recovery-key.json"),
    };
    databaseKey = randomBytes(32).toString("hex");
    profileId = randomUUID();
  });

  afterEach(() => {
    rmSync(dataFolder, { recursive: true, force: true });
  });

  it("should start a pending recovery key that already opens the database key", async () => {
    const state = await prepareRecoveryKey(
      new FakeKeystore(),
      files,
      databaseKey,
      profileId,
    );

    const recoveryKey = pendingKeyOf(state);
    expect(opensDatabaseKey(files, recoveryKey, databaseKey, profileId)).toBe(
      true,
    );
  });

  it("should keep the pending recovery key's words out of its file", async () => {
    const state = await prepareRecoveryKey(
      new FakeKeystore(),
      files,
      databaseKey,
      profileId,
    );

    const stored = readFileSync(files.pendingKeyFile, "utf8");
    const [firstWord, secondWord] = pendingKeyOf(state).words.split(" ");
    expect(stored).not.toContain(`${firstWord} ${secondWord}`);
    expect(stored).not.toContain(
      Buffer.from(pendingKeyOf(state).secret).toString("hex"),
    );
  });

  it("should show the same words on the next launch until they're confirmed", async () => {
    const firstLaunch = await prepareRecoveryKey(
      new FakeKeystore(),
      files,
      databaseKey,
      profileId,
    );

    const nextLaunch = await prepareRecoveryKey(
      new FakeKeystore(),
      files,
      databaseKey,
      profileId,
    );

    expect(pendingKeyOf(nextLaunch).words).toBe(
      pendingKeyOf(firstLaunch).words,
    );
  });

  it("should stop asking once the recovery key is confirmed", async () => {
    await prepareRecoveryKey(new FakeKeystore(), files, databaseKey, profileId);

    confirmRecoveryKey(files);
    const nextLaunch = await prepareRecoveryKey(
      new FakeKeystore(),
      files,
      databaseKey,
      profileId,
    );

    expect(nextLaunch).toEqual({ status: "confirmed" });
    expect(existsSync(files.pendingKeyFile)).toBe(false);
    expect(existsSync(files.wrappedKeyFile)).toBe(true);
  });

  it("should start over when the pending key no longer opens the database key", async () => {
    const firstLaunch = await prepareRecoveryKey(
      new FakeKeystore(),
      files,
      databaseKey,
      profileId,
    );
    rmSync(files.wrappedKeyFile);

    const nextLaunch = await prepareRecoveryKey(
      new FakeKeystore(),
      files,
      databaseKey,
      profileId,
    );

    const recoveryKey = pendingKeyOf(nextLaunch);
    expect(recoveryKey.words).not.toBe(pendingKeyOf(firstLaunch).words);
    expect(opensDatabaseKey(files, recoveryKey, databaseKey, profileId)).toBe(
      true,
    );
  });

  it("should start over when the keystore can't read the pending key back", async () => {
    await prepareRecoveryKey(new FakeKeystore(), files, databaseKey, profileId);

    const nextLaunch = await prepareRecoveryKey(
      new FakeKeystore({ backend: "kwallet6" }),
      files,
      databaseKey,
      profileId,
    );

    expect(nextLaunch).toMatchObject({ status: "pending" });
    expect(JSON.parse(readFileSync(files.pendingKeyFile, "utf8")).backend).toBe(
      "kwallet6",
    );
  });

  it("should start over when the pending key's file is damaged", async () => {
    await prepareRecoveryKey(new FakeKeystore(), files, databaseKey, profileId);
    writeFileSync(files.pendingKeyFile, "not a pending key");

    const nextLaunch = await prepareRecoveryKey(
      new FakeKeystore(),
      files,
      databaseKey,
      profileId,
    );

    expect(readRecoveryKey(pendingKeyOf(nextLaunch).words)).toBeDefined();
  });

  it("should refuse to keep the recovery key with a keystore that doesn't protect it", async () => {
    const builtInKeyFallback = new FakeKeystore({ protecting: false });

    await expect(
      prepareRecoveryKey(builtInKeyFallback, files, databaseKey, profileId),
    ).resolves.toEqual(new RecoveryKeyUnprotectedError());
    expect(existsSync(files.wrappedKeyFile)).toBe(false);
  });

  it("should tell whether a recovery key opens the database key", async () => {
    const state = await prepareRecoveryKey(
      new FakeKeystore(),
      files,
      databaseKey,
      profileId,
    );

    expect(
      opensDatabaseKey(files, pendingKeyOf(state), databaseKey, profileId),
    ).toBe(true);
    expect(
      opensDatabaseKey(files, generateRecoveryKey(), databaseKey, profileId),
    ).toBe(false);
    expect(
      opensDatabaseKey(files, pendingKeyOf(state), databaseKey, randomUUID()),
    ).toBe(false);
  });

  it("should replace the recovery key so only the new words open the database key", async () => {
    const firstLaunch = await prepareRecoveryKey(
      new FakeKeystore(),
      files,
      databaseKey,
      profileId,
    );
    confirmRecoveryKey(files);
    const newRecoveryKey = generateRecoveryKey();

    replaceRecoveryKey(files, databaseKey, profileId, newRecoveryKey);

    expect(
      opensDatabaseKey(files, newRecoveryKey, databaseKey, profileId),
    ).toBe(true);
    expect(
      opensDatabaseKey(
        files,
        pendingKeyOf(firstLaunch),
        databaseKey,
        profileId,
      ),
    ).toBe(false);
    expect(
      await prepareRecoveryKey(
        new FakeKeystore(),
        files,
        databaseKey,
        profileId,
      ),
    ).toEqual({ status: "confirmed" });
  });

  it("should drop a pending key once the recovery key is replaced", async () => {
    await prepareRecoveryKey(new FakeKeystore(), files, databaseKey, profileId);

    replaceRecoveryKey(files, databaseKey, profileId, generateRecoveryKey());

    expect(existsSync(files.pendingKeyFile)).toBe(false);
  });
});

describe("readLocalProfile", () => {
  let dataFolder: string;
  let files: RecoveryKeyFiles;

  beforeEach(() => {
    dataFolder = mkdtempSync(join(tmpdir(), "cauce-local-profile-"));
    files = {
      wrappedKeyFile: join(dataFolder, "wrapped-database-key.json"),
      pendingKeyFile: join(dataFolder, "pending-recovery-key.json"),
    };
  });

  afterEach(() => {
    rmSync(dataFolder, { recursive: true, force: true });
  });

  it("should read back the profile recorded on this computer", () => {
    const recordedProfile = randomUUID();

    recordLocalProfile(files.wrappedKeyFile, recordedProfile);

    expect(readLocalProfile(files)).toBe(recordedProfile);
  });

  it("should read no profile on a computer that never recorded one", () => {
    expect(readLocalProfile(files)).toBeUndefined();
  });
});
