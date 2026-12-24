import { randomBytes } from "node:crypto";
import {
  chmodSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  statSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { databaseFiles } from "../common/database-files.js";
import { prepareOwnerOnlyDatabase } from "./owner-only-database.js";

const permissionsOf = (path: string): number => statSync(path).mode & 0o777;
const onPosix = it.skipIf(process.platform === "win32");

describe("prepareOwnerOnlyDatabase", () => {
  let profileFolder: string;

  beforeEach(() => {
    profileFolder = mkdtempSync(join(tmpdir(), "cauce-profile-"));
  });

  afterEach(() => {
    rmSync(profileFolder, { recursive: true, force: true });
  });

  it("creates an empty database inside a data folder that didn't exist yet", () => {
    const firstLaunchDatabase = join(profileFolder, "Cauce", "cauce.db");

    prepareOwnerOnlyDatabase(firstLaunchDatabase);

    expect(statSync(firstLaunchDatabase).size).toBe(0);
  });

  it("keeps what an existing database already holds", () => {
    const earlierDatabase = join(profileFolder, "earlier.db");
    const encryptedPages = randomBytes(4096);
    writeFileSync(earlierDatabase, encryptedPages);

    prepareOwnerOnlyDatabase(earlierDatabase);

    expect(readFileSync(earlierDatabase).equals(encryptedPages)).toBe(true);
  });

  onPosix("creates the database readable only by its owner", () => {
    const newDatabase = join(profileFolder, "new-install", "cauce.db");

    prepareOwnerOnlyDatabase(newDatabase);

    expect(permissionsOf(newDatabase)).toBe(0o600);
    expect(permissionsOf(join(profileFolder, "new-install"))).toBe(0o700);
  });

  onPosix(
    "closes an existing install's database, log and shared memory to everyone else",
    () => {
      const sharedDataFolder = join(profileFolder, "older-install");
      mkdirSync(sharedDataFolder, { mode: 0o755 });
      chmodSync(sharedDataFolder, 0o755);
      const olderDatabase = join(sharedDataFolder, "cauce.db");
      databaseFiles(olderDatabase).forEach((file) => {
        writeFileSync(file, randomBytes(512), { mode: 0o644 });
        chmodSync(file, 0o644);
      });

      prepareOwnerOnlyDatabase(olderDatabase);

      expect(databaseFiles(olderDatabase).map(permissionsOf)).toEqual([
        0o600, 0o600, 0o600,
      ]);
      expect(permissionsOf(sharedDataFolder)).toBe(0o700);
    },
  );
});
