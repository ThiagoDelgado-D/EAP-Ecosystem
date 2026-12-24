import { randomBytes } from "node:crypto";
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
});
