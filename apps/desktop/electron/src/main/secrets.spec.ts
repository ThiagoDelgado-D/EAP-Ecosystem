import { randomBytes } from "node:crypto";
import { describe, expect, it } from "vitest";
import { deriveShellSecrets } from "./secrets.js";

const generateDatabaseKey = () => randomBytes(32).toString("hex");

describe("deriveShellSecrets", () => {
  it("should hand over the database key itself", () => {
    const databaseKey = generateDatabaseKey();

    expect(deriveShellSecrets(databaseKey).databaseKey).toBe(databaseKey);
  });

  it("should derive the same secrets from the same key on every launch", () => {
    const databaseKey = generateDatabaseKey();

    expect(deriveShellSecrets(databaseKey)).toEqual(deriveShellSecrets(databaseKey));
  });

  it("should derive a different 256-bit secret for each token", () => {
    const { databaseKey, accessTokenSecret, refreshTokenSecret } = deriveShellSecrets(
      generateDatabaseKey(),
    );

    expect(accessTokenSecret).toMatch(/^[0-9a-f]{64}$/);
    expect(refreshTokenSecret).toMatch(/^[0-9a-f]{64}$/);
    expect(new Set([databaseKey, accessTokenSecret, refreshTokenSecret]).size).toBe(3);
  });

  it("should derive unrelated secrets from another database's key", () => {
    const firstProfile = deriveShellSecrets(generateDatabaseKey());
    const secondProfile = deriveShellSecrets(generateDatabaseKey());

    expect(firstProfile.accessTokenSecret).not.toBe(secondProfile.accessTokenSecret);
  });
});
